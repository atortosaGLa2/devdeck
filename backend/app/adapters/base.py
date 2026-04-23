from abc import ABC, abstractmethod
from typing import Any


class BaseAdapter(ABC):
    """Base interface for VCS adapters (GitHub, Gitea)."""

    @abstractmethod
    async def list_repos(self, **filters) -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_repo(self, repo_id: str) -> dict[str, Any]:
        ...

    @abstractmethod
    async def get_commits(self, repo_id: str, limit: int = 20) -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_prs(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_issues(self, repo_id: str, state: str = "open") -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_branches(self, repo_id: str) -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_file_tree(self, repo_id: str, path: str = "") -> list[dict[str, Any]]:
        ...

    @abstractmethod
    async def get_file_content(self, repo_id: str, path: str) -> dict[str, Any]:
        ...
