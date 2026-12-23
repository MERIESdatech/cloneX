import asyncio
import time
from pathlib import Path
from urllib.parse import urlparse
from uuid import UUID

from celery import states
from sqlalchemy import select

from app.workers.celery_app import celery_app
from app.database import AsyncSessionLocal
from app.models.crawl_job import CrawlJob
from app.models.project import Project
from app.services.crawler_service import CrawlerService, URLValidationError
from app.services.export_service import ExportService
from app.services.rewrite_service import RewriteService
from app.services.storage_service import StorageService


@celery_app.task(bind=True)
def run_crawl_task(self, job_id: str):
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(_run_crawl(self, job_id))
    finally:
        loop.close()


def _rewrite_js_asset_urls(text: str, asset_map: dict, js_local_path: str) -> str:
    """Point JS references (full URLs, origin+path and bare paths) at the
    locally captured files, relative to the JS file's own folder."""
    if not text or not asset_map:
        return text
    js_dir = Path(js_local_path).parent  # e.g. assets/js
    replacements = []
    for original_url, local in asset_map.items():
        parsed = urlparse(original_url)
        # local is like "css/main.css"; from assets/js/ that is ../css/main.css
        try:
            rel = "../" + local
        except Exception:
            continue
        variants = {original_url}
        if parsed.scheme and parsed.netloc:
            variants.add(f"{parsed.scheme}://{parsed.netloc}{parsed.path}")
            if parsed.query:
                variants.add(f"{parsed.scheme}://{parsed.netloc}{parsed.path}?{parsed.query}")
        if parsed.path:
            variants.add(parsed.path)
            if parsed.query:
                variants.add(f"{parsed.path}?{parsed.query}")
        for variant in variants:
            if variant and len(variant) > 1:
                replacements.append((variant, rel))
    # Longest first so specific URLs are replaced before their prefixes.
    replacements.sort(key=lambda item: -len(item[0]))
    for variant, rel in replacements:
        if variant in text:
            text = text.replace(variant, rel)
    return text


async def _run_crawl(self, job_id: str):
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(CrawlJob).where(CrawlJob.id == UUID(job_id)))
        job = result.scalars().first()
        if not job:
            raise ValueError(f"Crawl job {job_id} not found")

        proj_result = await session.execute(select(Project).where(Project.id == job.project_id))
        project = proj_result.scalars().first()
        if not project:
            raise ValueError(f"Project {job.project_id} not found")

        if job.status in ("cancelled", "completed"):
            return {"status": job.status}

        job.status = "running"
        job.progress = 0
        job.errors = []
        job.logs = []
        await session.commit()

        start_url = project.source_url
        options = job.options or {}
        max_depth = options.get("max_depth", 2)
        max_pages = options.get("max_pages", 20)
        respect_robots = options.get("respect_robots", True)
        max_concurrent = min(int(options.get("max_concurrent", 3) or 3), 4)
        wait_until = options.get("wait_until") or "networkidle"

        crawler_ref: dict = {}
        progress_lock = asyncio.Lock()
        last_commit = {"at": 0.0, "logs": [], "max_progress": 0}

        async def on_progress(done: int, total: int, url: str, status: int):
            # Live progress in the UI while pages are still being rendered.
            # Uses its OWN session under a lock: sharing the main session
            # across concurrent crawler workers corrupts the asyncpg
            # connection ("another operation is in progress") and kills
            # the crawl. Progress failures must never break the crawl.
            async with progress_lock:
                last_commit["logs"] = (last_commit["logs"] + [f"[{done}] {url} -> {status}"])[-200:]
                now = time.monotonic()
                if now - last_commit["at"] < 1.0:
                    return
                last_commit["at"] = now
                crawler = crawler_ref.get("crawler")
                crawled = 0
                if crawler is not None:
                    crawled = sum(1 for r in crawler.results.values() if r.status == 200)
                try:
                    async with AsyncSessionLocal() as progress_session:
                        res = await progress_session.execute(
                            select(CrawlJob).where(CrawlJob.id == job.id)
                        )
                        fresh = res.scalars().first()
                        if fresh is None or fresh.status == "cancelled":
                            return
                        fresh.crawled_pages = crawled
                        fresh.total_pages = max(total, done)
                        # Total grows as links are discovered; keep the bar monotonic.
                        computed = min(45, int(done / max(1, total) * 45))
                        last_commit["max_progress"] = max(last_commit["max_progress"], computed)
                        fresh.progress = last_commit["max_progress"]
                        fresh.logs = list(last_commit["logs"])
                        await progress_session.commit()
                except Exception:
                    pass

        try:
            crawler = CrawlerService(
                start_url=start_url,
                max_depth=max_depth,
                max_pages=max_pages,
                respect_robots=respect_robots,
                max_concurrent=max_concurrent,
                wait_until=wait_until,
                page_timeout=30000,
                on_progress=on_progress,
            )
            crawler_ref["crawler"] = crawler

            self.update_state(state=states.STARTED, meta={"status": "crawling pages"})
            pages = await crawler.crawl()

            # Pull progress writes made by the callback's own sessions.
            try:
                await session.refresh(job)
            except Exception:
                pass
            job.logs = list(last_commit["logs"])
            job.total_pages = len(pages)
            job.crawled_pages = sum(1 for r in pages.values() if r.status == 200)
            page_errors = [
                f"{r.url}: {r.error}" for r in pages.values() if r.error
            ]
            if page_errors:
                job.errors = (job.errors or []) + page_errors[:50]
            job.progress = 50
            await session.commit()

            self.update_state(state=states.STARTED, meta={"status": "downloading assets"})
            asset_map = await crawler.download_assets()
            job.downloaded_assets = len(asset_map)
            job.progress = 65
            await session.commit()

            storage = StorageService()
            rewriter = RewriteService(
                base_url=start_url,
                asset_map=asset_map,
                replacements=project.replacements or {},
            )
            total_assets = len(asset_map)
            for idx, (original_url, relative_path) in enumerate(asset_map.items()):
                try:
                    content = crawler.asset_blobs.get(original_url)
                    if content is None:
                        continue
                    # Rewrite CSS paths
                    if relative_path.lower().endswith(".css"):
                        try:
                            text = content.decode("utf-8", "ignore")
                            rewritten_css = rewriter.rewrite_css(text, original_url)
                            content = rewritten_css.encode("utf-8")
                        except Exception:
                            pass
                    # Point JS bundle references at the captured local files
                    # so lazy chunks and client-side routes work offline.
                    if relative_path.lower().endswith((".js", ".mjs")):
                        try:
                            text = content.decode("utf-8", "ignore")
                            text = _rewrite_js_asset_urls(text, asset_map, relative_path)
                            content = text.encode("utf-8")
                        except Exception:
                            pass
                    storage.write_bytes(str(project.id), relative_path, content)
                except Exception as exc:
                    job.errors = (job.errors or []) + [f"Asset failed {original_url}: {exc}"]

                if total_assets > 0:
                    job.progress = 65 + int((idx + 1) / total_assets * 20)
                    await session.commit()

            self.update_state(state=states.STARTED, meta={"status": "exporting project"})
            job.progress = 90
            await session.commit()

            export_service = ExportService(
                project_id=str(project.id),
                start_url=start_url,
                asset_map=asset_map,
                results=pages,
                replacements=project.replacements or {},
            )
            export_path = export_service.export_html()

            project.status = "ready"
            project.storage_path = export_path
            project.stats = {
                "pages": job.total_pages,
                "crawled_pages": job.crawled_pages,
                "assets": job.downloaded_assets,
                "errors": len(job.errors or []),
            }
            job.status = "completed"
            job.progress = 100
            job.logs = ((job.logs or []) + [
                f"Export complete: {job.crawled_pages} pages, {job.downloaded_assets} assets"
            ])[-200:]
            await session.commit()

            return {
                "status": "completed",
                "project_id": str(project.id),
                "pages": job.total_pages,
                "assets": job.downloaded_assets,
                "path": export_path,
            }

        except URLValidationError as exc:
            job.status = "failed"
            job.errors = (job.errors or []) + [str(exc)]
            project.status = "failed"
            await session.commit()
            self.update_state(state=states.FAILURE, meta={"exc": str(exc)})
            return {"status": "failed", "error": str(exc)}
        except Exception as exc:
            job.status = "failed"
            job.errors = (job.errors or []) + [str(exc)]
            project.status = "failed"
            await session.commit()
            self.update_state(state=states.FAILURE, meta={"exc": str(exc)})
            return {"status": "failed", "error": str(exc)}
