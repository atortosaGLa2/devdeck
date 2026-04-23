"""
WebSocket handler para streaming del progreso de git clone.
Envía cada línea de salida de git al cliente en tiempo real.
"""
import asyncio
import os

from fastapi import WebSocket, WebSocketDisconnect

from app.config import settings


async def clone_handler(websocket: WebSocket, source: str, repo_id: str) -> None:
    """
    Clona un repositorio y hace streaming del progreso via WebSocket.

    Parámetros:
        source  — 'github' | 'gitea'
        repo_id — 'owner/name' (ya decodificado)
    """
    await websocket.accept()

    repo_name = repo_id.split("/")[-1]
    local_path = os.path.join(settings.clone_base_path, repo_name)

    # Si ya está clonado, lo notificamos y cerramos
    if os.path.exists(local_path):
        await websocket.send_text(f"# Repo ya existe en {local_path}\n")
        await websocket.send_text('{"type": "complete", "percentage": 100, "message": "Ya clonado"}\n')
        await websocket.close()
        return

    # Construye la URL de clone según la fuente
    if source == "github":
        clone_url = f"https://github.com/{repo_id}.git"
    else:
        # Para Gitea usamos la URL base configurada
        gitea_base = settings.gitea_url.rstrip("/")
        clone_url = f"{gitea_base}/{repo_id}.git"

    await websocket.send_text(f"# Clonando {repo_id} desde {source}…\n")

    proc: asyncio.subprocess.Process | None = None
    try:
        proc = await asyncio.create_subprocess_exec(
            "git", "clone", "--progress", clone_url, local_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )

        assert proc.stdout is not None
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            await websocket.send_text(line.decode("utf-8", errors="replace"))

        await proc.wait()

        if proc.returncode == 0:
            await websocket.send_text(f"# Completado: {local_path}\n")
            await websocket.send_text(
                f'{{"type": "complete", "percentage": 100, "message": "Clonado en {local_path}"}}\n'
            )
        else:
            await websocket.send_text(f"# Error en la clonación (código {proc.returncode})\n")
            await websocket.send_text(
                f'{{"type": "error", "message": "git clone falló con código {proc.returncode}"}}\n'
            )

    except WebSocketDisconnect:
        # El cliente cerró la conexión — terminamos el proceso hijo si sigue corriendo
        if proc is not None:
            try:
                proc.terminate()
            except Exception:
                pass

    except Exception as e:
        try:
            await websocket.send_text(f"# Error inesperado: {e}\n")
            await websocket.send_text(f'{{"type": "error", "message": "{e}"}}\n')
        except Exception:
            pass

    finally:
        try:
            await websocket.close()
        except Exception:
            pass
