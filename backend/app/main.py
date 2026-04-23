"""Punto de entrada de la aplicación FastAPI DevDeck.

Registra todos los routers, middleware CORS, rutas WebSocket
y gestiona el ciclo de vida de la conexión a base de datos.
"""
import aiosqlite
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import DB_PATH, init_db
from app.routers import repos, commits, containers, kpis
from app.ws.logs import logs_handler
from app.ws.terminal import terminal_handler
from app.ws.clone import clone_handler

app = FastAPI(
    title="DevDeck API",
    version="0.1.0",
    description="Unified GitHub + Gitea dashboard API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrar routers REST
app.include_router(repos.router, prefix="/api")
app.include_router(commits.router, prefix="/api")
app.include_router(containers.router, prefix="/api")
app.include_router(kpis.router, prefix="/api")


# ------------------------------------------------------------------
# Ciclo de vida: startup y shutdown
# ------------------------------------------------------------------

@app.on_event("startup")
async def on_startup():
    """Abre la conexión SQLite y la guarda en app.state para reutilizarla en todos los requests."""
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    app.state.db = db
    await init_db(db)


@app.on_event("shutdown")
async def on_shutdown():
    """Cierra la conexión SQLite al apagar la aplicación."""
    if hasattr(app.state, "db"):
        await app.state.db.close()


# ------------------------------------------------------------------
# Endpoints WebSocket
# ------------------------------------------------------------------

@app.websocket("/ws/logs/{cid}")
async def ws_logs(websocket: WebSocket, cid: str):
    """WebSocket: streaming de logs de un contenedor Docker."""
    await logs_handler(websocket, cid)


@app.websocket("/ws/terminal/{cid}")
async def ws_terminal(websocket: WebSocket, cid: str):
    """WebSocket: terminal interactiva en un contenedor Docker."""
    await terminal_handler(websocket, cid)


@app.websocket("/ws/clone/{source}/{owner}/{name:path}")
async def ws_clone(websocket: WebSocket, source: str, owner: str, name: str):
    """WebSocket: streaming del progreso de clonación de un repositorio."""
    await clone_handler(websocket, source, f"{owner}/{name}")


# ------------------------------------------------------------------
# Endpoint de salud
# ------------------------------------------------------------------

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": app.version}
