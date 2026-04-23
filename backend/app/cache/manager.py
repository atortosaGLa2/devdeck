# módulo devdeck — implementación pendiente
import json
import time
from typing import Any

import aiosqlite

from app.config import settings


class CacheManager:
    """SQLite-backed async cache with TTL support."""

    def __init__(self, db: aiosqlite.Connection):
        self.db = db
        self.ttl = settings.cache_ttl

    async def get(self, key: str) -> Any | None:
        async with self.db.execute(
            "SELECT value, expires_at FROM cache WHERE key = ?", (key,)
        ) as cursor:
            row = await cursor.fetchone()
        if row is None:
            return None
        if row["expires_at"] < time.time():
            await self.delete(key)
            return None
        return json.loads(row["value"])

    async def set(self, key: str, value: Any, ttl: int | None = None) -> None:
        expires_at = time.time() + (ttl or self.ttl)
        await self.db.execute(
            "INSERT OR REPLACE INTO cache (key, value, expires_at) VALUES (?, ?, ?)",
            (key, json.dumps(value), expires_at),
        )
        await self.db.commit()

    async def delete(self, key: str) -> None:
        await self.db.execute("DELETE FROM cache WHERE key = ?", (key,))
        await self.db.commit()

    async def purge_expired(self) -> None:
        await self.db.execute("DELETE FROM cache WHERE expires_at < ?", (time.time(),))
        await self.db.commit()
