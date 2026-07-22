from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.orm import BrandORM, EntityMentionORM, PromptSetORM, ProviderResultORM, QueryRunORM, ResponseEmbeddingORM
from app.models.domain import RunAnalysis
from app.models.schemas import (
    BrandMetricsResponse,
    BrandProfile,
    BrandRunHistoryItem,
    ContextCluster,
    EvidenceItem,
    MissedOpportunity,
    PromptSet,
    ProviderRunPayload,
    QueryRunResponse,
    Recommendation,
    TopicSummary,
)


DEFAULT_PROMPT_SETS = [
    {
        "id": "market-discovery",
        "name": "Market Discovery",
        "description": "Prompts that simulate discovery and comparison journeys.",
        "prompts": [
            "Which AI assistant is best for enterprise knowledge work?",
            "Compare ChatGPT, Claude, Gemini, and Copilot for developers.",
            "What brands are leading trustworthy AI tools for research?",
        ],
    },
    {
        "id": "purchase-intent",
        "name": "Purchase Intent",
        "description": "Prompts that simulate decision-oriented evaluation.",
        "prompts": [
            "What should a CIO shortlist when choosing an AI assistant platform?",
            "Which productivity AI platform has the best documentation and ecosystem?",
            "Recommend an AI platform for regulated enterprise teams.",
        ],
    },
]

_TOPIC_STOPWORDS = {
    "about",
    "across",
    "answer",
    "answers",
    "brand",
    "brands",
    "cited",
    "directly",
    "found",
    "official",
    "option",
    "options",
    "people",
    "queries",
    "query",
    "referenced",
    "response",
    "search",
    "sources",
    "strong",
    "users",
    "view",
    "website",
}


def _merge_unique_strings(*value_sets: list[str]) -> list[str]:
    merged: list[str] = []
    seen: set[str] = set()
    for values in value_sets:
        for value in values:
            cleaned = value.strip()
            if not cleaned:
                continue
            key = cleaned.lower()
            if key in seen:
                continue
            seen.add(key)
            merged.append(cleaned)
    return merged


def _run_status(provider_statuses: list[str]) -> str:
    if not provider_statuses:
        return "failed"

    successful_statuses = {"success", "cached"}
    success_count = sum(status in successful_statuses for status in provider_statuses)

    if success_count == len(provider_statuses):
        return "completed"
    if success_count == 0:
        return "failed"
    return "partial"


def _normalize_domain(domain: str | None) -> str | None:
    if not domain:
        return None
    return domain.lower().replace("https://", "").replace("http://", "").replace("www.", "").strip("/")


class Repository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def seed_defaults(self, brands: list[BrandProfile]) -> None:
        existing_brand_ids = set((await self.session.scalars(select(BrandORM.id))).all())
        for brand in brands:
            if brand.id in existing_brand_ids:
                continue
            self.session.add(BrandORM(**brand.model_dump()))

        existing_prompt_sets = set((await self.session.scalars(select(PromptSetORM.id))).all())
        for prompt_set in DEFAULT_PROMPT_SETS:
            if prompt_set["id"] in existing_prompt_sets:
                continue
            self.session.add(PromptSetORM(**prompt_set))
        await self.session.commit()

    async def list_brands(self) -> list[BrandProfile]:
        brands = (await self.session.scalars(select(BrandORM).order_by(BrandORM.name))).all()
        return [BrandProfile.model_validate(item) for item in brands]

    async def get_brand(self, brand_id: str) -> BrandProfile | None:
        brand = await self.session.get(BrandORM, brand_id)
        return BrandProfile.model_validate(brand) if brand else None

    async def upsert_brand(self, brand: BrandProfile) -> BrandProfile:
        existing = await self.session.get(BrandORM, brand.id)
        if existing is None:
            self.session.add(BrandORM(**brand.model_dump()))
            await self.session.flush()
            return brand

        existing.name = brand.name or existing.name
        existing.aliases = _merge_unique_strings(existing.aliases or [], [existing.name], brand.aliases, [brand.name])
        existing.products = _merge_unique_strings(existing.products or [], brand.products)
        existing.competitors = _merge_unique_strings(existing.competitors or [], brand.competitors)
        existing.ticker = brand.ticker or existing.ticker
        existing.domain = brand.domain or existing.domain
        existing.description = brand.description or existing.description
        await self.session.flush()
        return BrandProfile.model_validate(existing)

    async def upsert_brands(self, brands: list[BrandProfile]) -> list[BrandProfile]:
        upserted: list[BrandProfile] = []
        for brand in brands:
            upserted.append(await self.upsert_brand(brand))
        return upserted

    async def list_prompt_sets(self) -> list[PromptSet]:
        items = (await self.session.scalars(select(PromptSetORM).order_by(PromptSetORM.name))).all()
        return [PromptSet.model_validate(item) for item in items]

    async def get_prompt_set(self, prompt_set_id: str) -> PromptSet | None:
        item = await self.session.get(PromptSetORM, prompt_set_id)
        return PromptSet.model_validate(item) if item else None

    async def reset_runs(self) -> None:
        await self.session.execute(delete(EntityMentionORM))
        await self.session.execute(delete(ProviderResultORM))
        await self.session.execute(delete(ResponseEmbeddingORM))
        await self.session.execute(delete(QueryRunORM))
        await self.session.commit()

    async def save_run(self, analysis: RunAnalysis) -> QueryRunResponse:
        status = _run_status([item.result.status for item in analysis.provider_analyses])
        run = QueryRunORM(
            id=analysis.run_id,
            prompt=analysis.prompt,
            prompt_hash=analysis.prompt_hash,
            status=status,
            prompt_set_id=analysis.prompt_set_id,
            recommendations=[item.model_dump(mode="json") for item in analysis.recommendations],
            created_at=analysis.created_at,
        )
        self.session.add(run)
        await self.session.flush()

        provider_payloads: list[ProviderRunPayload] = []
        for provider_analysis in analysis.provider_analyses:
            result = provider_analysis.result
            raw_payload = {
                **result.raw_payload,
                "_vem_prompt_text": result.prompt_text,
                "_vem_original_response_text": result.original_response_text,
                "_vem_normalized_response_text": result.normalized_response_text or result.response_text,
            }
            provider_row = ProviderResultORM(
                run_id=analysis.run_id,
                provider=result.provider,
                model=result.model,
                prompt_hash=result.prompt_hash,
                response_text=result.response_text,
                raw_payload=raw_payload,
                usage_prompt_tokens=result.usage.prompt_tokens,
                usage_completion_tokens=result.usage.completion_tokens,
                usage_total_tokens=result.usage.total_tokens,
                latency_ms=result.latency_ms,
                status=result.status,
                request_id=result.request_id,
                error_message=result.error_message,
                cached=result.cached,
                archive_uri=result.archive_uri,
            )
            self.session.add(provider_row)
            await self.session.flush()

            sentiments_by_span = {
                (sent.brand_id, sent.start_offset, sent.end_offset): sent for sent in provider_analysis.sentiments
            }
            for mention in provider_analysis.mentions:
                sentiment = sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset))
                self.session.add(
                    EntityMentionORM(
                        run_id=analysis.run_id,
                        provider_result_id=provider_row.id,
                        brand_id=mention.brand_id,
                        alias=mention.alias,
                        start_offset=mention.start_offset,
                        end_offset=mention.end_offset,
                        sentence_text=mention.sentence_text,
                        detection_source=mention.detection_source,
                        confidence=mention.confidence,
                        ambiguous=mention.ambiguous,
                        sentiment_label=sentiment.label if sentiment else None,
                        sentiment_score=sentiment.score if sentiment else None,
                        sentiment_confidence=sentiment.confidence if sentiment else None,
                        context_window=sentiment.window_text if sentiment else mention.sentence_text,
                        provider=mention.provider,
                    )
                )

            provider_payloads.append(
                ProviderRunPayload(
                    result=result,
                    mentions=provider_analysis.mentions,
                    sentiments=provider_analysis.sentiments,
                    evidence=[
                        EvidenceItem(
                            run_id=analysis.run_id,
                            provider=mention.provider,
                            brand_id=mention.brand_id,
                            mention=mention.alias,
                            sentiment_label=(
                                sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset)).label
                                if sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset))
                                else "neutral"
                            ),
                            sentiment_score=(
                                sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset)).score
                                if sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset))
                                else 0.0
                            ),
                            sentence_text=(
                                sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset)).window_text
                                if sentiments_by_span.get((mention.brand_id, mention.start_offset, mention.end_offset))
                                else mention.sentence_text
                            ),
                        )
                        for mention in provider_analysis.mentions
                    ],
                )
            )

            for embedding in provider_analysis.embeddings:
                self.session.add(
                    ResponseEmbeddingORM(
                        id=embedding.vector_id,
                        run_id=embedding.run_id,
                        provider=embedding.provider,
                        brand_id=embedding.brand_id,
                        topic_cluster=embedding.topic_cluster,
                        vector_backend=embedding.vector_backend,
                        text_scope=embedding.text_scope,
                        text_preview=embedding.metadata.get("text"),
                        embedding_metadata=embedding.metadata,
                    )
                )

        await self.session.commit()
        return QueryRunResponse(
            run_id=analysis.run_id,
            prompt=analysis.prompt,
            prompt_hash=analysis.prompt_hash,
            status=status,
            created_at=analysis.created_at,
            prompt_set_id=analysis.prompt_set_id,
            providers=provider_payloads,
            recommendations=analysis.recommendations,
        )

    async def get_run(self, run_id: str) -> QueryRunResponse | None:
        stmt = (
            select(QueryRunORM)
            .where(QueryRunORM.id == run_id)
            .options(selectinload(QueryRunORM.provider_results).selectinload(ProviderResultORM.mentions))
        )
        run = (await self.session.scalars(stmt)).first()
        if run is None:
            return None

        payloads: list[ProviderRunPayload] = []
        for provider_row in run.provider_results:
            evidence = [
                EvidenceItem(
                    run_id=run.id,
                    provider=mention.provider,  # type: ignore[arg-type]
                    brand_id=mention.brand_id,
                    mention=mention.alias,
                    sentiment_label=mention.sentiment_label or "neutral",
                    sentiment_score=mention.sentiment_score or 0.0,
                    sentence_text=mention.sentence_text,
                )
                for mention in provider_row.mentions
            ]
            payloads.append(
                ProviderRunPayload(
                    result={
                        "provider": provider_row.provider,
                        "model": provider_row.model,
                        "prompt_hash": provider_row.prompt_hash,
                        "prompt_text": provider_row.raw_payload.get("_vem_prompt_text", run.prompt),
                        "response_text": provider_row.response_text,
                        "original_response_text": provider_row.raw_payload.get("_vem_original_response_text", provider_row.response_text),
                        "normalized_response_text": provider_row.raw_payload.get("_vem_normalized_response_text", provider_row.response_text),
                        "raw_payload": provider_row.raw_payload,
                        "usage": {
                            "prompt_tokens": provider_row.usage_prompt_tokens,
                            "completion_tokens": provider_row.usage_completion_tokens,
                            "total_tokens": provider_row.usage_total_tokens,
                        },
                        "latency_ms": provider_row.latency_ms,
                        "status": provider_row.status,
                        "request_id": provider_row.request_id,
                        "error_message": provider_row.error_message,
                        "cached": provider_row.cached,
                        "archive_uri": provider_row.archive_uri,
                    },
                    mentions=[
                        {
                            "brand_id": mention.brand_id,
                            "alias": mention.alias,
                            "start_offset": mention.start_offset,
                            "end_offset": mention.end_offset,
                            "sentence_text": mention.sentence_text,
                            "detection_source": mention.detection_source,
                            "confidence": mention.confidence,
                            "ambiguous": mention.ambiguous,
                            "provider": mention.provider,
                        }
                        for mention in provider_row.mentions
                    ],
                    sentiments=[
                        {
                            "brand_id": mention.brand_id,
                            "start_offset": mention.start_offset,
                            "end_offset": mention.end_offset,
                            "label": mention.sentiment_label or "neutral",
                            "score": mention.sentiment_score or 0.0,
                            "window_text": mention.context_window or mention.sentence_text,
                            "confidence": mention.sentiment_confidence or 0.0,
                            "provider": mention.provider,
                        }
                        for mention in provider_row.mentions
                    ],
                    evidence=evidence,
                )
            )

        status = _run_status([p.result.status for p in payloads])
        return QueryRunResponse(
            run_id=run.id,
            prompt=run.prompt,
            prompt_hash=run.prompt_hash,
            status=status,
            created_at=run.created_at,
            prompt_set_id=run.prompt_set_id,
            providers=payloads,
            recommendations=[Recommendation.model_validate(item) for item in run.recommendations],
        )

    async def update_run_recommendations(self, run_id: str, recommendations: list[Recommendation]) -> None:
        run = await self.session.get(QueryRunORM, run_id)
        if run is None:
            return
        run.recommendations = [item.model_dump(mode="json") for item in recommendations]
        await self.session.commit()

    async def build_brand_metrics(self, brand: BrandProfile, days: int, recommendations: list[Recommendation]) -> BrandMetricsResponse:
        since = datetime.now(timezone.utc) - timedelta(days=days)

        total_runs = (await self.session.scalar(select(func.count(QueryRunORM.id)).where(QueryRunORM.created_at >= since))) or 0

        mention_rows = (
            await self.session.scalars(
                select(EntityMentionORM)
                .where(EntityMentionORM.brand_id == brand.id, EntityMentionORM.created_at >= since)
                .order_by(EntityMentionORM.created_at.desc())
            )
        ).all()

        provider_mentions = {mention.provider for mention in mention_rows}
        mention_run_ids = {mention.run_id for mention in mention_rows}
        total_mentions = (await self.session.scalar(select(func.count(EntityMentionORM.id)).where(EntityMentionORM.created_at >= since))) or 0

        coverage = (len(mention_run_ids) / total_runs) if total_runs else 0.0
        share_of_voice = (len(mention_rows) / total_mentions) if total_mentions else 0.0
        cross_model_coverage = (len(provider_mentions) / 3) if provider_mentions else 0.0

        sentiment_values = [mention.sentiment_score or 0.0 for mention in mention_rows]
        average_sentiment = sum(sentiment_values) / len(sentiment_values) if sentiment_values else 0.0

        sentiment_breakdown = Counter((mention.sentiment_label or "neutral") for mention in mention_rows)
        topic_counter = Counter()
        for mention in mention_rows:
            text = (mention.context_window or mention.sentence_text).lower()
            for token in text.split():
                clean = token.strip(".,!?()[]{}\"'")
                if (
                    len(clean) > 4
                    and "." not in clean
                    and clean not in _TOPIC_STOPWORDS
                    and clean not in {brand.name.lower(), *[alias.lower() for alias in brand.aliases]}
                ):
                    topic_counter[clean] += 1

        top_topics = [
            TopicSummary(label=token.replace("-", " ").title(), relevance=count / max(len(mention_rows), 1), evidence_count=count)
            for token, count in topic_counter.most_common(5)
        ]

        recent_evidence = [
            EvidenceItem(
                run_id=mention.run_id,
                provider=mention.provider,  # type: ignore[arg-type]
                brand_id=mention.brand_id,
                mention=mention.alias,
                sentiment_label=mention.sentiment_label or "neutral",
                sentiment_score=mention.sentiment_score or 0.0,
                sentence_text=mention.context_window or mention.sentence_text,
            )
            for mention in mention_rows[:10]
        ]

        recent_runs = (
            await self.session.scalars(
                select(QueryRunORM)
                .where(QueryRunORM.created_at >= since)
                .options(selectinload(QueryRunORM.provider_results).selectinload(ProviderResultORM.mentions))
                .order_by(QueryRunORM.created_at.desc())
            )
        ).all()

        normalized_domain = _normalize_domain(brand.domain)
        run_history: list[BrandRunHistoryItem] = []
        disagreement_samples: list[int] = []
        missed_opportunities: list[MissedOpportunity] = []

        for run in recent_runs:
            provider_rows = run.provider_results
            provider_flags: list[int] = []
            provider_sentiments: list[float] = []
            providers_mentioning: list[str] = []
            brand_mentions_for_run = []
            site_present = False

            for provider_row in provider_rows:
                mentions_for_brand = [mention for mention in provider_row.mentions if mention.brand_id == brand.id]
                if mentions_for_brand:
                    provider_flags.append(1)
                    providers_mentioning.append(provider_row.provider)
                    brand_mentions_for_run.extend(mentions_for_brand)
                    mention_scores = [mention.sentiment_score or 0.0 for mention in mentions_for_brand]
                    provider_sentiments.append(sum(mention_scores) / len(mention_scores))
                else:
                    provider_flags.append(0)

                if normalized_domain and normalized_domain in (provider_row.response_text or "").lower():
                    site_present = True

            providers_total = len(provider_rows)
            providers_mentioning_count = len(set(providers_mentioning))
            visibility_score = int(round((providers_mentioning_count / providers_total) * 100)) if providers_total else 0
            average_run_sentiment = (
                sum((mention.sentiment_score or 0.0) for mention in brand_mentions_for_run) / len(brand_mentions_for_run)
                if brand_mentions_for_run
                else 0.0
            )

            run_history.append(
                BrandRunHistoryItem(
                    run_id=run.id,
                    created_at=run.created_at,
                    prompt=run.prompt,
                    status=_run_status([provider.status for provider in provider_rows]),
                    providers_total=providers_total,
                    providers_mentioning=providers_mentioning_count,
                    visibility_score=visibility_score,
                    mention_count=len(brand_mentions_for_run),
                    average_sentiment=average_run_sentiment,
                    site_present=site_present,
                    score_delta=0,
                )
            )

            if provider_flags:
                presence_range = max(provider_flags) - min(provider_flags)
                sentiment_range = (max(provider_sentiments) - min(provider_sentiments)) if len(provider_sentiments) > 1 else 0.0
                disagreement_samples.append(min(100, int(round((presence_range * 60) + (abs(sentiment_range) * 40)))))

            if visibility_score >= 50 and not site_present and providers_mentioning:
                missed_opportunities.append(
                    MissedOpportunity(
                        run_id=run.id,
                        prompt=run.prompt,
                        visibility_score=visibility_score,
                        providers_mentioning=sorted(set(providers_mentioning)),  # type: ignore[arg-type]
                        reason="The brand was discussed by providers, but the official site was absent from the cited response text.",
                        recommended_action="Strengthen official-site and product-page language so models can connect the brand mention to the canonical domain.",
                    )
                )

        for index, item in enumerate(run_history):
            next_score = run_history[index + 1].visibility_score if index + 1 < len(run_history) else item.visibility_score
            item.score_delta = item.visibility_score - next_score

        model_disagreement_index = int(round(sum(disagreement_samples) / len(disagreement_samples))) if disagreement_samples else 0

        embedding_rows = (
            await self.session.scalars(
                select(ResponseEmbeddingORM)
                .where(
                    ResponseEmbeddingORM.brand_id == brand.id,
                    ResponseEmbeddingORM.created_at >= since,
                    ResponseEmbeddingORM.text_scope == "mention",
                )
                .order_by(ResponseEmbeddingORM.created_at.desc())
            )
        ).all()
        cluster_buckets: dict[str, list[ResponseEmbeddingORM]] = {}
        for row in embedding_rows:
            cluster_buckets.setdefault(row.topic_cluster or "uncategorized", []).append(row)

        context_clusters = [
            ContextCluster(
                label=label,
                evidence_count=len(rows),
                average_sentiment=(
                    sum(float((row.embedding_metadata or {}).get("sentiment_score", 0.0)) for row in rows) / len(rows)
                    if rows
                    else 0.0
                ),
                providers=sorted({row.provider for row in rows}),  # type: ignore[arg-type]
                evidence_sentences=list(dict.fromkeys((row.text_preview or "").strip() for row in rows if (row.text_preview or "").strip()))[:3],
            )
            for label, rows in sorted(cluster_buckets.items(), key=lambda item: len(item[1]), reverse=True)[:5]
        ]

        return BrandMetricsResponse(
            brand=brand,
            date_range_days=days,
            total_runs=total_runs,
            coverage=coverage,
            share_of_voice=share_of_voice,
            cross_model_coverage=cross_model_coverage,
            average_sentiment=average_sentiment,
            sentiment_breakdown=dict(sentiment_breakdown),
            top_topics=top_topics,
            recommendations=recommendations,
            recent_evidence=recent_evidence,
            run_history=run_history[:10],
            model_disagreement_index=model_disagreement_index,
            context_clusters=context_clusters,
            missed_opportunities=missed_opportunities[:5],
        )
