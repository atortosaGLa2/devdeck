"""Router de KPIs — agrega métricas de GitHub y Gitea para el dashboard."""
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Any

import aiosqlite
from fastapi import APIRouter, Depends, HTTPException, Request

from app.adapters.github import GitHubAdapter
from app.adapters.gitea import GiteaAdapter
from app.cache.manager import CacheManager
from app.routers.repos import get_cache, _github, _gitea

router = APIRouter(tags=["kpis"])


def _parse_dt(dt_str: str | None) -> datetime | None:
    """Convierte una cadena ISO 8601 en datetime con timezone UTC."""
    if not dt_str:
        return None
    try:
        # Python 3.11+ soporta Z como UTC directamente
        return datetime.fromisoformat(dt_str.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None


@router.get("/kpis")
async def get_kpis(cache: CacheManager = Depends(get_cache)):
    """
    Agrega KPIs de ambas fuentes (GitHub + Gitea):
    - total_repos: número total de repositorios
    - commits_30d: actividad aproximada basada en pushed_at de los últimos 30 días
    - open_prs: suma de PRs abiertas en los repos más activos
    - open_issues: suma de issues abiertos
    - streak_days: días consecutivos con actividad (pushed_at)
    - languages: bytes de código por lenguaje sumados de todos los repos
    """
    cache_key = "kpis:aggregated"
    cached = await cache.get(cache_key)
    if cached is not None:
        return cached

    # Obtener repos de ambas fuentes en paralelo
    try:
        github_repos, gitea_repos = await asyncio.gather(
            _github.list_repos(),
            _gitea.list_repos(),
            return_exceptions=True,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Error al obtener repos: {exc}")

    # Normalizar resultados (si alguna fuente falla, usar lista vacía)
    all_repos: list[dict] = []
    if isinstance(github_repos, list):
        all_repos.extend(github_repos)
    if isinstance(gitea_repos, list):
        all_repos.extend(gitea_repos)

    total_repos = len(all_repos)

    # ----------------------------------------------------------------
    # commits_30d: repos con pushed_at en los últimos 30 días
    # (aproximación sin llamar al endpoint de commits de cada repo)
    # ----------------------------------------------------------------
    now = datetime.now(tz=timezone.utc)
    cutoff_30d = now - timedelta(days=30)
    commits_30d = sum(
        1 for r in all_repos
        if _parse_dt(r.get("pushed_at")) and _parse_dt(r.get("pushed_at")) >= cutoff_30d
    )

    # ----------------------------------------------------------------
    # open_prs y open_issues: suma directa desde la normalización
    # Los repos ya traen open_issues en el campo homónimo
    # ----------------------------------------------------------------
    open_issues = sum(r.get("open_issues", 0) for r in all_repos)

    # Para open_prs hacemos llamadas paralelas solo a los 5 repos más activos
    # para no sobrecargar la API en la primera carga del dashboard
    open_prs = 0
    active_repos = sorted(
        all_repos,
        key=lambda r: _parse_dt(r.get("pushed_at")) or datetime.min.replace(tzinfo=timezone.utc),
        reverse=True,
    )[:5]

    pr_tasks = []
    for repo in active_repos:
        src = repo.get("source", "github")
        rid = repo.get("full_name", "")
        if src == "github":
            pr_tasks.append(_github.get_prs(rid, state="open"))
        else:
            pr_tasks.append(_gitea.get_prs(rid, state="open"))

    if pr_tasks:
        pr_results = await asyncio.gather(*pr_tasks, return_exceptions=True)
        for result in pr_results:
            if isinstance(result, list):
                open_prs += len(result)

    # ----------------------------------------------------------------
    # streak_days: días consecutivos con al menos un push hasta hoy
    # ----------------------------------------------------------------
    push_dates: set[str] = set()
    for r in all_repos:
        dt = _parse_dt(r.get("pushed_at"))
        if dt:
            push_dates.add(dt.strftime("%Y-%m-%d"))

    streak_days = 0
    check_date = now.date()
    while check_date.isoformat() in push_dates:
        streak_days += 1
        check_date = (check_date - timedelta(days=1))

    # ----------------------------------------------------------------
    # languages: suma de size_kb por lenguaje
    # ----------------------------------------------------------------
    languages: dict[str, int] = {}
    for r in all_repos:
        lang = r.get("language")
        size = r.get("size_kb", 0) or 0
        if lang:
            languages[lang] = languages.get(lang, 0) + size

    # Ordenar por tamaño descendente y quedarnos con los 10 principales
    languages = dict(
        sorted(languages.items(), key=lambda x: x[1], reverse=True)[:10]
    )

    result = {
        "total_repos": total_repos,
        "commits_30d": commits_30d,
        "open_prs": open_prs,
        "open_issues": open_issues,
        "streak_days": streak_days,
        "languages": languages,
    }

    # Cache corto de 60 s para KPIs (son relativamente pesados de calcular)
    await cache.set(cache_key, result, ttl=60)
    return result


# ------------------------------------------------------------------
# Config endpoints — persiste key/value en la tabla config de SQLite
# ------------------------------------------------------------------

@router.get("/config")
async def get_config(request: Request):
    """Lee toda la configuración persistida en base de datos."""
    db: aiosqlite.Connection = request.app.state.db
    async with db.execute("SELECT key, value FROM config") as cursor:
        rows = await cursor.fetchall()
    return {row["key"]: row["value"] for row in rows}


@router.put("/config")
async def update_config(payload: dict, request: Request):
    """Guarda o actualiza pares clave/valor en la tabla config."""
    db: aiosqlite.Connection = request.app.state.db
    for key, value in payload.items():
        await db.execute(
            "INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)",
            (str(key), str(value)),
        )
    await db.commit()
    return {"status": "ok", "updated": list(payload.keys())}
