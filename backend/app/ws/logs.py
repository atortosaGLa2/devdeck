"""
WebSocket handler para streaming de logs de contenedores Docker.
Envía cada línea de log al cliente en tiempo real.
"""
from fastapi import WebSocket, WebSocketDisconnect

from app.services.docker_service import DockerService

# Instancia compartida del servicio Docker
_docker = DockerService()


async def logs_handler(websocket: WebSocket, cid: str) -> None:
    """
    Hace streaming de los logs del contenedor vía WebSocket.
    Envía las últimas 100 líneas y luego sigue en tiempo real.
    Cierra la conexión cuando el contenedor termina o el cliente desconecta.
    """
    await websocket.accept()
    try:
        async for line in _docker.stream_logs(cid):
            await websocket.send_text(line)
    except WebSocketDisconnect:
        # El cliente cerró la conexión — comportamiento normal
        pass
    except Exception as e:
        try:
            await websocket.send_text(f"# Error: {e}\n")
        except Exception:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass
