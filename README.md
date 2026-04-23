# DevDeck

Panel unificado para desarrolladores que agrega GitHub y Gitea en una sola interfaz con estética Matrix.

![DevDeck screenshot](docs/screenshot.png)

## Características

- **Repos unificados** — lista y filtra repos de GitHub y Gitea en una vista única
- **Detalle de repo** — commits, PRs, issues, árbol de ficheros con visor Monaco, lenguajes, topics
- **Acciones** — clona repos, ábrelos en VS Code, detecta stack tecnológico automáticamente
- **Docker** — gestión de contenedores por repo (start/stop/logs via WebSocket)
- **KPIs** — total repos, commits 30 días, PRs abiertas, issues, streak de actividad
- **Búsqueda rápida** — paleta de comandos con fuzzy search (⌘K)
- **Mock data** — funciona sin tokens configurados usando datos realistas
- **Estética Matrix** — fondo #0a0a0a, verde #00ff41, JetBrains Mono, glassmorphism sutil

## Stack

| Capa | Tecnología |
|------|-----------|
| Backend | FastAPI · Python 3.11 · aiosqlite · httpx · pydantic-settings |
| Frontend | Next.js 14 (App Router) · TypeScript · Tailwind CSS · Radix UI · SWR |
| Infra | Docker Compose · SQLite TTL cache · WebSockets |

## Arranque rápido

```bash
# 1. Clona y entra al directorio
git clone https://github.com/TU_USUARIO/devdeck && cd devdeck

# 2. Copia y edita las variables de entorno
cp .env.example .env
# Edita .env con tus tokens (opcional — sin tokens usa mock data)

# 3. Levanta con Docker Compose
docker compose up --build
```

La app estará disponible en **http://localhost:3000**. El backend corre en el puerto **8000**.

## Variables de entorno

Copia `.env.example` a `.env` y rellena lo que necesites:

```env
# GitHub — deja vacío para usar mock data
GITHUB_TOKEN=

# Gitea — deja vacío para deshabilitar
GITEA_URL=
GITEA_TOKEN=

# Directorio base donde se clonan los repos
CLONE_BASE_PATH=/tmp/devdeck-repos

# TTL del caché SQLite en segundos
CACHE_TTL=300
```

## Arquitectura

```
devdeck/
├── backend/
│   └── app/
│       ├── adapters/       # GitHub + Gitea (patrón adaptador)
│       ├── cache/          # CacheManager SQLite con TTL
│       ├── routers/        # repos, commits, containers, kpis
│       ├── services/       # DockerService, StackDetector, RateLimiter
│       └── ws/             # WebSockets: logs, terminal, clone
├── frontend/
│   └── src/
│       ├── app/            # Next.js App Router (/, /repos/[source]/[id], /settings)
│       ├── components/     # UI: repos, actions, layout, fx, terminal
│       ├── hooks/          # useRepos, useContainer, useWebSocket
│       ├── lib/            # api client, fuzzy search, WebSocket utils
│       └── types/          # Contratos TypeScript compartidos
└── docker-compose.yml
```

## API

El backend expone una API REST en `/api`:

| Método | Endpoint | Descripción |
|--------|---------|-------------|
| GET | `/api/repos` | Lista repos con filtros |
| GET | `/api/repos/{source}/{owner}/{name}` | Detalle de repo |
| GET | `/api/repos/{source}/{owner}/{name}/commits` | Commits |
| GET | `/api/repos/{source}/{owner}/{name}/prs` | Pull requests |
| GET | `/api/repos/{source}/{owner}/{name}/issues` | Issues |
| GET | `/api/repos/{source}/{owner}/{name}/branches` | Ramas |
| GET | `/api/repos/{source}/{owner}/{name}/files` | Árbol de ficheros |
| GET | `/api/repos/{source}/{owner}/{name}/releases` | Releases |
| GET | `/api/repos/{source}/{owner}/{name}/ci-status` | Estado CI |
| POST | `/api/repos/{source}/{owner}/{name}/clone` | Clona repo localmente |
| POST | `/api/repos/{source}/{owner}/{name}/detect-stack` | Detecta stack |
| GET | `/api/containers` | Lista contenedores Docker |
| GET | `/api/kpis` | KPIs del dashboard |
| WS | `/ws/logs/{container_id}` | Logs en tiempo real |
| WS | `/ws/terminal/{container_id}` | Terminal embebida |
| WS | `/ws/clone/{source}/{owner}/{name}` | Progreso de clone |

Documentación interactiva: **http://localhost:8000/docs**

## Desarrollo sin Docker

```bash
# Backend
cd backend
pip install -e .
uvicorn app.main:app --reload --port 8000

# Frontend (en otra terminal)
cd frontend
npm install
npm run dev
```
