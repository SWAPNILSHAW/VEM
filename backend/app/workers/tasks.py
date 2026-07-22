from __future__ import annotations

import asyncio

from app.core.config import get_settings
from app.core.runtime import build_shared_runtime
from app.db.session import SessionLocal
from app.models.schemas import BrandProfile, RunPromptRequest
from app.vem.entity_detection import BrandCatalog, EntityDetectionService
from app.vem.query_engine import RunOrchestrator
from app.vem.sentiment import SentimentService
from app.vem.storage import Repository
from app.workers.celery_app import celery_app


@celery_app.task(name="vem.execute_prompt_set")
def execute_prompt_set_task(prompt_set_id: str, limit: int | None = None) -> list[str]:
    async def _run() -> list[str]:
        settings = get_settings()
        effective_limit = limit if limit is not None else settings.prompt_set_default_limit
        runtime = build_shared_runtime(settings)
        async with SessionLocal() as session:
            repository = Repository(session)
            await repository.seed_defaults([BrandProfile.model_validate(item) for item in settings.default_brands])
            catalog = BrandCatalog(await repository.list_brands())
            orchestrator = RunOrchestrator(
                settings=settings,
                repository=repository,
                catalog=catalog,
                cache=runtime.cache,
                entity_detection=EntityDetectionService(settings, catalog),
                sentiment=SentimentService(settings),
                embeddings=runtime.embeddings,
                vector_store=runtime.vector_store,
                raw_archive=runtime.raw_archive,
                recommendation_engine=runtime.recommendation_engine,
            )
            prompt_set = await repository.get_prompt_set(prompt_set_id)
            if prompt_set is None:
                return []
            run_ids: list[str] = []
            for prompt in prompt_set.prompts[:effective_limit]:
                run = await orchestrator.create_run(RunPromptRequest(prompt=prompt, prompt_set_id=prompt_set.id))
                run_ids.append(run.run_id)
            return run_ids

    return asyncio.run(_run())
