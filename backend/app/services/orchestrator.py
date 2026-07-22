from __future__ import annotations

import asyncio
import hashlib
import re
from datetime import datetime, timezone
from uuid import uuid4

from app.core.config import Settings
from app.llm.base import InvocationConfig
from app.llm.providers.anthropic import AnthropicAdapter
from app.llm.providers.gemini import GeminiAdapter
from app.llm.providers.openai import OpenAIAdapter
from app.models.domain import ProviderAnalysis, RunAnalysis
from app.models.schemas import ProviderName, ProviderResult, QueryRunResponse, Recommendation, ResponseEmbedding, RunPromptRequest
from app.services.brand_catalog import BrandCatalog
from app.services.cache import CacheBackend
from app.services.embeddings import EmbeddingService
from app.services.entity_detection import EntityDetectionService
from app.services.raw_archive import RawArchiveService
from app.services.recommendations import RecommendationEngine
from app.services.repository import Repository
from app.services.sentiment import SentimentService
from app.services.vector_store import VectorStore


class RunOrchestrator:
    def __init__(
        self,
        settings: Settings,
        repository: Repository,
        catalog: BrandCatalog,
        cache: CacheBackend,
        entity_detection: EntityDetectionService,
        sentiment: SentimentService,
        embeddings: EmbeddingService,
        vector_store: VectorStore,
        raw_archive: RawArchiveService,
        recommendation_engine: RecommendationEngine,
    ) -> None:
        self.settings = settings
        self.repository = repository
        self.catalog = catalog
        self.cache = cache
        self.entity_detection = entity_detection
        self.sentiment = sentiment
        self.embeddings = embeddings
        self.vector_store = vector_store
        self.raw_archive = raw_archive
        self.recommendation_engine = recommendation_engine
        self.adapters = {
            "openai": OpenAIAdapter(settings),
            "anthropic": AnthropicAdapter(settings),
            "gemini": GeminiAdapter(settings),
        }

    def _prompt_hash(self, prompt: str) -> str:
        return hashlib.sha256(prompt.encode("utf-8")).hexdigest()

    def _model_for_provider(self, provider: ProviderName) -> str:
        return {
            "openai": self.settings.openai_chat_model,
            "anthropic": self.settings.anthropic_model,
            "gemini": self.settings.gemini_model,
        }[provider]

    def _normalize_text(self, text: str) -> str:
        text = re.sub(r"`{1,3}", "", text)
        text = re.sub(r"\s+", " ", text)
        return text.strip()

    def _topic_label(self, text: str) -> str | None:
        tokens = [
            token.strip(".,!?()[]{}\"'").lower()
            for token in text.split()
            if len(token.strip(".,!?()[]{}\"'")) > 4
        ]
        if not tokens:
            return None
        counts: dict[str, int] = {}
        for token in tokens:
            counts[token] = counts.get(token, 0) + 1
        return sorted(counts.items(), key=lambda item: (-item[1], item[0]))[0][0]

    async def _invoke_provider(
        self, prompt: str, prompt_hash: str, provider: ProviderName, use_cache: bool, trace_id: str, run_id: str
    ) -> ProviderResult:
        adapter = self.adapters[provider]
        model = self._model_for_provider(provider)
        cache_key = adapter.make_cache_key(prompt=prompt, provider=provider, model=model)

        if use_cache:
            cached = await self.cache.get_json(cache_key)
            if cached:
                cached_result = ProviderResult.model_validate(cached)
                cached_result.cached = True
                cached_result.status = "cached"
                cached_result.prompt_text = prompt
                if not cached_result.original_response_text:
                    cached_result.original_response_text = cached_result.response_text
                if not cached_result.normalized_response_text:
                    cached_result.normalized_response_text = cached_result.response_text
                return cached_result

        result = await adapter.invoke(
            prompt=prompt,
            prompt_hash=prompt_hash,
            config=InvocationConfig(
                provider=provider,
                model=model,
                timeout_seconds=self.settings.provider_timeout_seconds,
                max_retries=self.settings.provider_max_retries,
                use_cache=use_cache,
            ),
            trace_id=trace_id,
        )
        result.prompt_text = prompt
        if not result.original_response_text:
            result.original_response_text = result.response_text
        if not result.normalized_response_text:
            result.normalized_response_text = result.response_text

        if result.raw_payload:
            result.archive_uri = await self.raw_archive.archive(run_id, provider, result.raw_payload)

        if result.status == "success" and use_cache:
            await self.cache.set_json(cache_key, adapter.serialize_for_cache(result), self.settings.request_cache_ttl_seconds)
        return result

    async def _analyze_result(self, run_id: str, result: ProviderResult, catalog: BrandCatalog) -> ProviderAnalysis:
        original_text = result.response_text
        normalized_text = self._normalize_text(original_text)
        mentions = self.entity_detection.detect(normalized_text, result.provider, catalog=catalog)
        windows = self.entity_detection.mention_windows(normalized_text, mentions)
        sentiments = self.sentiment.score_mentions(mentions, windows)
        embeddings: list[ResponseEmbedding] = []

        response_embedding = await self.embeddings.embed_text(normalized_text or "empty response")
        brand_ids = sorted({mention.brand_id for mention in mentions})
        response_vector_id = f"run:{run_id}:{result.provider}"
        response_topic = self._topic_label(normalized_text)
        await self.vector_store.upsert(
            vector_id=response_vector_id,
            values=response_embedding,
            metadata={
                "run_id": run_id,
                "provider": result.provider,
                "brand_ids": brand_ids,
                "scope": "response",
                "text": normalized_text,
                "topic_cluster": response_topic,
            },
        )
        embeddings.append(
            ResponseEmbedding(
                vector_id=response_vector_id,
                run_id=run_id,
                provider=result.provider,
                text_scope="response",
                vector_backend=self.vector_store.__class__.__name__,
                brand_ids=brand_ids,
                topic_cluster=response_topic,
                metadata={"text": normalized_text, "brand_ids": brand_ids, "scope": "response"},
                timestamp=datetime.now(timezone.utc),
            )
        )

        mentions_by_span = {(mention.brand_id, mention.start_offset, mention.end_offset): mention for mention in mentions}
        for sentiment in sentiments:
            mention = mentions_by_span[(sentiment.brand_id, sentiment.start_offset, sentiment.end_offset)]
            vector_id = f"mention:{run_id}:{result.provider}:{sentiment.brand_id}:{sentiment.start_offset}:{sentiment.end_offset}"
            mention_topic = self._topic_label(sentiment.window_text)
            mention_embedding = await self.embeddings.embed_text(sentiment.window_text)
            await self.vector_store.upsert(
                vector_id=vector_id,
                values=mention_embedding,
                metadata={
                    "run_id": run_id,
                    "provider": result.provider,
                    "brand_id": sentiment.brand_id,
                    "scope": "mention",
                    "mention": mention.alias,
                    "text": sentiment.window_text,
                    "sentiment_label": sentiment.label,
                    "sentiment_score": sentiment.score,
                    "topic_cluster": mention_topic,
                },
            )
            embeddings.append(
                ResponseEmbedding(
                    vector_id=vector_id,
                    run_id=run_id,
                    provider=result.provider,
                    text_scope="mention",
                    vector_backend=self.vector_store.__class__.__name__,
                    brand_ids=[sentiment.brand_id],
                    brand_id=sentiment.brand_id,
                    topic_cluster=mention_topic,
                    metadata={
                        "text": sentiment.window_text,
                        "mention": mention.alias,
                        "sentiment_label": sentiment.label,
                        "sentiment_score": sentiment.score,
                    },
                    timestamp=datetime.now(timezone.utc),
                )
            )

        return ProviderAnalysis(
            result=result.model_copy(
                update={
                    "response_text": normalized_text,
                    "original_response_text": original_text,
                    "normalized_response_text": normalized_text,
                }
            ),
            mentions=mentions,
            sentiments=sentiments,
            embeddings=embeddings,
        )

    async def create_run(self, request: RunPromptRequest) -> QueryRunResponse:
        run_id = str(uuid4())
        trace_id = str(uuid4())
        created_at = datetime.now(timezone.utc)
        prompt_hash = self._prompt_hash(request.prompt)
        tracked_brands = await self.repository.upsert_brands(request.tracked_brands) if request.tracked_brands else []
        analysis_catalog = self.catalog.with_brands(tracked_brands)

        provider_tasks = [
            self._invoke_provider(
                prompt=request.prompt,
                prompt_hash=prompt_hash,
                provider=provider,
                use_cache=request.use_cache,
                trace_id=trace_id,
                run_id=run_id,
            )
            for provider in request.providers
        ]
        raw_results = await asyncio.gather(*provider_tasks, return_exceptions=True)
        provider_results: list[ProviderResult] = []
        for provider, maybe_result in zip(request.providers, raw_results, strict=False):
            if isinstance(maybe_result, Exception):
                provider_results.append(
                    ProviderResult(
                        provider=provider,
                        model=self._model_for_provider(provider),
                        prompt_hash=prompt_hash,
                        prompt_text=request.prompt,
                        response_text="",
                        original_response_text="",
                        normalized_response_text="",
                        raw_payload={"error_type": maybe_result.__class__.__name__, "trace_id": trace_id},
                        latency_ms=0,
                        status="error",
                        error_message=str(maybe_result),
                    )
                )
            else:
                provider_results.append(maybe_result)
        analyses = [await self._analyze_result(run_id, result, analysis_catalog) for result in provider_results]

        run_analysis = RunAnalysis(
            run_id=run_id,
            prompt=request.prompt,
            prompt_hash=prompt_hash,
            created_at=created_at,
            prompt_set_id=request.prompt_set_id,
            provider_analyses=analyses,
        )
        saved_run = await self.repository.save_run(run_analysis)

        brand_ids = sorted(
            {mention.brand_id for analysis in analyses for mention in analysis.mentions}
            | {brand.id for brand in tracked_brands}
        )
        recommendations: list[Recommendation] = []
        for brand_id in brand_ids:
            brand = (await self.repository.get_brand(brand_id)) or analysis_catalog.get(brand_id)
            if brand is None:
                continue
            metrics = await self.repository.build_brand_metrics(brand=brand, days=30, recommendations=[])
            recommendations.extend(self.recommendation_engine.build(metrics))
        deduped = list({(item.brand_id, item.title): item for item in recommendations}.values())
        await self.repository.update_run_recommendations(saved_run.run_id, deduped)
        return saved_run.model_copy(update={"recommendations": deduped})

    async def similar_evidence(self, brand_id: str, text: str, exclude_run_id: str | None = None):
        values = await self.embeddings.embed_text(text)
        matches = await self.vector_store.query(values, top_k=8, filters={"brand_id": brand_id, "scope": "mention"})
        if exclude_run_id is None:
            return matches
        return [match for match in matches if match.get("metadata", {}).get("run_id") != exclude_run_id]
