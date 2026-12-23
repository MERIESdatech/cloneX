import asyncio
import hashlib
import inspect
import ipaddress
import re
import urllib.robotparser
from dataclasses import dataclass, field
from pathlib import Path
from typing import Awaitable, Callable, Dict, List, Optional, Set, Tuple
from urllib.parse import urljoin, urlparse, urlunparse
from urllib.request import urlopen

import requests
from bs4 import BeautifulSoup
from playwright.async_api import async_playwright

from app.config import get_settings

settings = get_settings()

BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

# Response types that make up the visible replica of a site.
CAPTURE_RESOURCE_TYPES = {"stylesheet", "script", "image", "font", "media"}
ASSET_EXTENSIONS = {
    ".css", ".js", ".mjs", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg",
    ".ico", ".bmp", ".avif", ".woff", ".woff2", ".ttf", ".otf", ".eot",
    ".mp4", ".webm", ".ogv", ".mov", ".mp3", ".wav", ".ogg",
}
MAX_ASSET_BYTES = 30 * 1024 * 1024


class URLValidationError(Exception):
    pass


@dataclass
class CrawlResult:
    url: str
    html: str
    status: int = 200
    assets: Dict[str, str] = field(default_factory=dict)
    links: List[str] = field(default_factory=list)
    error: Optional[str] = None


def is_private_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return True
    try:
        host = parsed.hostname
        if not host:
            return True
        if host.lower() in ("localhost", "127.0.0.1"):
            return True
        addr = ipaddress.ip_address(host)
        return addr.is_private or addr.is_loopback or addr.is_reserved
    except ValueError:
        # Hostname, resolve not performed; rely on block-list
        if host.lower().endswith(".local") or host.lower().endswith(".internal"):
            return True
    return False


def validate_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise URLValidationError("Only HTTP/HTTPS URLs are supported.")
    if not parsed.netloc:
        raise URLValidationError("Invalid URL.")
    if not settings.allow_private_networks and is_private_url(url):
        raise URLValidationError(
            "Private network / localhost targets are blocked by default. Enable ALLOW_PRIVATE_NETWORKS only for authorized infrastructure."
        )


def can_fetch(url: str, respect_robots: bool = True) -> bool:
    if not respect_robots:
        return True
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    try:
        rp = urllib.robotparser.RobotFileParser()
        rp.set_url(robots_url)
        rp.read()
        return rp.can_fetch("cloneX", url)
    except Exception:
        # If robots.txt is unreachable, assume allowed but log.
        return True


def normalize_url(url: str, base: str) -> str:
    full = urljoin(base, url)
    parsed = urlparse(full)
    # Remove fragment
    return urlunparse(parsed._replace(fragment=""))


def normalize_link(url: str, base: str) -> str:
    """Normalize a discovered link.

    Hash-router applications (/#/dashboard) encode the route in the fragment,
    so a fragment starting with '/' is part of the address and is kept.
    Plain in-page anchors (#section) are dropped.
    """
    full = urljoin(base, url)
    parsed = urlparse(full)
    if parsed.fragment.startswith("/"):
        return urlunparse(parsed._replace(fragment=parsed.fragment))
    return urlunparse(parsed._replace(fragment=""))


def same_domain(url: str, base_domain: str) -> bool:
    parsed = urlparse(url)
    return parsed.netloc.lower() == base_domain.lower()


def sanitize_filename(url: str) -> str:
    parsed = urlparse(url)
    path = parsed.path.strip("/") or "index"
    name = re.sub(r"[^a-zA-Z0-9._-]", "_", path)
    if not name or name.endswith("/"):
        name += "index.html"
    if "." not in name.split("/")[-1]:
        name += ".html"
    if parsed.query:
        # Same path with different query strings (image optimizers, CDNs)
        # must not collide on disk.
        digest = hashlib.sha1(parsed.query.encode("utf-8")).hexdigest()[:8]
        stem, _, ext = name.rpartition(".")
        name = f"{stem}-{digest}.{ext}" if stem else f"{name}-{digest}"
    return name


def guess_asset_folder(url: str) -> str:
    ext = Path(urlparse(url).path).suffix.lower()
    if ext in (".css",):
        return "css"
    if ext in (".js", ".mjs", ".ts"):
        return "js"
    if ext in (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".bmp", ".avif"):
        return "images"
    if ext in (".woff", ".woff2", ".ttf", ".otf", ".eot"):
        return "fonts"
    if ext in (".mp4", ".webm", ".ogv", ".mov"):
        return "videos"
    return "assets"


class CrawlerService:
    """Browser-rendered crawler.

    Pages are rendered in headless Chromium and every asset the browser
    actually loads (stylesheets, scripts incl. lazy chunks, images, fonts,
    media) is captured from the network layer, so JS-heavy sites (React,
    Next.js, Vue, Angular...) are extracted as rendered, not as empty shells.
    """

    def __init__(
        self,
        start_url: str,
        max_depth: int = 3,
        max_pages: int = 30,
        respect_robots: bool = True,
        max_concurrent: int = 3,
        wait_until: str = "networkidle",
        page_timeout: int = 30000,
        on_progress: Optional[Callable[[int, int, str, int], Awaitable[None]]] = None,
    ):
        validate_url(start_url)
        self.start_url = start_url
        parsed = urlparse(start_url)
        self.base_domain = parsed.netloc.lower()
        self.base_origin = f"{parsed.scheme}://{parsed.netloc}"
        self.max_depth = max(1, min(max_depth, settings.max_crawl_depth))
        self.max_pages = max_pages
        self.respect_robots = respect_robots
        self.max_concurrent = max(1, max_concurrent)
        self.wait_until = wait_until or "networkidle"
        self.page_timeout = page_timeout
        self.on_progress = on_progress
        self.visited: Set[str] = set()
        self.results: Dict[str, CrawlResult] = {}
        self.asset_map: Dict[str, str] = {}
        # Asset URL -> response bytes captured in the browser.
        self.asset_blobs: Dict[str, bytes] = {}
        self._in_flight = 0
        self._page_semaphore = None
        self._robots_cache: Dict[str, urllib.robotparser.RobotFileParser] = {}

    async def crawl(self) -> Dict[str, CrawlResult]:
        if not can_fetch(self.start_url, self.respect_robots):
            raise URLValidationError("Crawling disallowed by robots.txt. Only proceed if you own this site.")

        self._page_semaphore = asyncio.Semaphore(self.max_concurrent)
        queue: asyncio.Queue = asyncio.Queue()
        start_key = normalize_link(self.start_url, self.start_url)
        await queue.put((start_key, 0))
        self.visited.add(start_key)

        # Seed from sitemaps (robots.txt Sitemap: lines, sitemap.xml, indexes)
        # so pages that only exist as client-side routes are still discovered.
        if self.max_depth >= 1:
            for seed in self.get_sitemap_urls():
                key = normalize_link(seed, self.start_url)
                if key not in self.visited and same_domain(key, self.base_domain) and self._is_page_like(key):
                    self.visited.add(key)
                    await queue.put((key, 1))

        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True, args=["--no-sandbox"])
            context = await browser.new_context(
                user_agent=BROWSER_USER_AGENT,
                viewport={"width": 1440, "height": 900},
                locale="en-US",
                ignore_https_errors=True,
            )
            workers = [
                asyncio.create_task(self._worker(queue, context))
                for _ in range(self.max_concurrent)
            ]
            await queue.join()
            for w in workers:
                w.cancel()
            await asyncio.gather(*workers, return_exceptions=True)
            await browser.close()

        return self.results

    async def _worker(self, queue: asyncio.Queue, context):
        while True:
            url, depth = await queue.get()
            try:
                if depth > self.max_depth or len(self.results) + self._in_flight >= self.max_pages:
                    continue
                if self.respect_robots and not self._robots_allows(url):
                    continue
                self._in_flight += 1
                try:
                    result = await self._fetch_page(url, context)
                finally:
                    self._in_flight -= 1
                self.results[url] = result
                if self.on_progress:
                    try:
                        maybe = self.on_progress(len(self.results), len(self.visited), url, result.status)
                        if inspect.isawaitable(maybe):
                            await maybe
                    except Exception:
                        pass
                if depth < self.max_depth:
                    for link in result.links:
                        if link not in self.visited and same_domain(link, self.base_domain):
                            self.visited.add(link)
                            await queue.put((link, depth + 1))
            except Exception as exc:  # never let one page kill the crawl
                self.results[url] = CrawlResult(url=url, html="", status=0, error=str(exc))
            finally:
                queue.task_done()

    def _robots_allows(self, url: str) -> bool:
        try:
            parsed = urlparse(url)
            origin = f"{parsed.scheme}://{parsed.netloc}"
            if origin not in self._robots_cache:
                rp = urllib.robotparser.RobotFileParser()
                rp.set_url(f"{origin}/robots.txt")
                rp.read()
                self._robots_cache[origin] = rp
            return self._robots_cache[origin].can_fetch("cloneX", url)
        except Exception:
            return True

    @staticmethod
    def _is_page_like(url: str) -> bool:
        ext = Path(urlparse(url).path).suffix.lower()
        return ext not in ASSET_EXTENSIONS and ext not in (".json", ".xml", ".txt", ".pdf", ".zip")

    async def _fetch_page(self, url: str, context) -> CrawlResult:
        async with self._page_semaphore:
            page = await context.new_page()
            captured: Dict[str, bytes] = {}
            body_tasks: List[asyncio.Task] = []

            def on_response(response):
                try:
                    req = response.request
                    rtype = req.resource_type
                    if response.status >= 400 or rtype == "document":
                        return
                    content_type = (response.headers.get("content-type") or "").lower()
                    url_no_frag = response.url.split("#")[0]
                    same = same_domain(url_no_frag, self.base_domain)
                    path_ext = Path(urlparse(url_no_frag).path).suffix.lower()
                    is_static = rtype in CAPTURE_RESOURCE_TYPES or content_type.startswith(
                        ("text/css", "image/", "font/", "video/", "audio/")
                    ) or "javascript" in content_type or path_ext in ASSET_EXTENSIONS
                    is_data = same and (rtype in ("fetch", "xhr") or "json" in content_type)
                    if not (is_static or is_data):
                        return

                    async def grab(resp=response, req_url=req.url, final_url=url_no_frag):
                        try:
                            body = await resp.body()
                        except Exception:
                            return
                        if not body or len(body) > MAX_ASSET_BYTES:
                            return
                        captured[final_url] = body
                        if req_url.split("#")[0] != final_url:
                            captured[req_url.split("#")[0]] = body

                    body_tasks.append(asyncio.create_task(grab()))
                except Exception:
                    return

            page.on("response", on_response)
            status = 0
            html = ""
            try:
                try:
                    response = await page.goto(url, wait_until="commit", timeout=self.page_timeout)
                except Exception:
                    # One retry settling on DOMContentLoaded for slow origins.
                    response = await page.goto(url, wait_until="domcontentloaded", timeout=self.page_timeout)
                status = response.status if response else 0

                # Let the app render: wait for network to go idle (bounded),
                # then scroll through the page to trigger lazy assets.
                try:
                    await page.wait_for_load_state("networkidle", timeout=min(15000, self.page_timeout))
                except Exception:
                    pass
                await self._scroll_page(page)
                try:
                    await page.wait_for_load_state("networkidle", timeout=3000)
                except Exception:
                    pass
                await page.wait_for_timeout(400)
                html = await page.content()
            except Exception as exc:
                await page.close()
                # Still keep whatever the browser managed to load.
                self._store_blobs(captured)
                return CrawlResult(url=url, html="", status=status, error=str(exc))

            if body_tasks:
                try:
                    await asyncio.wait_for(asyncio.gather(*body_tasks, return_exceptions=True), timeout=5)
                except Exception:
                    pass
            self._store_blobs(captured)

            soup = BeautifulSoup(html, "lxml")
            assets: Dict[str, str] = {u: guess_asset_folder(u) for u in captured}
            links: List[str] = []

            def add_asset(raw: Optional[str], folder: Optional[str] = None):
                if not raw:
                    return
                full = normalize_url(raw, url)
                if full.startswith(("data:", "blob:", "about:")):
                    return
                assets[full] = folder or guess_asset_folder(full)

            for tag in soup.find_all("link", rel="stylesheet"):
                add_asset(tag.get("href"), "css")
            for tag in soup.find_all("link"):
                href = tag.get("href")
                if href and any(k in (tag.get("rel") or []) for k in ("icon", "shortcut", "preload", "modulepreload", "prefetch")):
                    add_asset(href)
            for tag in soup.find_all("script", src=True):
                add_asset(tag.get("src"), "js")
            for tag in soup.find_all("img"):
                add_asset(tag.get("src") or tag.get("data-src"), "images")
                add_asset(tag.get("data-lazy-src"), "images")
            for tag in soup.select("source[src], source[srcset]"):
                add_asset(tag.get("src"))
                for part in (tag.get("srcset") or "").split(","):
                    token = part.strip().split(" ")[0] if part.strip() else ""
                    add_asset(token)
            for tag in soup.find_all("video"):
                add_asset(tag.get("src"), "videos")
                add_asset(tag.get("poster"), "images")
            for tag in soup.find_all("audio"):
                add_asset(tag.get("src"), "assets")
            for tag in soup.find_all("object"):
                add_asset(tag.get("data"))
            for tag in soup.find_all("embed"):
                add_asset(tag.get("src"))
            for tag in soup.find_all("img", srcset=True):
                for part in (tag.get("srcset") or "").split(","):
                    token = part.strip().split(" ")[0] if part.strip() else ""
                    add_asset(token, "images")

            for tag in soup.find_all("a", href=True):
                href = tag.get("href")
                if not href or href.startswith(("mailto:", "tel:", "javascript:", "data:")):
                    continue
                full = normalize_link(href, url)
                parsed = urlparse(full)
                if parsed.scheme not in ("http", "https"):
                    continue
                if same_domain(full, self.base_domain) and self._is_page_like(full):
                    links.append(full)

            # Embedded same-origin frames are pages worth capturing too.
            for tag in soup.find_all("iframe", src=True):
                full = normalize_link(tag.get("src"), url)
                if same_domain(full, self.base_domain) and self._is_page_like(full):
                    links.append(full)

            # Client-side routes often exist only as strings inside JS bundles.
            for link in self._discover_routes_in_js(captured):
                links.append(link)

            await page.close()
            return CrawlResult(url=url, html=html, status=status, assets=assets, links=list(dict.fromkeys(links)))

    def _store_blobs(self, captured: Dict[str, bytes]) -> None:
        for asset_url, body in captured.items():
            if asset_url not in self.asset_blobs:
                self.asset_blobs[asset_url] = body

    async def _scroll_page(self, page) -> None:
        try:
            await page.evaluate(
                """async () => {
                    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
                    const step = Math.max(window.innerHeight * 0.8, 300);
                    let last = -1;
                    for (let i = 0; i < 12; i++) {
                        window.scrollBy(0, step);
                        await sleep(180);
                        const y = window.scrollY + window.innerHeight;
                        if (y >= document.body.scrollHeight - 4 || window.scrollY === last) break;
                        last = window.scrollY;
                    }
                    window.scrollTo(0, 0);
                }"""
            )
        except Exception:
            pass

    def _discover_routes_in_js(self, captured: Dict[str, bytes]) -> List[str]:
        found: List[str] = []
        origin_re = re.compile(re.escape(self.base_origin) + r"(/[A-Za-z0-9_\-\./~%]+)")
        path_re = re.compile(r"""['"](/[A-Za-z0-9_\-\./~%]+)['"]""")
        hash_re = re.compile(r"""['"](#/[A-Za-z0-9_\-\./~%]+)['"]""")

        def consider(candidate: str):
            parsed = urlparse(candidate)
            if not self._is_page_like(candidate):
                return
            key = normalize_link(candidate, self.base_origin + "/")
            if same_domain(key, self.base_domain) and key not in found:
                found.append(key)

        for asset_url, body in captured.items():
            if Path(urlparse(asset_url).path).suffix.lower() not in (".js", ".mjs"):
                continue
            try:
                text = body.decode("utf-8", "ignore")
            except Exception:
                continue
            for match in origin_re.findall(text):
                consider(urljoin(self.base_origin + "/", match.lstrip("/")))
            for match in path_re.findall(text):
                if len(match) > 1:
                    consider(urljoin(self.base_origin + "/", match.lstrip("/")))
            for match in hash_re.findall(text):
                consider(self.base_origin + "/" + match)
            if len(found) >= 100:
                break
        return found[:100]

    def _local_path_for(self, url: str, used: Set[str]) -> str:
        folder = guess_asset_folder(url)
        filename = sanitize_filename(url)
        # sanitize_filename appends .html to extension-less paths; assets
        # keep a binary suffix so they are not mistaken for pages.
        if filename.endswith(".html"):
            ext = Path(urlparse(url).path).suffix.lower()
            stem = filename[: -len(".html")]
            filename = stem + (ext if ext else ".bin")
        local = f"{folder}/{filename}"
        if local in used:
            # Deterministic de-collision: a/b_c.png vs a_b/c.png etc.
            stem, _, ext = local.rpartition(".")
            digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:6]
            local = f"{stem}-{digest}.{ext}" if stem else f"{local}-{digest}"
        used.add(local)
        return local

    async def download_assets(self) -> Dict[str, str]:
        """Return a mapping from original asset URL to local relative path.

        Bytes captured from the browser network layer are used directly;
        only assets the browser never requested are fetched over HTTP.
        """
        urls: Set[str] = set()
        for result in self.results.values():
            urls.update(result.assets.keys())

        used: Set[str] = set()
        mapping: Dict[str, str] = {}
        for url in sorted(urls):
            mapping[url] = self._local_path_for(url, used)
            self.asset_map[url] = mapping[url]

        missing = [u for u in urls if u not in self.asset_blobs]
        if missing:
            semaphore = asyncio.Semaphore(self.max_concurrent * 2)

            async def fetch(url: str):
                async with semaphore:
                    try:
                        loop = asyncio.get_running_loop()
                        resp = await loop.run_in_executor(
                            None,
                            lambda: requests.get(
                                url, timeout=20,
                                headers={"User-Agent": BROWSER_USER_AGENT,
                                         "Accept-Language": "en-US,en;q=0.9"},
                            ),
                        )
                        if resp.status_code < 400 and resp.content:
                            self.asset_blobs[url] = resp.content
                    except Exception:
                        return

            await asyncio.gather(*(fetch(u) for u in missing), return_exceptions=True)

        # Drop URLs we never obtained bytes for so exports don't link to
        # files that do not exist; the rewriter keeps the original URL then.
        return {u: p for u, p in mapping.items() if u in self.asset_blobs}

    def get_sitemap_urls(self) -> List[str]:
        seeds: List[str] = []
        candidates: List[str] = []

        robots_url = urljoin(self.start_url, "/robots.txt")
        try:
            text = requests.get(
                robots_url, timeout=10, headers={"User-Agent": BROWSER_USER_AGENT}
            ).text
            for line in text.splitlines():
                if line.lower().startswith("sitemap:"):
                    candidates.append(line.split(":", 1)[1].strip())
        except Exception:
            pass
        candidates.append(urljoin(self.start_url, "/sitemap.xml"))

        seen_indexes = 0
        for candidate in candidates:
            try:
                response = requests.get(
                    candidate, timeout=15, headers={"User-Agent": BROWSER_USER_AGENT}
                )
                response.raise_for_status()
                soup = BeautifulSoup(response.content, "xml")
                locs = [loc.text.strip() for loc in soup.find_all("loc") if loc.text]
                if soup.find("sitemapindex") and seen_indexes < 5:
                    seen_indexes += 1
                    for child in locs[:10]:
                        try:
                            child_resp = requests.get(
                                child, timeout=15, headers={"User-Agent": BROWSER_USER_AGENT}
                            )
                            child_soup = BeautifulSoup(child_resp.content, "xml")
                            seeds.extend(
                                loc.text.strip()
                                for loc in child_soup.find_all("loc")
                                if loc.text
                            )
                        except Exception:
                            continue
                else:
                    seeds.extend(locs)
            except Exception:
                continue
        return seeds
