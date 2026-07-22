from __future__ import annotations

from dataclasses import dataclass

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.db.session import get_db_session
from app.vem.context import EmbeddingService, RawArchiveService, VectorStore, build_vector_store
from app.vem.entity_detection import BrandCatalog, EntityDetectionService
from app.vem.query_engine import RunOrchestrator
from app.vem.sentiment import SentimentService
from app.vem.storage import CacheBackend, Repository, build_cache_backend
from app.vem.visibility import MetricsService, RecommendationEngine


@dataclass(slots=True)
class SharedRuntime:
    settings: Settings
    cache: CacheBackend
    embeddings: EmbeddingService
    vector_store: VectorStore
    raw_archive: RawArchiveService
    recommendation_engine: RecommendationEngine


def build_shared_runtime(settings: Settings) -> SharedRuntime:
    return SharedRuntime(
        settings=settings,
        cache=build_cache_backend(settings),
        embeddings=EmbeddingService(settings),
        vector_store=build_vector_store(settings),
        raw_archive=RawArchiveService(settings),
        recommendation_engine=RecommendationEngine(),
    )


def get_shared_runtime(request: Request) -> SharedRuntime:
    return request.app.state.runtime


async def build_repository(session: AsyncSession = Depends(get_db_session)) -> Repository:
    return Repository(session)


async def build_catalog(repository: Repository = Depends(build_repository)) -> BrandCatalog:
    return BrandCatalog(await repository.list_brands())


async def build_orchestrator(
    runtime: SharedRuntime = Depends(get_shared_runtime),
    repository: Repository = Depends(build_repository),
    catalog: BrandCatalog = Depends(build_catalog),
) -> RunOrchestrator:
    return RunOrchestrator(
        settings=runtime.settings,
        repository=repository,
        catalog=catalog,
        cache=runtime.cache,
        entity_detection=EntityDetectionService(runtime.settings, catalog),
        sentiment=SentimentService(runtime.settings),
        embeddings=runtime.embeddings,
        vector_store=runtime.vector_store,
        raw_archive=runtime.raw_archive,
        recommendation_engine=runtime.recommendation_engine,
    )


async def build_metrics_service(
    runtime: SharedRuntime = Depends(get_shared_runtime),
    repository: Repository = Depends(build_repository),
) -> MetricsService:
    return MetricsService(repository=repository, recommendation_engine=runtime.recommendation_engine)
