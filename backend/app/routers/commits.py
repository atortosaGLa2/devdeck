"""Router de commits — endpoint para obtener el historial de commits de un repo."""
from fastapi import APIRouter, Depends, HTTPException, Query

from app.adapters.github import GitHubAdapter
from app.adapters.gitea import GiteaAdapter
from app.cache.manager import CacheManager
from app.routers.repos import get_adapter, get_cache

router = APIRouter(tags=["commits"])


@router.get("/repos/{source}/{owner}/{name}/commits")
async def get_commits(
    source: str,
    owner: str,
    name: str,
    limit: int = Query(20, ge=1, le=100, description="Número máximo de commits a devolver"),
    cache: CacheManager = Depends(get_cache),
):
    """Devuelve el historial de commits de un repo, con caché TTL."""
    repo_id = f"{owner}/{name}"
    cache_key = f"commits:{source}:{repo_id}:{limit}"

    # Intentar leer de caché primero
    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    adapter = get_adapter(source)
    try:
        commits = await adapter.get_commits(repo_id, limit=limit)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener commits de {repo_id}: {exc}")

    # Guardar en caché y devolver
    await cache.set(cache_key, commits)
    return commits
