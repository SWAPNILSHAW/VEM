# Vector Entity Modelling (VEM)

VEM is an AI visibility copilot for understanding how brands appear inside model-generated answers.

Instead of treating the product like a generic analytics dashboard, the current app is built around a chat-first workflow:

- ask a brand visibility question
- run multi-provider analysis
- read a plain-English answer first
- inspect supporting metrics, evidence, citations, GEO signals, and recommendations

The experience is designed to be understandable for non-technical users while still exposing the underlying evidence and model comparisons.

## What The Product Does

VEM helps teams answer questions like:

- Is my brand visible in AI answers?
- Which provider mentions it most?
- Which provider ignores it?
- Is the tone positive, neutral, or risky?
- Is the official site cited?
- What should we improve next?

The platform currently combines:

- multi-provider scans across ChatGPT, Claude, and Gemini
- brand/entity detection and visibility scoring
- provider-by-provider comparison
- evidence search and snippet review
- citation and source-quality analysis
- GEO and market-level visibility views
- recommendation and opportunity surfacing

## Shipped UI Shape

The current frontend is centered around four primary product areas:

- `Overview`
- `Copilot`
- `Brand Detail`
- `Evidence`

Secondary analytics views remain available for deeper inspection:

- `GEO Insights`
- `Citation Sources`
- `Competition`
- `Reports`
- `Alerts`
- `Admin`

The main workflow lives in the Copilot screen:

1. Choose a brand
2. Ask a plain-language question
3. Run a scan across providers
4. Read the executive summary
5. Review supporting metrics, recommendations, provider comparisons, and evidence

## Current Frontend Architecture

The shipped frontend keeps the existing React + TypeScript + Vite stack, but now uses a more scalable shell and shared UI layer.

Key pieces:

- [frontend/src/App.tsx](frontend/src/App.tsx)
  Route shell, lazy-loaded pages, compact primary navigation, command palette entry points
- [frontend/src/pages/QueryWorkspacePage.tsx](frontend/src/pages/QueryWorkspacePage.tsx)
  Chat-first copilot experience and scan workflow
- [frontend/src/pages/DashboardPage.tsx](frontend/src/pages/DashboardPage.tsx)
  Executive overview and summary analytics
- [frontend/src/pages/BrandDashboardPage.tsx](frontend/src/pages/BrandDashboardPage.tsx)
  Single-brand health and explainability
- [frontend/src/pages/EvidenceExplorerPage.tsx](frontend/src/pages/EvidenceExplorerPage.tsx)
  Searchable answer evidence
- [frontend/src/components/ui/](frontend/src/components/ui)
  Shared UI primitives used across the redesigned shell
- [frontend/src/lib/api.ts](frontend/src/lib/api.ts)
  Typed API contracts and data access
- [frontend/src/lib/echarts.ts](frontend/src/lib/echarts.ts)
  Modular ECharts registration and wrapper
- [frontend/src/store/uiStore.ts](frontend/src/store/uiStore.ts)
  Global UI state for theme and command palette
- [frontend/src/styles.css](frontend/src/styles.css)
  Shared design tokens, shell layout, responsive rules, and feature styling

## Backend Overview

The backend remains FastAPI-first and keeps the existing API contracts intact.

Key backend pieces:

- [backend/app/main.py](backend/app/main.py)
  FastAPI app setup, lifespan, CORS, runtime wiring
- [backend/app/api/routes.py](backend/app/api/routes.py)
  Public API surface for scans, dashboard summary, evidence, GEO, citations, competitors, and reports
- [backend/app/core/runtime.py](backend/app/core/runtime.py)
  Shared runtime assembly and dependency builders
- [backend/app/vem/query_engine/](backend/app/vem/query_engine)
  Run orchestration across providers
- [backend/app/vem/entity_detection/](backend/app/vem/entity_detection)
  Brand catalog and mention detection
- [backend/app/vem/visibility/](backend/app/vem/visibility)
  Visibility scoring, summary metrics, recommendations
- [backend/app/vem/context/](backend/app/vem/context)
  Embeddings, vector store support, raw archives
- [backend/app/workers/](backend/app/workers)
  Celery worker and task entry points

## Key API Endpoints

Core scan and analytics endpoints:

- `POST /analyze`
- `POST /v1/analyze`
- `GET /v1/brands`
- `GET /v1/dashboard/summary`
- `GET /v1/brands/{brand_id}/metrics`
- `GET /v1/brands/{brand_id}/evidence`
- `GET /v1/evidence/search`
- `GET /v1/geo/metrics`
- `GET /v1/citations/analytics`
- `GET /v1/competitors/analysis`

Operational endpoints:

- `POST /v1/runs`
- `GET /v1/runs/{run_id}`
- `GET /v1/prompt-sets`
- `POST /v1/prompt-sets/{prompt_set_id}/execute`
- `GET /v1/reports/export`
- `GET /health`

## Repo Layout

```text
backend/   FastAPI app, runtime wiring, storage, VEM services, workers
frontend/  React app shell, copilot pages, analytics pages, shared UI
docs/      Product notes, architecture notes, release notes
infra/     Deployment manifests
```

## Local Development

### 1. Environment

Copy `.env.example` to `.env`.

For local-only work, the frontend can run against demo data or the local backend.

### 2. Local infrastructure

```bash
docker compose up postgres redis -d
```

### 3. Start the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e .[dev]
uvicorn app.main:app --reload
```

Backend will be available at:

- `http://localhost:8000`
- `http://localhost:8000/docs`

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend will be available at:

- `http://localhost:5173`

## Demo Mode And Local Defaults

- Mock provider responses are supported for local development.
- SQLite is available for local use through `vem.db`.
- Redis, Postgres, and Celery remain available for more realistic environments.
- Raw provider payloads can be archived for evidence and debugging workflows.

## Recent Release

The latest shipped redesign is summarized in:

- [docs/releases/2026-03-31-copilot-redesign.md](docs/releases/2026-03-31-copilot-redesign.md)

Supporting docs:

- [docs/architecture.md](docs/architecture.md)
- [docs/problem-statement.md](docs/problem-statement.md)

## License

This project is released as `All Rights Reserved`.
You may view the source in this repository, but no permission is granted to use,
copy, modify, distribute, or create derivative works without prior written
permission from the copyright holder. See `LICENSE`.
