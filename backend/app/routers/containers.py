"""
Router de contenedores Docker para DevDeck.
Expone endpoints REST para start/stop/restart/status/delete y arranque de repos.
"""
import os

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.config import settings
from app.services.docker_service import DockerService
from app.services.stack_detector import StackDetector

router = APIRouter(prefix="/containers", tags=["containers"])

# Instancias singleton reutilizadas por todos los endpoints
_docker = DockerService()
_detector = StackDetector()


# ------------------------------------------------------------------
# Endpoints de gestión de contenedores
# ------------------------------------------------------------------

@router.get("")
async def list_containers():
    """Lista todos los contenedores DevDeck (incluye parados)."""
    return await _docker.list_containers()


@router.get("/{cid}")
async def get_container(cid: str):
    """Obtiene el estado de un contenedor por ID."""
    container = await _docker.get_container(cid)
    if not container:
        raise HTTPException(status_code=404, detail="Contenedor no encontrado")
    return container


@router.post("/{cid}/start")
async def start_container(cid: str):
    """Arranca un contenedor parado."""
    try:
        return await _docker.start_container(cid)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{cid}/stop")
async def stop_container(cid: str):
    """Para un contenedor en ejecución."""
    try:
        return await _docker.stop_container(cid)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/{cid}/restart")
async def restart_container(cid: str):
    """Reinicia un contenedor."""
    try:
        return await _docker.restart_container(cid)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{cid}", status_code=204)
async def remove_container(cid: str, force: bool = False):
    """
    Elimina un contenedor.
    Usa ?force=true para forzar el borrado aunque esté corriendo.
    """
    try:
        await _docker.remove_container(cid, force=force)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ------------------------------------------------------------------
# Arranque de repos como contenedores
# ------------------------------------------------------------------

class RunRequest(BaseModel):
    """Cuerpo de la petición para arrancar un repo como contenedor."""
    command: str
    ports: list[int] = []
    repo_path: str = ""


@router.post("/repos/{source}/{repo_id:path}/run")
async def run_repo_container(source: str, repo_id: str, req: RunRequest):
    """
    Crea y arranca un contenedor efímero para el repo indicado.
    Si no se proporciona repo_path, lo calcula a partir de clone_base_path.
    """
    repo_path = req.repo_path or os.path.join(
        settings.clone_base_path, repo_id.split("/")[-1]
    )
    try:
        container = await _docker.run_repo(
            repo_id=f"{source}:{repo_id}",
            command=req.command,
            repo_path=repo_path,
            ports=req.ports,
        )
        return container
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
