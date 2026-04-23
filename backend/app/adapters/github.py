"""Adaptador GitHub — usa httpx async para consumir la API REST v3/v4."""
import base64
from typing import Any

import httpx

from app.adapters.base import BaseAdapter
from app.config import settings

GITHUB_API = "https://api.github.com"


class GitHubAdapter(BaseAdapter):
    """Implementación async del adapter GitHub usando httpx."""

    def __init__(self):
        if settings.github_token:
            headers = {
                "Authorization": f"Bearer {settings.github_token}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            }
        else:
            headers = {
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            }
        self.client = httpx.AsyncClient(
            base_url=GITHUB_API,
            headers=headers,
            timeout=30.0,
        )

    # ------------------------------------------------------------------
    # Normalización
    # ------------------------------------------------------------------

    def _normalize_repo(self, raw: dict) -> dict:
        return {
            "id": raw["full_name"],
            "source": "github",
            "owner": raw["owner"]["login"],
            "name": raw["name"],
            "full_name": raw["full_name"],
            "description": raw.get("description"),
            "url": raw["html_url"],
            "clone_url": raw["clone_url"],
            "private": raw["private"],
            "archived": raw.get("archived", False),
            "fork": raw.get("fork", False),
            "stars": raw["stargazers_count"],
            "forks": raw["forks_count"],
            "open_issues": raw["open_issues_count"],
            "language": raw.get("language"),
            "languages": {},  # se rellena con get_languages si se pide
            "topics": raw.get("topics", []),
            "license": raw["license"]["name"] if raw.get("license") else None,
            "size_kb": raw["size"],
            "default_branch": raw["default_branch"],
            "created_at": raw["created_at"],
            "updated_at": raw["updated_at"],
            "pushed_at": raw["pushed_at"],
            "has_actions": True,
        }

    def _normalize_commit(self, raw: dict) -> dict:
        commit = raw.get("commit", {})
        author = commit.get("author") or {}
        committer = raw.get("author") or {}
        sha = raw.get("sha", "")
        return {
            "sha": sha,
            "short_sha": sha[:7],
            "message": commit.get("message", ""),
            "author": {
                "name": author.get("name", ""),
                "email": author.get("email", ""),
                "avatar": committer.get("avatar_url", ""),
            },
            "committed_at": author.get("date", ""),
            "diff_url": raw.get("html_url", ""),
        }

    def _normalize_pr(self, raw: dict) -> dict:
        user = raw.get("user") or {}
        labels = raw.get("labels") or []
        reviewers = raw.get("requested_reviewers") or []
        return {
            "number": raw.get("number"),
            "title": raw.get("title", ""),
            "state": "merged" if raw.get("merged_at") else raw.get("state", "open"),
            "author": raw.get("author") or user.get("login", "—"),
            "created_at": raw.get("created_at", ""),
            "labels": [l["name"] if isinstance(l, dict) else l for l in labels],
            "reviewers": [r["login"] if isinstance(r, dict) else r for r in reviewers],
        }

    def _normalize_issue(self, raw: dict) -> dict:
        user = raw.get("user") or {}
        labels = raw.get("labels") or []
        return {
            "number": raw.get("number"),
            "title": raw.get("title", ""),
            "state": raw.get("state", "open"),
            "author": raw.get("author") or user.get("login", "—"),
            "created_at": raw.get("created_at", ""),
            "labels": [l["name"] if isinstance(l, dict) else l for l in labels],
        }

    # ------------------------------------------------------------------
    # Métodos principales
    # ------------------------------------------------------------------

    async def list_repos(self, **filters) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return _MOCK_GITHUB_REPOS

        repos: list[dict] = []

        # Repos propios del usuario
        resp = await self.client.get("/user/repos", params={"per_page": 100, "type": "all"})
        resp.raise_for_status()
        repos.extend(resp.json())

        # Repos de las organizaciones del usuario
        orgs_resp = await self.client.get("/user/orgs")
        orgs_resp.raise_for_status()
        for org in orgs_resp.json():
            org_login = org["login"]
            org_resp = await self.client.get(
                f"/orgs/{org_login}/repos", params={"per_page": 100, "type": "all"}
            )
            if org_resp.status_code == 200:
                repos.extend(org_resp.json())

        # Eliminar duplicados por full_name
        seen: set[str] = set()
        unique_repos: list[dict] = []
        for r in repos:
            fn = r.get("full_name", "")
            if fn not in seen:
                seen.add(fn)
                unique_repos.append(r)

        normalized = [self._normalize_repo(r) for r in unique_repos]

        # Aplicar filtros opcionales
        language: str | None = filters.get("language")
        visibility: str | None = filters.get("visibility")
        search: str | None = filters.get("search")
        stars_min: int | None = filters.get("stars_min")

        if language:
            normalized = [r for r in normalized if (r.get("language") or "").lower() == language.lower()]
        if visibility:
            # visibility: "public" | "private"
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
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            for r in _MOCK_GITHUB_REPOS:
                if r["id"] == repo_id or r["full_name"] == repo_id:
                    return r
            return _MOCK_GITHUB_REPOS[0]

        resp = await self.client.get(f"/repos/{repo_id}")
        resp.raise_for_status()
        return self._normalize_repo(resp.json())

    async def get_commits(self, repo_id: str, limit: int = 20) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return _MOCK_COMMITS[:limit]

        resp = await self.client.get(
            f"/repos/{repo_id}/commits", params={"per_page": limit}
        )
        resp.raise_for_status()
        return [self._normalize_commit(c) for c in resp.json()]

    async def get_prs(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return [self._normalize_pr(pr) for pr in _MOCK_PRS]

        resp = await self.client.get(
            f"/repos/{repo_id}/pulls", params={"state": state, "per_page": 50}
        )
        resp.raise_for_status()
        return [self._normalize_pr(pr) for pr in resp.json()]

    async def get_issues(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return [self._normalize_issue(i) for i in _MOCK_ISSUES]

        resp = await self.client.get(
            f"/repos/{repo_id}/issues",
            params={"state": state, "per_page": 50, "pulls": "false"},
        )
        resp.raise_for_status()
        return [self._normalize_issue(i) for i in resp.json() if "pull_request" not in i]

    async def get_branches(self, repo_id: str) -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return _MOCK_BRANCHES

        resp = await self.client.get(
            f"/repos/{repo_id}/branches", params={"per_page": 100}
        )
        resp.raise_for_status()
        raw_branches = resp.json()

        # Averiguar rama por defecto para comparar ahead/behind
        repo_resp = await self.client.get(f"/repos/{repo_id}")
        default_branch = "main"
        if repo_resp.status_code == 200:
            default_branch = repo_resp.json().get("default_branch", "main")

        branches: list[dict] = []
        for branch in raw_branches:
            branch_name = branch["name"]
            ahead = 0
            behind = 0
            # Solo comparamos si la rama no es la rama por defecto
            if branch_name != default_branch:
                cmp_resp = await self.client.get(
                    f"/repos/{repo_id}/compare/{default_branch}...{branch_name}"
                )
                if cmp_resp.status_code == 200:
                    cmp_data = cmp_resp.json()
                    ahead = cmp_data.get("ahead_by", 0)
                    behind = cmp_data.get("behind_by", 0)
            branches.append({
                "name": branch_name,
                "sha": branch["commit"]["sha"],
                "protected": branch.get("protected", False),
                "ahead": ahead,
                "behind": behind,
                "is_default": branch_name == default_branch,
            })

        return branches

    async def get_file_tree(self, repo_id: str, path: str = "") -> list[dict[str, Any]]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return _MOCK_FILE_TREE

        resp = await self.client.get(f"/repos/{repo_id}/contents/{path}")
        resp.raise_for_status()
        data = resp.json()
        # La API devuelve un objeto si es fichero, lista si es directorio
        if isinstance(data, list):
            return data
        return [data]

    async def get_file_content(self, repo_id: str, path: str) -> dict[str, Any]:
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return {"path": path, "content": "# Mock content\nprint('hello world')\n", "encoding": "utf-8"}

        resp = await self.client.get(f"/repos/{repo_id}/contents/{path}")
        resp.raise_for_status()
        data = resp.json()
        # Decodificamos el contenido base64 que devuelve GitHub
        raw_content = data.get("content", "")
        decoded = base64.b64decode(raw_content).decode("utf-8", errors="replace")
        return {
            "path": path,
            "content": decoded,
            "encoding": "utf-8",
            "sha": data.get("sha"),
            "size": data.get("size"),
        }

    # ------------------------------------------------------------------
    # Métodos extra
    # ------------------------------------------------------------------

    async def get_releases(self, repo_id: str, limit: int = 5) -> list[dict[str, Any]]:
        """Obtiene las últimas releases publicadas del repo."""
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return _MOCK_RELEASES[:limit]

        resp = await self.client.get(
            f"/repos/{repo_id}/releases", params={"per_page": limit}
        )
        resp.raise_for_status()
        return resp.json()

    async def get_ci_status(self, repo_id: str) -> dict[str, Any]:
        """Devuelve el estado del último workflow run de GitHub Actions."""
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return {
                "status": "success",
                "workflow": "CI",
                "run_url": "https://github.com/mock/repo/actions/runs/1",
                "conclusion": "success",
                "created_at": "2026-04-22T10:00:00Z",
            }

        resp = await self.client.get(
            f"/repos/{repo_id}/actions/runs", params={"per_page": 1}
        )
        if resp.status_code != 200:
            return {"status": "none", "workflow": None, "run_url": None}

        data = resp.json()
        runs = data.get("workflow_runs", [])
        if not runs:
            return {"status": "none", "workflow": None, "run_url": None}

        run = runs[0]
        return {
            "status": run.get("status"),
            "workflow": run.get("name"),
            "run_url": run.get("html_url"),
            "conclusion": run.get("conclusion"),
            "created_at": run.get("created_at"),
        }

    async def get_languages(self, repo_id: str) -> dict[str, int]:
        """Devuelve el desglose de bytes por lenguaje del repo."""
        # MOCK: devuelve datos realistas cuando no hay token configurado
        if not settings.github_token:
            return {"Python": 45000, "TypeScript": 30000, "JavaScript": 15000}

        resp = await self.client.get(f"/repos/{repo_id}/languages")
        if resp.status_code != 200:
            return {}
        return resp.json()


# ------------------------------------------------------------------
# MOCK: datos realistas para cuando no hay token configurado
# ------------------------------------------------------------------

_MOCK_GITHUB_REPOS = [
    {
        "id": "octocat/Hello-World",
        "source": "github",
        "owner": "octocat",
        "name": "Hello-World",
        "full_name": "octocat/Hello-World",
        "description": "My first repository on GitHub!",
        "url": "https://github.com/octocat/Hello-World",
        "clone_url": "https://github.com/octocat/Hello-World.git",
        "private": False,
        "archived": False,
        "fork": False,
        "stars": 2341,
        "forks": 1870,
        "open_issues": 4,
        "language": "Python",
        "languages": {"Python": 45000, "Shell": 3200},
        "topics": ["tutorial", "github"],
        "license": "MIT License",
        "size_kb": 1024,
        "default_branch": "main",
        "created_at": "2011-01-26T19:01:12Z",
        "updated_at": "2026-04-20T08:30:00Z",
        "pushed_at": "2026-04-22T14:15:00Z",
        "has_actions": True,
    },
    {
        "id": "octocat/devdeck",
        "source": "github",
        "owner": "octocat",
        "name": "devdeck",
        "full_name": "octocat/devdeck",
        "description": "Unified GitHub + Gitea developer dashboard",
        "url": "https://github.com/octocat/devdeck",
        "clone_url": "https://github.com/octocat/devdeck.git",
        "private": False,
        "archived": False,
        "fork": False,
        "stars": 87,
        "forks": 12,
        "open_issues": 7,
        "language": "TypeScript",
        "languages": {"TypeScript": 60000, "Python": 30000, "CSS": 5000},
        "topics": ["dashboard", "github", "gitea", "developer-tools"],
        "license": "Apache-2.0",
        "size_kb": 8192,
        "default_branch": "main",
        "created_at": "2025-11-01T09:00:00Z",
        "updated_at": "2026-04-23T07:00:00Z",
        "pushed_at": "2026-04-23T07:00:00Z",
        "has_actions": True,
    },
    {
        "id": "octocat/api-gateway",
        "source": "github",
        "owner": "octocat",
        "name": "api-gateway",
        "full_name": "octocat/api-gateway",
        "description": "Lightweight API gateway with rate limiting and auth",
        "url": "https://github.com/octocat/api-gateway",
        "clone_url": "https://github.com/octocat/api-gateway.git",
        "private": True,
        "archived": False,
        "fork": False,
        "stars": 23,
        "forks": 4,
        "open_issues": 2,
        "language": "Go",
        "languages": {"Go": 55000, "Makefile": 1200},
        "topics": ["golang", "api", "gateway"],
        "license": "MIT License",
        "size_kb": 3456,
        "default_branch": "main",
        "created_at": "2024-03-15T11:00:00Z",
        "updated_at": "2026-03-10T16:00:00Z",
        "pushed_at": "2026-03-10T16:00:00Z",
        "has_actions": True,
    },
    {
        "id": "octocat/ml-experiments",
        "source": "github",
        "owner": "octocat",
        "name": "ml-experiments",
        "full_name": "octocat/ml-experiments",
        "description": "Collection of ML experiments and notebooks",
        "url": "https://github.com/octocat/ml-experiments",
        "clone_url": "https://github.com/octocat/ml-experiments.git",
        "private": False,
        "archived": False,
        "fork": False,
        "stars": 156,
        "forks": 43,
        "open_issues": 1,
        "language": "Python",
        "languages": {"Python": 120000, "Jupyter Notebook": 40000},
        "topics": ["machine-learning", "pytorch", "transformers"],
        "license": "MIT License",
        "size_kb": 25600,
        "default_branch": "main",
        "created_at": "2023-06-01T08:00:00Z",
        "updated_at": "2026-02-14T12:00:00Z",
        "pushed_at": "2026-02-14T12:00:00Z",
        "has_actions": True,
    },
    {
        "id": "octocat/dotfiles",
        "source": "github",
        "owner": "octocat",
        "name": "dotfiles",
        "full_name": "octocat/dotfiles",
        "description": "Personal dotfiles managed with chezmoi",
        "url": "https://github.com/octocat/dotfiles",
        "clone_url": "https://github.com/octocat/dotfiles.git",
        "private": False,
        "archived": False,
        "fork": False,
        "stars": 34,
        "forks": 8,
        "open_issues": 0,
        "language": "Shell",
        "languages": {"Shell": 18000, "Lua": 4000},
        "topics": ["dotfiles", "chezmoi", "neovim"],
        "license": None,
        "size_kb": 512,
        "default_branch": "main",
        "created_at": "2022-01-10T20:00:00Z",
        "updated_at": "2026-04-18T09:30:00Z",
        "pushed_at": "2026-04-18T09:30:00Z",
        "has_actions": False,
    },
]

_MOCK_COMMITS = [
    {
        "sha": "a1b2c3d4e5f6789012345678901234567890abcd",
        "short_sha": "a1b2c3d",
        "message": "feat: add WebSocket support for real-time log streaming",
        "author": {
            "name": "Octocat",
            "email": "octocat@github.com",
            "avatar": "https://avatars.githubusercontent.com/u/583231?v=4",
        },
        "committed_at": "2026-04-23T07:00:00Z",
        "diff_url": "https://github.com/octocat/devdeck/commit/a1b2c3d4",
    },
    {
        "sha": "b2c3d4e5f67890123456789012345678901abcde",
        "short_sha": "b2c3d4e",
        "message": "fix: resolve CORS issue in FastAPI middleware",
        "author": {
            "name": "Octocat",
            "email": "octocat@github.com",
            "avatar": "https://avatars.githubusercontent.com/u/583231?v=4",
        },
        "committed_at": "2026-04-22T15:30:00Z",
        "diff_url": "https://github.com/octocat/devdeck/commit/b2c3d4e5",
    },
    {
        "sha": "c3d4e5f6789012345678901234567890123abcdef",
        "short_sha": "c3d4e5f",
        "message": "chore: update dependencies to latest versions",
        "author": {
            "name": "Octocat",
            "email": "octocat@github.com",
            "avatar": "https://avatars.githubusercontent.com/u/583231?v=4",
        },
        "committed_at": "2026-04-21T11:00:00Z",
        "diff_url": "https://github.com/octocat/devdeck/commit/c3d4e5f6",
    },
]

_MOCK_PRS = [
    {
        "number": 42,
        "title": "feat: implement Gitea adapter with full API support",
        "state": "open",
        "user": {"login": "octocat", "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4"},
        "html_url": "https://github.com/octocat/devdeck/pull/42",
        "created_at": "2026-04-20T10:00:00Z",
        "updated_at": "2026-04-22T16:00:00Z",
    },
    {
        "number": 41,
        "title": "fix: cache TTL not respecting config value",
        "state": "open",
        "user": {"login": "contributor1", "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4"},
        "html_url": "https://github.com/octocat/devdeck/pull/41",
        "created_at": "2026-04-19T14:00:00Z",
        "updated_at": "2026-04-21T09:00:00Z",
    },
]

_MOCK_ISSUES = [
    {
        "number": 15,
        "title": "Support multiple Gitea instances",
        "state": "open",
        "user": {"login": "octocat"},
        "html_url": "https://github.com/octocat/devdeck/issues/15",
        "created_at": "2026-04-15T08:00:00Z",
        "labels": [{"name": "enhancement", "color": "84b6eb"}],
    },
    {
        "number": 12,
        "title": "Docker container stats not updating in real-time",
        "state": "open",
        "user": {"login": "user2"},
        "html_url": "https://github.com/octocat/devdeck/issues/12",
        "created_at": "2026-04-10T17:00:00Z",
        "labels": [{"name": "bug", "color": "d73a4a"}],
    },
]

_MOCK_BRANCHES = [
    {"name": "main", "sha": "a1b2c3d4e5f6", "protected": True, "ahead": 0, "behind": 0, "is_default": True},
    {"name": "feature/websocket-logs", "sha": "b2c3d4e5f6a1", "protected": False, "ahead": 3, "behind": 1, "is_default": False},
    {"name": "fix/cors-middleware", "sha": "c3d4e5f6a1b2", "protected": False, "ahead": 1, "behind": 0, "is_default": False},
]

_MOCK_FILE_TREE = [
    {"name": "app", "path": "app", "type": "dir", "size": 0},
    {"name": "pyproject.toml", "path": "pyproject.toml", "type": "file", "size": 812},
    {"name": "Dockerfile", "path": "Dockerfile", "type": "file", "size": 456},
    {"name": "README.md", "path": "README.md", "type": "file", "size": 2048},
    {"name": ".env.example", "path": ".env.example", "type": "file", "size": 128},
]

_MOCK_RELEASES = [
    {
        "id": 1,
        "tag_name": "v1.2.0",
        "name": "v1.2.0 — WebSocket support",
        "body": "Added real-time log streaming via WebSockets.",
        "draft": False,
        "prerelease": False,
        "created_at": "2026-04-01T10:00:00Z",
        "published_at": "2026-04-01T12:00:00Z",
        "html_url": "https://github.com/octocat/devdeck/releases/tag/v1.2.0",
    },
    {
        "id": 2,
        "tag_name": "v1.1.0",
        "name": "v1.1.0 — Gitea adapter",
        "body": "Full Gitea API integration.",
        "draft": False,
        "prerelease": False,
        "created_at": "2026-03-15T10:00:00Z",
        "published_at": "2026-03-15T12:00:00Z",
        "html_url": "https://github.com/octocat/devdeck/releases/tag/v1.1.0",
    },
]
