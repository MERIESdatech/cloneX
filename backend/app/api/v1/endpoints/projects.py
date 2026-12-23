import os
import posixpath
import re
import shutil
from pathlib import Path
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.project import Project
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate
from app.core.auth import (
    get_current_user,
    get_current_user_flexible,
    oauth2_scheme_optional,
    resolve_request_token,
)
from app.services.project_service import delete_project_storage
from app.services.export_service import ExportService

router = APIRouter()

_HTML_ATTR_RE = re.compile(r'(src|href)=("|\')([^"\']+)\2')
_CSS_URL_RE = re.compile(r'url\((["\']?)([^)"\']+)\1\)')


def _rewrite_preview_html(html: str, project_id: UUID, token: Optional[str]) -> str:
    """Point preview asset/page references at the authenticated API routes."""
    suffix = f"?access_token={token}" if token else ""

    def repl(match: re.Match) -> str:
        attr, quote, url = match.group(1), match.group(2), match.group(3)
        if url.startswith(("http://", "https://", "//", "data:", "mailto:", "tel:", "javascript:")):
            return match.group(0)
        path, _, frag = url.partition("#")
        path = path.split("?")[0]
        if not path:
            return match.group(0)
        clean = path
        while clean.startswith("../"):
            clean = clean[3:]
        if clean.startswith("./"):
            clean = clean[2:]
        clean = clean.lstrip("/")
        if clean.startswith("assets/"):
            target = f"/api/v1/projects/{project_id}/{clean}"
        elif clean.endswith((".html", ".htm")):
            target = f"/api/v1/projects/{project_id}/pages/{clean}"
        else:
            return match.group(0)
        target += suffix
        if frag:
            target += f"#{frag}"
        return f"{attr}={quote}{target}{quote}"

    html = _HTML_ATTR_RE.sub(repl, html)
    base_href = f"/api/v1/projects/{project_id}/pages/{suffix}"
    if "<base" not in html:
        html = html.replace("<head>", f'<head><base href="{base_href}">', 1)
    return html


def _rewrite_css_urls(css: str, project_id: UUID, file_path: str, token: Optional[str]) -> str:
    suffix = f"?access_token={token}" if token else ""
    base_dir = posixpath.dirname(file_path)

    def repl(match: re.Match) -> str:
        quote, url = match.group(1), match.group(2)
        if url.startswith(("http://", "https://", "//", "data:", "#")):
            return match.group(0)
        path = url.split("?")[0].split("#")[0]
        resolved = posixpath.normpath(posixpath.join(base_dir, path))
        return f"url(/api/v1/projects/{project_id}/assets/{resolved}{suffix})"

    return _CSS_URL_RE.sub(repl, css)


@router.get("", response_model=List[ProjectRead])
@router.get("/", response_model=List[ProjectRead])
async def list_projects(
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
):
    result = await session.execute(
        select(Project)
        .where(Project.owner_id == current_user.id)
        .offset(skip)
        .limit(limit)
        .order_by(Project.created_at.desc())
    )
    return result.scalars().all()


@router.post("", response_model=ProjectRead, status_code=201)
@router.post("/", response_model=ProjectRead, status_code=201)
async def create_project(
    project_in: ProjectCreate,
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = Project(
        owner_id=current_user.id,
        name=project_in.name,
        source_url=str(project_in.source_url),
        export_format=project_in.export_format,
        status="pending",
        stats={},
        replacements=project_in.replacements or {},
    )
    session.add(project)
    await session.commit()
    await session.refresh(project)
    return project


@router.get("/{project_id}", response_model=ProjectRead)
async def get_project(
    project_id: UUID,
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.put("/{project_id}", response_model=ProjectRead)
async def update_project(
    project_id: UUID,
    project_in: ProjectUpdate,
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if project_in.name is not None:
        project.name = project_in.name
    if project_in.status is not None:
        project.status = project_in.status
    if project_in.replacements is not None:
        project.replacements = project_in.replacements
    await session.commit()
    await session.refresh(project)
    return project


@router.delete("/{project_id}", status_code=204)
async def delete_project(
    project_id: UUID,
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if project.storage_path:
        delete_project_storage(project.storage_path)

    await session.delete(project)
    await session.commit()
    return None


@router.get("/{project_id}/preview")
async def preview_project(
    project_id: UUID,
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme_optional),
    access_token: Optional[str] = Query(None),
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if not project.storage_path:
        raise HTTPException(status_code=400, detail="Project has not been exported yet")

    index_path = Path(project.storage_path) / "pages" / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Preview not available")

    html = index_path.read_text(encoding="utf-8")
    effective_token = resolve_request_token(request, token, access_token)
    return HTMLResponse(content=_rewrite_preview_html(html, project_id, effective_token))


@router.get("/{project_id}/pages/{page_path:path}")
async def serve_project_page(
    project_id: UUID,
    page_path: str,
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme_optional),
    access_token: Optional[str] = Query(None),
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if not project.storage_path:
        raise HTTPException(status_code=400, detail="Project has not been exported yet")

    page_file = Path(project.storage_path) / "pages" / page_path
    try:
        page_file.resolve().relative_to((Path(project.storage_path) / "pages").resolve())
    except ValueError:
        raise HTTPException(status_code=403, detail="Access denied")

    if not page_file.exists() or not page_file.is_file():
        raise HTTPException(status_code=404, detail="Page not found")

    html = page_file.read_text(encoding="utf-8")
    effective_token = resolve_request_token(request, token, access_token)
    return HTMLResponse(content=_rewrite_preview_html(html, project_id, effective_token))


@router.get("/{project_id}/assets/{file_path:path}")
async def serve_project_asset(
    project_id: UUID,
    file_path: str,
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme_optional),
    access_token: Optional[str] = Query(None),
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_flexible),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if not project.storage_path:
        raise HTTPException(status_code=400, detail="Project has not been exported yet")

    asset_path = Path(project.storage_path) / file_path
    # Security: prevent directory traversal
    try:
        asset_path.resolve().relative_to(Path(project.storage_path).resolve())
    except ValueError:
        raise HTTPException(status_code=403, detail="Access denied")

    if not asset_path.exists() or not asset_path.is_file():
        raise HTTPException(status_code=404, detail="Asset not found")
    if asset_path.suffix.lower() == ".css":
        effective_token = resolve_request_token(request, token, access_token)
        css = asset_path.read_text(encoding="utf-8", errors="ignore")
        rewritten = _rewrite_css_urls(css, project_id, file_path, effective_token)
        return Response(content=rewritten, media_type="text/css")
    return FileResponse(asset_path)


@router.get("/{project_id}/download")
async def download_project(
    project_id: UUID,
    format: str = Query("zip", enum=["zip", "html"]),
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await session.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if not project.storage_path:
        raise HTTPException(status_code=400, detail="Project has not been exported yet")

    base_path = Path(project.storage_path)
    if format == "html":
        index_path = base_path / "pages" / "index.html"
        return FileResponse(index_path, filename=f"{project.name}.html")

    # ZIP export
    zip_dir = base_path.parent / "exports"
    zip_dir.mkdir(parents=True, exist_ok=True)
    zip_path = zip_dir / f"{project.id}.zip"

    if zip_path.exists():
        zip_path.unlink()

    shutil.make_archive(str(zip_path.with_suffix("")), "zip", base_path)

    return FileResponse(zip_path, filename=f"{project.name}.zip", media_type="application/zip")
