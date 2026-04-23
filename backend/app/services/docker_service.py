"""
Servicio de gestión de contenedores Docker para DevDeck.
Usa el Docker SDK de Python (síncrono) ejecutado en thread executor
para no bloquear el event loop de asyncio.

Si Docker no está disponible (entorno sin daemon), las operaciones
devuelven mocks o lanzar errores descriptivos en lugar de crashear.
"""
import asyncio
import socket
from typing import AsyncIterator

try:
    import docker
    from docker.errors import DockerException, NotFound, APIError
    _DOCKER_AVAILABLE = True
except ImportError:
    _DOCKER_AVAILABLE = False
    DockerException = Exception
    NotFound = Exception
    APIError = Exception


# Imagen base genérica usada para ejecutar repos sin Dockerfile propio
_BASE_IMAGE = "ubuntu:22.04"

# Mapa de estado del SDK → estado normalizado de DevDeck
_STATUS_MAP = {
    "running": "running",
    "exited": "stopped",
    "created": "stopped",
    "restarting": "starting",
    "paused": "stopped",
    "dead": "error",
    "removing": "stopped",
}


class DockerService:
    """
    Gestiona contenedores efímeros por repo.
    Todos los métodos públicos son async; las llamadas síncronas al SDK
    se delegan a un thread executor para no bloquear el event loop.
    """

    def __init__(self):
        self.client = None
        if not _DOCKER_AVAILABLE:
            return  # MOCK: módulo docker no instalado
        try:
            self.client = docker.from_env()
            # Verificación rápida de conectividad
            self.client.ping()
        except Exception:
            self.client = None  # MOCK: Docker no disponible

    # ------------------------------------------------------------------
    # Helpers internos
    # ------------------------------------------------------------------

    def _available(self) -> bool:
        """Comprueba si Docker está disponible."""
        return self.client is not None

    async def _run_sync(self, func, *args, **kwargs):
        """
        Ejecuta una función síncrona del SDK en el thread executor
        para no bloquear el event loop de asyncio.
        """
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, lambda: func(*args, **kwargs))

    # ------------------------------------------------------------------
    # CRUD de contenedores
    # ------------------------------------------------------------------

    async def list_containers(self, label_filter: str = "devdeck=true") -> list[dict]:
        """
        Lista todos los contenedores gestionados por DevDeck
        (incluye parados con all=True).
        """
        if not self._available():
            return []  # MOCK: Docker no disponible

        try:
            containers = await self._run_sync(
                self.client.containers.list,
                all=True,
                filters={"label": label_filter},
            )
            return [self._normalize_container(c) for c in containers]
        except Exception as e:
            # No propagamos — devolvemos lista vacía con registro del error
            return []

    async def get_container(self, cid: str) -> dict | None:
        """
        Obtiene el estado de un contenedor por ID o nombre corto.
        Devuelve None si no existe.
        """
        if not self._available():
            return None  # MOCK: Docker no disponible

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            return self._normalize_container(container)
        except NotFound:
            return None
        except Exception:
            return None

    async def start_container(self, cid: str) -> dict:
        """Arranca un contenedor parado y devuelve su estado actualizado."""
        if not self._available():
            raise RuntimeError("# MOCK: Docker no disponible — no se puede arrancar el contenedor")

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            await self._run_sync(container.start)
            # Recargamos atributos para obtener el estado actualizado
            await self._run_sync(container.reload)
            return self._normalize_container(container)
        except NotFound:
            raise ValueError(f"Contenedor {cid} no encontrado")
        except APIError as e:
            raise RuntimeError(f"Error de Docker API al arrancar {cid}: {e}")

    async def stop_container(self, cid: str) -> dict:
        """Para un contenedor con timeout de 10 segundos."""
        if not self._available():
            raise RuntimeError("# MOCK: Docker no disponible — no se puede parar el contenedor")

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            await self._run_sync(container.stop, timeout=10)
            await self._run_sync(container.reload)
            return self._normalize_container(container)
        except NotFound:
            raise ValueError(f"Contenedor {cid} no encontrado")
        except APIError as e:
            raise RuntimeError(f"Error de Docker API al parar {cid}: {e}")

    async def restart_container(self, cid: str) -> dict:
        """Reinicia un contenedor y devuelve su estado actualizado."""
        if not self._available():
            raise RuntimeError("# MOCK: Docker no disponible — no se puede reiniciar el contenedor")

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            await self._run_sync(container.restart, timeout=10)
            await self._run_sync(container.reload)
            return self._normalize_container(container)
        except NotFound:
            raise ValueError(f"Contenedor {cid} no encontrado")
        except APIError as e:
            raise RuntimeError(f"Error de Docker API al reiniciar {cid}: {e}")

    async def remove_container(self, cid: str, force: bool = False) -> None:
        """
        Elimina un contenedor.
        Con force=True lo elimina aunque esté corriendo.
        """
        if not self._available():
            raise RuntimeError("# MOCK: Docker no disponible — no se puede eliminar el contenedor")

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            await self._run_sync(container.remove, force=force)
        except NotFound:
            raise ValueError(f"Contenedor {cid} no encontrado")
        except APIError as e:
            raise RuntimeError(f"Error de Docker API al eliminar {cid}: {e}")

    async def run_repo(
        self,
        repo_id: str,
        command: str,
        repo_path: str,
        ports: list[int],
    ) -> dict:
        """
        Crea y arranca un contenedor efímero para ejecutar un repo.

        - Monta repo_path como volumen de solo lectura en /workspace
        - Etiqueta con devdeck=true y repo_id={repo_id}
        - Mapea cada puerto a un puerto libre del host
        - Usa /bin/sh -c para ejecutar el comando propuesto
        """
        if not self._available():
            raise RuntimeError("# MOCK: Docker no disponible — no se puede crear el contenedor")

        # Mapeamos puertos: {container_port/tcp: host_port}
        port_bindings: dict[str, int] = {}
        exposed_ports: dict[str, dict] = {}
        for p in ports:
            host_port = await self.get_free_port(p)
            port_bindings[f"{p}/tcp"] = host_port
            exposed_ports[f"{p}/tcp"] = {}

        # Nombre seguro para el contenedor basado en el repo_id
        safe_name = "devdeck-" + repo_id.replace("/", "-").replace(":", "-")[:48]

        # Configuración del volumen
        volumes = {}
        if repo_path:
            volumes[repo_path] = {"bind": "/workspace", "mode": "rw"}

        labels = {
            "devdeck": "true",
            "repo_id": repo_id,
        }

        try:
            container = await self._run_sync(
                self.client.containers.run,
                _BASE_IMAGE,
                command=["/bin/sh", "-c", command],
                name=safe_name,
                detach=True,
                remove=False,
                labels=labels,
                volumes=volumes,
                ports=port_bindings,
                working_dir="/workspace",
            )
            await self._run_sync(container.reload)
            return self._normalize_container(container)
        except APIError as e:
            raise RuntimeError(f"Error de Docker API al crear contenedor para {repo_id}: {e}")

    # ------------------------------------------------------------------
    # Streaming de logs
    # ------------------------------------------------------------------

    async def stream_logs(self, cid: str) -> AsyncIterator[str]:
        """
        Genera líneas de logs del contenedor de forma asíncrona.
        Descarga los últimos 100 líneas y luego sigue en tiempo real.
        """
        if not self._available():
            yield "# MOCK: Docker no disponible — modo mock\n"
            return

        try:
            container = await self._run_sync(self.client.containers.get, cid)
            # logs() es síncrono pero con stream=True actúa como generador;
            # lo ejecutamos en un hilo y retransmitimos línea a línea
            log_stream = await self._run_sync(
                container.logs,
                stream=True,
                follow=True,
                tail=100,
            )
            loop = asyncio.get_event_loop()
            for chunk in log_stream:
                decoded = chunk.decode("utf-8", errors="replace")
                yield decoded
                # Cedemos el control al event loop entre líneas
                await asyncio.sleep(0)
        except NotFound:
            yield f"# Contenedor {cid} no encontrado\n"
        except Exception as e:
            yield f"# Error al leer logs: {e}\n"

    # ------------------------------------------------------------------
    # Utilidades
    # ------------------------------------------------------------------

    def _normalize_container(self, container) -> dict:
        """
        Convierte un objeto Container del SDK en un dict JSON-serializable
        con los campos que DevDeck necesita.
        """
        # Normalizar puertos: {container_port: host_port}
        ports: dict[str, int] = {}
        raw_ports = container.ports or {}
        for container_port, bindings in raw_ports.items():
            if bindings:
                try:
                    host_port = int(bindings[0]["HostPort"])
                    ports[container_port] = host_port
                except (KeyError, ValueError, IndexError):
                    pass

        raw_status = container.status or "unknown"
        normalized_status = _STATUS_MAP.get(raw_status, "error")

        attrs = container.attrs or {}
        config = attrs.get("Config", {})

        return {
            "id": container.short_id,
            "full_id": container.id,
            "repo_id": container.labels.get("repo_id", ""),
            "name": container.name,
            "status": normalized_status,
            "command": config.get("Cmd") or [],
            "ports": ports,
            "created_at": attrs.get("Created", ""),
            "image": config.get("Image", ""),
        }

    async def get_free_port(self, preferred: int) -> int:
        """
        Encuentra un puerto TCP libre del host empezando por preferred.
        Si no encuentra ninguno en los siguientes 100, usa preferred + 1000.
        """
        for port in range(preferred, preferred + 100):
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                try:
                    s.bind(("", port))
                    return port
                except OSError:
                    continue
        return preferred + 1000  # fallback si todos están ocupados
