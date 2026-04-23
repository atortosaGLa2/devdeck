"""Adaptador Gitea — usa httpx async para consumir la API REST v1."""
import base64
from typing import Any

import httpx

from app.adapters.base import BaseAdapter
from app.config import settings


class GiteaAdapter(BaseAdapter):
    """Implementación async del adapter Gitea usando httpx."""

    def __init__(self):
        base_url = f"{settings.gitea_url}/api/v1" if settings.gitea_url else "http://localhost:3000/api/v1"
        headers: dict[str, str] = {}
        if settings.gitea_token:
            headers["Authorization"] = f"token {settings.gitea_token}"
        self.client = httpx.AsyncClient(
            base_url=base_url,
            headers=headers,
            timeout=30.0,
        )

    # ------------------------------------------------------------------
    # Normalización
    # ------------------------------------------------------------------

    def _normalize_repo(self, raw: dict) -> dict:
        owner = raw.get("owner") or {}
        license_info = raw.get("license") or {}
        return {
            "id": raw.get("full_name", ""),
            "source": "gitea",
            "owner": owner.get("login", ""),
            "name": raw.get("name", ""),
            "full_name": raw.get("full_name", ""),
            "description": raw.get("description"),
            "url": raw.get("html_url", ""),
            "clone_url": raw.get("clone_url", ""),
            "private": raw.get("private", False),
            "archived": raw.get("archived", False),
            "fork": raw.get("fork", False),
            "stars": raw.get("stars_count", 0),
            "forks": raw.get("forks_count", 0),
            "open_issues": raw.get("open_issues_count", 0),
            "language": raw.get("language"),
            "languages": {},
            "topics": raw.get("topics", []),
            "license": license_info.get("name") if license_info else None,
            "size_kb": raw.get("size", 0),
            "default_branch": raw.get("default_branch", "main"),
            "created_at": raw.get("created", ""),
            "updated_at": raw.get("updated", ""),
            "pushed_at": raw.get("updated", ""),  # Gitea no diferencia updated/pushed
            "has_actions": False,
        }

    def _normalize_commit(self, raw: dict) -> dict:
        commit = raw.get("commit", {})
        author = commit.get("author") or {}
        return {
            "sha": raw.get("sha", ""),
            "message": commit.get("message", ""),
            "author": {
                "name": author.get("name", ""),
                "email": author.get("email", ""),
                "login": None,
                "avatar_url": None,
            },
            "date": author.get("date", ""),
            "url": raw.get("html_url", ""),
        }

    # ------------------------------------------------------------------
    # Métodos principales
    # ------------------------------------------------------------------

    async def list_repos(self, **filters) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_REPOS

        repos: list[dict] = []

        # Búsqueda global de repos accesibles
        search_resp = await self.client.get(
            "/repos/search", params={"limit": 50, "token": settings.gitea_token}
        )
        if search_resp.status_code == 200:
            data = search_resp.json()
            repos.extend(data.get("data", []))

        # Repos del usuario autenticado (puede haber diferencias con la búsqueda)
        user_resp = await self.client.get("/user/repos")
        if user_resp.status_code == 200:
            repos.extend(user_resp.json())

        # Eliminar duplicados por full_name
        seen: set[str] = set()
        unique_repos: list[dict] = []
        for r in repos:
            fn = r.get("full_name", "")
            if fn not in seen:
                seen.add(fn)
                unique_repos.append(r)

        normalized = [self._normalize_repo(r) for r in unique_repos]

        # Aplicar filtros opcionales (mismo contrato que GitHub)
        language: str | None = filters.get("language")
        visibility: str | None = filters.get("visibility")
        search: str | None = filters.get("search")
        stars_min: int | None = filters.get("stars_min")

        if language:
            normalized = [r for r in normalized if (r.get("language") or "").lower() == language.lower()]
        if visibility:
            is_private = visibility == "private"
            normalized = [r for r in normalized if r["private"] == is_private]
        if search:
            search_lower = search.lower()
            normalized = [
                r for r in normalized
                if search_lower in r["name"].lower()
                or search_lower in (r.get("description") or "").lower()
            ]
        if stars_min is not None:
            normalized = [r for r in normalized if r["stars"] >= stars_min]

        return normalized

    async def get_repo(self, repo_id: str) -> dict[str, Any]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            for r in _MOCK_GITEA_REPOS:
                if r["id"] == repo_id or r["full_name"] == repo_id:
                    return r
            return _MOCK_GITEA_REPOS[0]

        resp = await self.client.get(f"/repos/{repo_id}")
        resp.raise_for_status()
        return self._normalize_repo(resp.json())

    async def get_commits(self, repo_id: str, limit: int = 20) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_COMMITS[:limit]

        resp = await self.client.get(
            f"/repos/{repo_id}/git/commits", params={"limit": limit}
        )
        resp.raise_for_status()
        return [self._normalize_commit(c) for c in resp.json()]

    async def get_prs(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_PRS

        resp = await self.client.get(
            f"/repos/{repo_id}/pulls", params={"state": state, "limit": 50}
        )
        resp.raise_for_status()
        return resp.json()

    async def get_issues(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_ISSUES

        resp = await self.client.get(
            f"/repos/{repo_id}/issues",
            params={"type": "issues", "state": state, "limit": 50},
        )
        resp.raise_for_status()
        return resp.json()

    async def get_branches(self, repo_id: str) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_BRANCHES

        resp = await self.client.get(f"/repos/{repo_id}/branches")
        resp.raise_for_status()
        raw_branches = resp.json()

        branches: list[dict] = []
        for branch in raw_branches:
            commit = branch.get("commit") or {}
            branches.append({
                "name": branch.get("name", ""),
                "sha": commit.get("id", ""),
                "protected": branch.get("protected", False),
                "ahead": 0,  # Gitea no expone ahead/behind directamente en este endpoint
                "behind": 0,
                "is_default": False,  # Se determina con get_repo si se necesita
            })

        return branches

    async def get_file_tree(self, repo_id: str, path: str = "") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return _MOCK_GITEA_FILE_TREE

        resp = await self.client.get(f"/repos/{repo_id}/contents/{path}")
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list):
            return data
        return [data]

    async def get_file_content(self, repo_id: str, path: str) -> dict[str, Any]:
        # MOCK: devuelve datos realistas cuando no hay URL de Gitea configurada
        if not settings.gitea_url:
            return {"path": path, "content": "# Mock Gitea content\nprint('hello from gitea')\n", "encoding": "utf-8"}

        # Gitea tiene un endpoint /raw/{path} para obtener el contenido en crudo
        resp = await self.client.get(f"/repos/{repo_id}/raw/{path}")
        resp.raise_for_status()
        return {
            "path": path,
            "content": resp.text,
            "encoding": "utf-8",
        }


# ------------------------------------------------------------------
# MOCK: datos realistas para cuando no hay URL de Gitea configurada
# ------------------------------------------------------------------

_MOCK_GITEA_REPOS = [
    {
        "id": "gitea-user/internal-tools",
        "source": "gitea",
        "owner": "gitea-user",
        "name": "internal-tools",
        "full_name": "gitea-user/internal-tools",
        "description": "Suite of internal automation tools for our team",
        "url": "http://localhost:3000/gitea-user/internal-tools",
        "clone_url": "http://localhost:3000/gitea-user/internal-tools.git",
        "private": True,
        "archived": False,
        "fork": False,
        "stars": 5,
        "forks": 1,
        "open_issues": 3,
        "language": "Python",
        "languages": {"Python": 28000, "Shell": 4000},
        "topics": ["automation", "internal"],
        "license": "MIT License",
        "size_kb": 2048,
        "default_branch": "main",
        "created_at": "2024-05-10T09:00:00Z",
        "updated_at": "2026-04-20T11:00:00Z",
        "pushed_at": "2026-04-20T11:00:00Z",
        "has_actions": False,
    },
    {
        "id": "gitea-user/self-hosted-ci",
        "source": "gitea",
        "owner": "gitea-user",
        "name": "self-hosted-ci",
        "full_name": "gitea-user/self-hosted-ci",
        "description": "Gitea Actions runner configuration and pipelines",
        "url": "http://localhost:3000/gitea-user/self-hosted-ci",
        "clone_url": "http://localhost:3000/gitea-user/self-hosted-ci.git",
        "private": False,
        "archived": False,
        "fork": False,
        "stars": 12,
        "forks": 3,
        "open_issues": 1,
        "language": "YAML",
        "languages": {"YAML": 8000, "Shell": 2000},
        "topics": ["ci", "gitea", "self-hosted"],
        "license": "Apache-2.0",
        "size_kb": 512,
        "default_branch": "main",
        "created_at": "2025-01-20T10:00:00Z",
        "updated_at": "2026-04-18T16:00:00Z",
        "pushed_at": "2026-04-18T16:00:00Z",
        "has_actions": False,
    },
    {
        "id": "gitea-user/notes",
        "source": "gitea",
        "owner": "gitea-user",
        "name": "notes",
        "full_name": "gitea-user/notes",
        "description": "Personal knowledge base and technical notes",
        "url": "http://localhost:3000/gitea-user/notes",
        "clone_url": "http://localhost:3000/gitea-user/notes.git",
        "private": True,
        "archived": False,
        "fork": False,
        "stars": 0,
        "forks": 0,
        "open_issues": 0,
        "language": "Markdown",
        "languages": {"Markdown": 65000},
        "topics": ["notes", "knowledge-base"],
        "license": None,
        "size_kb": 1024,
        "default_branch": "main",
        "created_at": "2023-09-01T08:00:00Z",
        "updated_at": "2026-04-23T06:00:00Z",
        "pushed_at": "2026-04-23T06:00:00Z",
        "has_actions": False,
    },
]

_MOCK_GITEA_COMMITS = [
    {
        "sha": "f1e2d3c4b5a6789012345678901234567890fedc",
        "message": "docs: update README with setup instructions",
        "author": {
            "name": "Gitea User",
            "email": "gitea-user@example.com",
            "login": None,
            "avatar_url": None,
        },
        "date": "2026-04-20T11:00:00Z",
        "url": "http://localhost:3000/gitea-user/internal-tools/commit/f1e2d3c4",
    },
    {
        "sha": "e2d3c4b5a6789012345678901234567890fedcba",
        "message": "feat: add Slack notification integration",
        "author": {
            "name": "Gitea User",
            "email": "gitea-user@example.com",
            "login": None,
            "avatar_url": None,
        },
        "date": "2026-04-15T14:00:00Z",
        "url": "http://localhost:3000/gitea-user/internal-tools/commit/e2d3c4b5",
    },
]

_MOCK_GITEA_PRS = [
    {
        "number": 3,
        "title": "feat: add retry logic for failed HTTP requests",
        "state": "open",
        "user": {"login": "gitea-user"},
        "html_url": "http://localhost:3000/gitea-user/internal-tools/pulls/3",
        "created_at": "2026-04-19T09:00:00Z",
        "updated_at": "2026-04-22T11:00:00Z",
    }
]

_MOCK_GITEA_ISSUES = [
    {
        "number": 7,
        "title": "Slack integration fails when channel is archived",
        "state": "open",
        "user": {"login": "gitea-user"},
        "html_url": "http://localhost:3000/gitea-user/internal-tools/issues/7",
        "created_at": "2026-04-12T10:00:00Z",
        "labels": [{"name": "bug", "color": "d73a4a"}],
    }
]

_MOCK_GITEA_BRANCHES = [
    {"name": "main", "sha": "f1e2d3c4b5a6", "protected": True, "ahead": 0, "behind": 0, "is_default": True},
    {"name": "feature/slack-notif", "sha": "e2d3c4b5a6f1", "protected": False, "ahead": 2, "behind": 0, "is_default": False},
]

_MOCK_GITEA_FILE_TREE = [
    {"name": "src", "path": "src", "type": "dir", "size": 0},
    {"name": "README.md", "path": "README.md", "type": "file", "size": 3072},
    {"name": "requirements.txt", "path": "requirements.txt", "type": "file", "size": 256},
    {"name": "Makefile", "path": "Makefile", "type": "file", "size": 512},
]
