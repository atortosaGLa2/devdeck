"""Router de repositorios — endpoints REST para GitHub y Gitea."""
import asyncio
import os
import urllib.parse
from typing import Annotated

import aiosqlite
from fastapi import APIRouter, Depends, HTTPException, Query, Request

from app.adapters.github import GitHubAdapter
from app.adapters.gitea import GiteaAdapter
from app.cache.manager import CacheManager
from app.config import settings

router = APIRouter(tags=["repos"])

# Adaptadores singleton — se inicializan una sola vez al importar el módulo
_github = GitHubAdapter()
_gitea = GiteaAdapter()


def get_adapter(source: str):
    """Devuelve el adaptador correcto según la fuente indicada."""
    if source == "github":
        return _github
    if source == "gitea":
        return _gitea
    raise HTTPException(status_code=400, detail=f"Fuente desconocida: {source}. Usa 'github' o 'gitea'.")


async def get_cache(request: Request) -> CacheManager:
    """Dependency que devuelve un CacheManager usando la conexión de app.state."""
    db: aiosqlite.Connection = request.app.state.db
    return CacheManager(db)


# ------------------------------------------------------------------
# Listado y detalle de repos
# ------------------------------------------------------------------

@router.get("/repos")
async def list_repos(
    source: str | None = Query(None, description="'github' | 'gitea' | None para ambas"),
    language: str | None = Query(None),
    visibility: str | None = Query(None, description="'public' | 'private'"),
    search: str | None = Query(None),
    stars_min: int | None = Query(None),
    cache: CacheManager = Depends(get_cache),
):
    """Lista repos de una o ambas fuentes, con filtros opcionales."""
    filters = {k: v for k, v in {
        "language": language,
        "visibility": visibility,
        "search": search,
        "stars_min": stars_min,
    }.items() if v is not None}

    sources = ["github", "gitea"] if source is None else [source]
    all_repos: list[dict] = []

    for src in sources:
        # Clave de caché única por fuente y combinación de filtros
        filter_key = "&".join(f"{k}={v}" for k, v in sorted(filters.items()))
        cache_key = f"repos:{src}:{filter_key}"

        cached = await cache.get(cache_key)
        if cached is not None:
            all_repos.extend(cached)
            continue

        adapter = get_adapter(src)
        try:
            repos = await adapter.list_repos(**filters)
        except Exception as exc:
            # No bloqueamos la respuesta — seguimos con las demás fuentes
            import logging
            logging.getLogger(__name__).warning("Error obteniendo repos de %s: %s", src, exc)
            repos = []

        await cache.set(cache_key, repos)
        all_repos.extend(repos)

    return all_repos


@router.get("/repos/{source}/{owner}/{name}")
async def get_repo(
    source: str,
    owner: str,
    name: str,
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve los detalles de un repo concreto."""
    repo_id = f"{owner}/{name}"
    cache_key = f"repo:{source}:{repo_id}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        repo = await adapter.get_repo(repo_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener repo {repo_id}: {exc}")

    await cache.set(cache_key, repo)
    return repo


# ------------------------------------------------------------------
# Pull requests e Issues
# ------------------------------------------------------------------

@router.get("/repos/{source}/{owner}/{name}/prs")
async def get_prs(
    source: str,
    owner: str,
    name: str,
    state: str = Query("open", description="'open' | 'closed' | 'all'"),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve las pull requests del repo."""
    repo_id = f"{owner}/{name}"
    cache_key = f"prs:{source}:{repo_id}:{state}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        prs = await adapter.get_prs(repo_id, state=state)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener PRs de {repo_id}: {exc}")

    await cache.set(cache_key, prs)
    return prs


@router.get("/repos/{source}/{owner}/{name}/issues")
async def get_issues(
    source: str,
    owner: str,
    name: str,
    state: str = Query("open", description="'open' | 'closed' | 'all'"),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve los issues del repo (excluye PRs)."""
    repo_id = f"{owner}/{name}"
    cache_key = f"issues:{source}:{repo_id}:{state}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        issues = await adapter.get_issues(repo_id, state=state)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener issues de {repo_id}: {exc}")

    await cache.set(cache_key, issues)
    return issues


# ------------------------------------------------------------------
# Branches
# ------------------------------------------------------------------

@router.get("/repos/{source}/{owner}/{name}/branches")
async def get_branches(
    source: str,
    owner: str,
    name: str,
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve las ramas del repo con información de ahead/behind."""
    repo_id = f"{owner}/{name}"
    cache_key = f"branches:{source}:{repo_id}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        branches = await adapter.get_branches(repo_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener branches de {repo_id}: {exc}")

    await cache.set(cache_key, branches)
    return branches


# ------------------------------------------------------------------
# Árbol de ficheros y contenido
# ------------------------------------------------------------------

@router.get("/repos/{source}/{owner}/{name}/files")
async def get_file_tree(
    source: str,
    owner: str,
    name: str,
    path: str = Query("", description="Ruta relativa dentro del repo"),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve el árbol de ficheros de una ruta dentro del repo."""
    repo_id = f"{owner}/{name}"
    cache_key = f"files:{source}:{repo_id}:{path}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        tree = await adapter.get_file_tree(repo_id, path=path)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener árbol de ficheros de {repo_id}: {exc}")

    await cache.set(cache_key, tree)
    return tree


@router.get("/repos/{source}/{owner}/{name}/files/content")
async def get_file_content(
    source: str,
    owner: str,
    name: str,
    path: str = Query(..., description="Ruta del fichero a leer"),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve el contenido decodificado de un fichero."""
    repo_id = f"{owner}/{name}"
    cache_key = f"content:{source}:{repo_id}:{path}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        content = await adapter.get_file_content(repo_id, path)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener contenido de {path}: {exc}")

    await cache.set(cache_key, content)
    return content


# ------------------------------------------------------------------
# Releases y CI status
# ------------------------------------------------------------------

@router.get("/repos/{source}/{owner}/{name}/releases")
async def get_releases(
    source: str,
    owner: str,
    name: str,
    limit: int = Query(5, ge=1, le=50),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve las últimas releases del repo."""
    repo_id = f"{owner}/{name}"
    cache_key = f"releases:{source}:{repo_id}:{limit}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    if source != "github":
        # Gitea no tiene releases en el mismo sentido; devolvemos lista vacía
        return []

    try:
        releases = await _github.get_releases(repo_id, limit=limit)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener releases de {repo_id}: {exc}")

    await cache.set(cache_key, releases)
    return releases


@router.get("/repos/{source}/{owner}/{name}/ci-status")
async def get_ci_status(
    source: str,
    owner: str,
    name: str,
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve el estado del último workflow run de GitHub Actions."""
    repo_id = f"{owner}/{name}"
    cache_key = f"ci:{source}:{repo_id}"

    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    if source != "github":
        return {"status": "none", "workflow": None, "run_url": None}

    try:
        ci = await _github.get_ci_status(repo_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener CI status de {repo_id}: {exc}")

    # TTL corto para CI (30 s) para que refleje cambios rápidos
    await cache.set(cache_key, ci, ttl=30)
    return ci


# ------------------------------------------------------------------
# Acciones locales: clone y abrir en VS Code
# ------------------------------------------------------------------

@router.post("/repos/{source}/{owner}/{name}/clone")
async def clone_repo(
    source: str,
    owner: str,
    name: str,
    cache: CacheManager = Depends(get_cache),
):
    """Clona el repo en el path local configurado (clone_base_path)."""
    repo_id = f"{owner}/{name}"
    adapter = get_adapter(source)

    try:
        repo = await adapter.get_repo(repo_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener info del repo: {exc}")

    clone_url: str = repo.get("clone_url", "")
    repo_name: str = repo.get("name", name)
    clone_base: str = settings.clone_base_path
    dest_path = os.path.join(clone_base, repo_name)

    if os.path.exists(dest_path):
        raise HTTPException(
            status_code=409,
            detail=f"El directorio ya existe: {dest_path}. Borra o renombra antes de clonar.",
        )

    # Ejecutar git clone de forma asíncrona
    proc = await asyncio.create_subprocess_exec(
        "git", "clone", clone_url, dest_path,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    stdout, stderr = await proc.communicate()

    if proc.returncode != 0:
        error_msg = stderr.decode("utf-8", errors="replace")
        raise HTTPException(status_code=500, detail=f"git clone falló: {error_msg}")

    return {
        "status": "cloned",
        "path": dest_path,
        "repo": repo_name,
        "source": source,
    }


@router.post("/repos/{source}/{owner}/{name}/open-vscode")
async def open_vscode(
    source: str,
    owner: str,
    name: str,
):
    """Abre el repo local en VS Code."""
    repo_name = name.split("/")[-1] if "/" in name else name
    local_path = os.path.join(settings.clone_base_path, repo_name)

    if not os.path.exists(local_path):
        raise HTTPException(
            status_code=404,
            detail=f"El repo no está clonado localmente en {local_path}. Clónalo primero.",
        )

    proc = await asyncio.create_subprocess_exec(
        "code", local_path,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    await proc.communicate()

    if proc.returncode not in (0, None):
        raise HTTPException(status_code=500, detail="No se pudo abrir VS Code. ¿Está instalado y en el PATH?")

    return {"status": "opened", "path": local_path}


# ------------------------------------------------------------------
# Detección de stack tecnológico
# ------------------------------------------------------------------

@router.post("/repos/{source}/{owner}/{name}/detect-stack")
async def detect_stack(
    source: str,
    owner: str,
    name: str,
):
    """Detecta el stack tecnológico del repo clonado localmente."""
    from app.services.stack_detector import StackDetector

    repo_name = name.split("/")[-1] if "/" in name else name
    local_path = os.path.join(settings.clone_base_path, repo_name)

    if not os.path.exists(local_path):
        raise HTTPException(
            status_code=404,
            detail=f"El repo no está clonado en {local_path}. Clónalo antes de detectar el stack.",
        )

    detector = StackDetector()
    result = detector.detect(local_path)
    return result
