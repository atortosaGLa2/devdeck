"""
Detector de stack tecnológico para repositorios clonados.
Analiza el directorio del repo y propone un comando de arranque.
"""
import json
import re
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class StackProposal:
    detected: list[str]       # etiquetas detectadas: ['compose', 'dockerfile', 'npm', ...]
    command: str               # comando de arranque propuesto
    ports: list[int]           # puertos expuestos
    env_vars: list[str]        # variables de entorno probablemente necesarias


class StackDetector:
    """
    Detecta el stack tecnológico de un repo local.
    Orden de prioridad: compose > dockerfile > npm > pyproject > pip > fallback
    """

    LANGUAGE_COLORS = {
        "TypeScript": "#3178c6",
        "JavaScript": "#f1e05a",
        "Python": "#3572A5",
        "Go": "#00ADD8",
        "Rust": "#dea584",
        "Java": "#b07219",
        "Ruby": "#701516",
        "PHP": "#4F5D95",
        "C#": "#178600",
        "C++": "#f34b7d",
        "Shell": "#89e051",
    }

    def detect(self, repo_path: str) -> StackProposal:
        """
        Analiza el directorio del repo y devuelve una propuesta de stack.
        Aplica las reglas en orden de prioridad.
        """
        path = Path(repo_path)
        detected: list[str] = []

        # Prioridad 1: docker-compose.yml / docker-compose.yaml
        compose_file = None
        if (path / "docker-compose.yml").exists():
            compose_file = path / "docker-compose.yml"
        elif (path / "docker-compose.yaml").exists():
            compose_file = path / "docker-compose.yaml"

        if compose_file is not None:
            detected.append("compose")
            ports = self._extract_compose_ports(path)
            env_vars = self._extract_compose_env_vars(path)
            return StackProposal(
                detected=detected,
                command="docker compose up --build",
                ports=ports or [3000, 8000],
                env_vars=env_vars,
            )

        # Prioridad 2: Dockerfile
        if (path / "Dockerfile").exists():
            detected.append("dockerfile")
            port = self._extract_dockerfile_port(path)
            return StackProposal(
                detected=detected,
                command=f"docker build -t devdeck-run . && docker run -p {port}:{port} devdeck-run",
                ports=[port],
                env_vars=[],
            )

        # Prioridad 3: package.json
        if (path / "package.json").exists():
            detected.append("npm")
            pkg = self._read_json(path / "package.json")
            scripts = pkg.get("scripts", {})
            start_cmd = (
                scripts.get("start")
                or scripts.get("dev")
                or "npm start"
            )
            return StackProposal(
                detected=detected,
                command=f"npm install && {start_cmd}",
                ports=[3000],
                env_vars=["NODE_ENV", "PORT"],
            )

        # Prioridad 4: pyproject.toml
        if (path / "pyproject.toml").exists():
            detected.append("pyproject")
            return StackProposal(
                detected=detected,
                command="pip install -e . && python -m uvicorn app.main:app --reload",
                ports=[8000],
                env_vars=["DATABASE_URL", "SECRET_KEY"],
            )

        # Prioridad 5: requirements.txt
        if (path / "requirements.txt").exists():
            detected.append("pip")
            main_file = self._find_main_py(path)
            return StackProposal(
                detected=detected,
                command=f"pip install -r requirements.txt && python {main_file}",
                ports=[8000],
                env_vars=[],
            )

        # Fallback — stack desconocido
        return StackProposal(
            detected=["unknown"],
            command="# No se pudo detectar el stack automáticamente",
            ports=[],
            env_vars=[],
        )

    # ------------------------------------------------------------------
    # Métodos auxiliares
    # ------------------------------------------------------------------

    def _extract_compose_ports(self, path: Path) -> list[int]:
        """
        Extrae los puertos del docker-compose.yml/yaml parseando el texto con regex.
        Soporta formatos:
          - '3000:3000'
          - "8080:80"
          - 3000:3000   (sin comillas)
        """
        compose_file = None
        for name in ("docker-compose.yml", "docker-compose.yaml"):
            candidate = path / name
            if candidate.exists():
                compose_file = candidate
                break

        if compose_file is None:
            return []

        try:
            text = compose_file.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return []

        ports: list[int] = []
        # Busca patrones tipo "HOST_PORT:CONTAINER_PORT" dentro de secciones ports:
        # Puede venir como '3000:3000', "3000:3000" o 3000:3000
        pattern = re.compile(r"""['"]?(\d{2,5}):(\d{2,5})['"]?""")
        for match in pattern.finditer(text):
            host_port = int(match.group(1))
            # Filtra puertos bien conocidos que no son de aplicación (22, 443, etc.)
            if 1024 <= host_port <= 65535:
                if host_port not in ports:
                    ports.append(host_port)

        return ports

    def _extract_compose_env_vars(self, path: Path) -> list[str]:
        """
        Extrae las variables de entorno necesarias desde .env.example
        o, si no existe, desde el bloque environment: del docker-compose.
        """
        # Fuente 1: .env.example
        env_example = path / ".env.example"
        if env_example.exists():
            try:
                lines = env_example.read_text(encoding="utf-8", errors="replace").splitlines()
                return [
                    line.split("=")[0].strip()
                    for line in lines
                    if line.strip() and not line.strip().startswith("#")
                ]
            except OSError:
                pass

        # Fuente 2: variables del docker-compose (líneas con formato VAR= o VAR=value)
        compose_file = None
        for name in ("docker-compose.yml", "docker-compose.yaml"):
            candidate = path / name
            if candidate.exists():
                compose_file = candidate
                break

        if compose_file is None:
            return []

        try:
            text = compose_file.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return []

        env_vars: list[str] = []
        # Busca líneas tipo "  - VAR_NAME=value" o "  VAR_NAME: value" dentro de environment:
        env_pattern = re.compile(r"^\s+[-\s]?\s*([A-Z_][A-Z0-9_]+)(?:=|\:)", re.MULTILINE)
        for match in env_pattern.finditer(text):
            name = match.group(1)
            if name not in env_vars:
                env_vars.append(name)

        return env_vars

    def _extract_dockerfile_port(self, path: Path) -> int:
        """
        Extrae el primer puerto declarado con EXPOSE en el Dockerfile.
        Devuelve 8000 si no se encuentra ninguno.
        """
        dockerfile = path / "Dockerfile"
        if not dockerfile.exists():
            return 8000

        try:
            text = dockerfile.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return 8000

        # Busca líneas EXPOSE 3000 o EXPOSE 3000/tcp
        pattern = re.compile(r"^\s*EXPOSE\s+(\d+)", re.MULTILINE | re.IGNORECASE)
        match = pattern.search(text)
        if match:
            return int(match.group(1))

        return 8000

    def _find_main_py(self, path: Path) -> str:
        """
        Busca el archivo Python principal entre los candidatos habituales.
        Devuelve 'main.py' como fallback si no encuentra ninguno.
        """
        candidates = ["main.py", "app.py", "run.py", "server.py", "manage.py"]
        for candidate in candidates:
            if (path / candidate).exists():
                return candidate
        return "main.py"

    def _read_json(self, file_path: Path) -> dict:
        """Lee y parsea un archivo JSON; devuelve dict vacío en caso de error."""
        try:
            return json.loads(file_path.read_text(encoding="utf-8", errors="replace"))
        except Exception:
            return {}
