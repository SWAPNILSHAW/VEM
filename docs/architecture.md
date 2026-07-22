# VEM Architecture

## Product Shape

The current VEM product is organized as a chat-first AI visibility workspace with a compact analytics layer around it.

Primary product areas:

- `Overview`
- `Copilot`
- `Brand Detail`
- `Evidence`

Secondary views:

- `GEO Insights`
- `Citation Sources`
- `Competition`
- `Reports`
- `Alerts`
- `Admin`

The shell intentionally gives the primary workflow more weight than the secondary analytics pages.

## End-To-End Flow

```text
User question
  -> Copilot composer
  -> POST /analyze
  -> provider orchestration
  -> mention + sentiment analysis
  -> stored run + evidence
  -> dashboard and supporting analytics endpoints
  -> plain-English summary + evidence-backed UI
```

## Frontend Architecture

### Application Shell

- [frontend/src/App.tsx](../frontend/src/App.tsx)

Responsibilities:

- route-level lazy loading
- compact primary navigation
- command palette for extended views
- theme toggle and global UI controls
- top-level page titles and product framing

### Primary Pages

- [frontend/src/pages/QueryWorkspacePage.tsx](../frontend/src/pages/QueryWorkspacePage.tsx)
  Main chat-first workflow for brand analysis
- [frontend/src/pages/DashboardPage.tsx](../frontend/src/pages/DashboardPage.tsx)
  Executive overview and key opportunities
- [frontend/src/pages/BrandDashboardPage.tsx](../frontend/src/pages/BrandDashboardPage.tsx)
  Single-brand health, provider radar, evidence preview
- [frontend/src/pages/EvidenceExplorerPage.tsx](../frontend/src/pages/EvidenceExplorerPage.tsx)
  Search and scan answer snippets with plain-language filters

### Secondary Analytics Pages

- [frontend/src/pages/GeoInsightsPage.tsx](../frontend/src/pages/GeoInsightsPage.tsx)
- [frontend/src/pages/CitationsPage.tsx](../frontend/src/pages/CitationsPage.tsx)
- [frontend/src/pages/CompetitorsPage.tsx](../frontend/src/pages/CompetitorsPage.tsx)

These pages now follow the same product language as the copilot:

- plain-English answer first
- metrics second
- evidence or tables after the summary

### Shared UI Layer

- [frontend/src/components/ui/](../frontend/src/components/ui)
- [frontend/src/components/CommandPalette.tsx](../frontend/src/components/CommandPalette.tsx)
- [frontend/src/components/PageSkeleton.tsx](../frontend/src/components/PageSkeleton.tsx)
- [frontend/src/components/ProviderComparisonTable.tsx](../frontend/src/components/ProviderComparisonTable.tsx)
- [frontend/src/components/EvidenceTimeline.tsx](../frontend/src/components/EvidenceTimeline.tsx)
- [frontend/src/components/VisibilityGauge.tsx](../frontend/src/components/VisibilityGauge.tsx)

### Frontend State And Data Access

- [frontend/src/lib/api.ts](../frontend/src/lib/api.ts)
  Typed API clients and response models
- [frontend/src/store/uiStore.ts](../frontend/src/store/uiStore.ts)
  Theme and command palette state
- [frontend/src/lib/echarts.ts](../frontend/src/lib/echarts.ts)
  Modular ECharts registration and wrapper

### Styling Strategy

- [frontend/src/styles.css](../frontend/src/styles.css)

The stylesheet remains centralized, but it is now organized more around:

- design tokens
- shell layout
- page-level sections
- shared component patterns
- mobile-first responsive adjustments

The current responsive rules explicitly support compact shell behavior and stacked table/card layouts at narrow widths.

## Backend Architecture

### FastAPI Runtime

- [backend/app/main.py](../backend/app/main.py)
- [backend/app/api/routes.py](../backend/app/api/routes.py)
- [backend/app/core/runtime.py](../backend/app/core/runtime.py)

Responsibilities:

- lifespan setup
- CORS configuration for local frontend access
- dependency construction
- API routing
- app-level runtime reuse

### Core VEM Services

#### Query And Run Orchestration

- [backend/app/vem/query_engine/orchestrator.py](../backend/app/vem/query_engine/orchestrator.py)

#### Entity Detection

- [backend/app/vem/entity_detection/catalog.py](../backend/app/vem/entity_detection/catalog.py)
- [backend/app/vem/entity_detection/service.py](../backend/app/vem/entity_detection/service.py)

#### Visibility And Recommendation Logic

- [backend/app/vem/visibility/analysis.py](../backend/app/vem/visibility/analysis.py)
- [backend/app/vem/visibility/metrics.py](../backend/app/vem/visibility/metrics.py)
- [backend/app/vem/visibility/recommendations.py](../backend/app/vem/visibility/recommendations.py)

#### Sentiment

- [backend/app/vem/sentiment/service.py](../backend/app/vem/sentiment/service.py)

#### Context And Evidence

- [backend/app/vem/context/embeddings.py](../backend/app/vem/context/embeddings.py)
- [backend/app/vem/context/vector_store.py](../backend/app/vem/context/vector_store.py)
- [backend/app/vem/context/raw_archive.py](../backend/app/vem/context/raw_archive.py)

#### Storage

- [backend/app/vem/storage/repository.py](../backend/app/vem/storage/repository.py)
- [backend/app/vem/storage/cache.py](../backend/app/vem/storage/cache.py)

### Worker Layer

- [backend/app/workers/celery_app.py](../backend/app/workers/celery_app.py)
- [backend/app/workers/tasks.py](../backend/app/workers/tasks.py)

Interactive requests stay on FastAPI. Batch runs, backfills, and scheduled work can move through Celery.

## Public API Surface

The UI redesign deliberately preserves the existing backend contract shape.

Core endpoints used by the shipped frontend:

- `POST /analyze`
- `GET /v1/brands`
- `GET /v1/dashboard/summary`
- `GET /v1/brands/{brand_id}/metrics`
- `GET /v1/evidence/search`
- `GET /v1/geo/metrics`
- `GET /v1/citations/analytics`
- `GET /v1/competitors/analysis`

Supporting endpoints:

- `POST /v1/runs`
- `GET /v1/runs/{run_id}`
- `GET /v1/prompt-sets`
- `POST /v1/prompt-sets/{prompt_set_id}/execute`
- `GET /v1/reports/export`

## Local Runtime Notes

- Frontend and backend are designed to work together on `localhost`.
- Mock or demo behavior remains available for local development.
- SQLite can be used locally through `vem.db`.
- Redis and Postgres remain available for more production-like environments.
- CORS handling already supports both `localhost` and `127.0.0.1`.

## Current Architectural Intent

The current architecture favors:

- one obvious primary workflow
- secondary analytics as supporting context
- typed frontend contracts
- backend compatibility over UI-only contract churn
- responsive behavior across phone, tablet, laptop, and desktop

For a shipped-change summary of the redesign, see:

- [docs/releases/2026-03-31-copilot-redesign.md](releases/2026-03-31-copilot-redesign.md)
