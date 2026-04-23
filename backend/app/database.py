"""Gestión de la conexión a SQLite vía aiosqlite.

La conexión persiste durante toda la vida de la app (app.state.db).
get_db() actúa como dependency de FastAPI para los routers que lo necesiten.
"""
import aiosqlite
from fastapi import Request

from app.config import settings

# Ruta al fichero SQLite — compatible con sqlite:////abs/path y sqlite:///rel/path
DB_PATH = settings.database_url.replace("sqlite:////", "/").replace("sqlite:///", "")


async def get_db(request: Request) -> aiosqlite.Connection:
    """Dependency de FastAPI — devuelve la conexión compartida de app.state."""
    return request.app.state.db


async def init_db(db: aiosqlite.Connection | None = None) -> None:
    """Inicializa el esquema de la base de datos ejecutando schema.sql."""
    if db is not None:
        # Se usa la conexión ya abierta (caso startup)
        with open("app/cache/schema.sql") as f:
            await db.executescript(f.read())
        await db.commit()
    else:
        # Fallback: abre una conexión temporal (compatibilidad con el main.py original)
        async with aiosqlite.connect(DB_PATH) as conn:
            with open("app/cache/schema.sql") as f:
                await conn.executescript(f.read())
            await conn.commit()
