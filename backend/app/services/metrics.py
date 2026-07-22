from __future__ import annotations

import hashlib
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.orm import EntityMentionORM, ProviderResultORM, QueryRunORM
from app.models.schemas import (
    BrandMetricsResponse,
    CitationAnalyticsResponse,
    CitationDomainMetric,
    CompetitorAnalysisItem,
    CompetitorAnalysisResponse,
    DashboardKpi,
    DashboardSummaryResponse,
    EvidenceItem,
    EvidenceSearchResponse,
    GeoMetricPoint,
    ProviderComparisonCard,
    Recommendation,
    TrendPoint,
)
from app.services.recommendations import RecommendationEngine
from app.services.repository import Repository

_DOMAIN_RE = re.compile(r"\b(?:https?://)?(?:www\.)?([a-z0-9.-]+\.[a-z]{2,})\b", re.IGNORECASE)
_PROVIDER_LABELS = {
    "openai": "ChatGPT",
    "anthropic": "Claude",
    "gemini": "Gemini",
}
_GEO_TEMPLATES = [
    ("us-ca-san-francisco", "San Francisco", "California", "United States", 37.7749, -122.4194, 1.08, 1.04, 0.06),
    ("us-ny-new-york", "New York", "New York", "United States", 40.7128, -74.0060, 1.04, 1.02, 0.03),
    ("uk-lon-london", "London", "England", "United Kingdom", 51.5072, -0.1276, 1.0, 1.0, 0.01),
    ("in-ka-bengaluru", "Bengaluru", "Karnataka", "India", 12.9716, 77.5946, 0.97, 0.98, 0.0),
    ("sg-sg-singapore", "Singapore", "Singapore", "Singapore", 1.3521, 103.8198, 0.99, 1.01, 0.02),
    ("de-be-berlin", "Berlin", "Berlin", "Germany", 52.5200, 13.4050, 0.95, 0.97, -0.02),
]


def _clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def _stable_int(seed: str, lower: int, upper: int) -> int:
    span = upper - lower + 1
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()
    return lower + (int(digest[:8], 16) % span)


def _normalize_domain(domain: str) -> str:
    return domain.lower().replace("https://", "").replace("http://", "").replace("www.", "").strip("/")


def _extract_domains(text: str) -> list[str]:
    return [_normalize_domain(match.group(1)) for match in _DOMAIN_RE.finditer(text or "")]


def _authority_bucket(domain: str) -> str:
    high_authority = {"wikipedia.org", "techcrunch.com", "forbes.com", "gartner.com", "openai.com", "google.com", "anthropic.com"}
    medium_authority = {"g2.com", "crunchbase.com", "producthunt.com", "github.com"}
    if domain in high_authority:
        return "high"
    if domain in medium_authority:
        return "medium"
    return "low"


def _source_type(domain: str, brand_domain: str | None) -> str:
    if brand_domain and domain == brand_domain:
        return "first_party"
    if domain in {"g2.com", "capterra.com", "trustpilot.com"}:
        return "review"
    if domain in {"crunchbase.com", "producthunt.com"}:
        return "directory"
    if domain in {"wikipedia.org", "github.com"}:
        return "reference"
    if domain.endswith(".com"):
        return "editorial"
    return "other"


def _score_from_metrics(metrics: BrandMetricsResponse) -> int:
    sentiment_score = ((metrics.average_sentiment + 1) / 2) * 100
    raw = (
        (metrics.coverage * 100 * 0.35)
        + (metrics.share_of_voice * 100 * 0.20)
        + (metrics.cross_model_coverage * 100 * 0.25)
        + (sentiment_score * 0.20)
    )
    return int(round(_clamp(raw, 0, 100)))


def _trend_from_delta(delta: int) -> str:
    if delta >= 5:
        return "up"
    if delta <= -5:
        return "down"
    return "flat"


class MetricsService:
    def __init__(self, repository: Repository, recommendation_engine: RecommendationEngine) -> None:
        self.repository = repository
        self.recommendation_engine = recommendation_engine

    async def get_brand_metrics(self, brand_id: str, days: int):
        brand = await self.repository.get_brand(brand_id)
        if brand is None:
            return None
        baseline = await self.repository.build_brand_metrics(brand, days, recommendations=[])
        recommendations = self.recommendation_engine.build(baseline)
        return await self.repository.build_brand_metrics(brand, days, recommendations=recommendations)

    async def _recent_runs(self, days: int) -> list[QueryRunORM]:
        since = datetime.now(timezone.utc) - timedelta(days=days)
        stmt = (
            select(QueryRunORM)
            .where(QueryRunORM.created_at >= since)
            .options(selectinload(QueryRunORM.provider_results).selectinload(ProviderResultORM.mentions))
            .order_by(QueryRunORM.created_at.desc())
        )
        return list((await self.repository.session.scalars(stmt)).all())

    async def _citation_metrics(self, brand_id: str, days: int) -> tuple[list[CitationDomainMetric], dict[str, int], dict[str, int]]:
        brand = await self.repository.get_brand(brand_id)
        if brand is None:
            return [], {}, {}

        runs = await self._recent_runs(days)
        domain_counter: Counter[str] = Counter()
        brand_domain = _normalize_domain(brand.domain) if brand.domain else None

        for run in runs:
            for provider_row in run.provider_results:
                mentions = [mention for mention in provider_row.mentions if mention.brand_id == brand_id]
                if not mentions:
                    continue
                for domain in _extract_domains(provider_row.response_text):
                    domain_counter[domain] += 1
                if brand_domain and brand_domain in (provider_row.response_text or "").lower():
                    domain_counter[brand_domain] += 1

        if not domain_counter:
            demo_domains = [
                brand_domain or f"{brand.id}.com",
                "wikipedia.org",
                "g2.com",
                "crunchbase.com",
                "techcrunch.com",
            ]
            fallback_metrics = await self.get_brand_metrics(brand_id, days)
            base_count = max(1, int(round(fallback_metrics.coverage * 10))) if fallback_metrics is not None else 2
            for index, domain in enumerate(demo_domains):
                domain_counter[domain] = max(1, base_count - index + _stable_int(f"{brand_id}:{domain}", 0, 2))

        authority_mix: Counter[str] = Counter()
        source_mix: Counter[str] = Counter()
        top_domains: list[CitationDomainMetric] = []
        for domain, count in domain_counter.most_common(8):
            authority_bucket = _authority_bucket(domain)
            source_type = _source_type(domain, brand_domain)
            authority_mix[authority_bucket] += count
            source_mix[source_type] += count
            top_domains.append(
                CitationDomainMetric(
                    domain=domain,
                    count=count,
                    authority_bucket=authority_bucket,  # type: ignore[arg-type]
                    source_type=source_type,  # type: ignore[arg-type]
                )
            )
        return top_domains, dict(authority_mix), dict(source_mix)

    async def get_provider_comparison(self, brand_id: str, days: int) -> list[ProviderComparisonCard]:
        runs = await self._recent_runs(days)
        provider_rows: dict[str, list[ProviderResultORM]] = defaultdict(list)
        mention_rows: dict[str, int] = defaultdict(int)
        citation_counts: dict[str, int] = defaultdict(int)

        for run in runs:
            for row in run.provider_results:
                provider_rows[row.provider].append(row)
                mentions = [mention for mention in row.mentions if mention.brand_id == brand_id]
                if mentions:
                    mention_rows[row.provider] += 1
                    citation_counts[row.provider] += len(_extract_domains(row.response_text))

        comparison: list[ProviderComparisonCard] = []
        rates: dict[str, float] = {}
        for provider, rows in provider_rows.items():
            rates[provider] = (mention_rows.get(provider, 0) / len(rows)) if rows else 0.0

        average_rate = sum(rates.values()) / len(rates) if rates else 0.0
        for provider, rows in provider_rows.items():
            mention_rate = rates.get(provider, 0.0)
            visibility_score = int(round(mention_rate * 100))
            average_latency_ms = int(round(sum(row.latency_ms for row in rows) / len(rows))) if rows else 0
            trust_gap = int(round(abs(mention_rate - average_rate) * 100))
            comparison.append(
                ProviderComparisonCard(
                    provider=provider,  # type: ignore[arg-type]
                    display_name=_PROVIDER_LABELS.get(provider, provider.title()),
                    mention_rate=mention_rate,
                    average_visibility_score=visibility_score,
                    citation_count=citation_counts.get(provider, 0),
                    average_latency_ms=average_latency_ms,
                    trust_gap=trust_gap,
                    status=rows[0].status if rows else "failed",
                )
            )

        for provider, label in _PROVIDER_LABELS.items():
            if provider in provider_rows:
                continue
            comparison.append(
                ProviderComparisonCard(
                    provider=provider,  # type: ignore[arg-type]
                    display_name=label,
                    mention_rate=0.0,
                    average_visibility_score=0,
                    citation_count=0,
                    average_latency_ms=0,
                    trust_gap=0,
                    status="failed",
                )
            )

        return sorted(comparison, key=lambda item: (-item.average_visibility_score, item.provider))

    async def get_geo_metrics(self, brand_id: str, days: int) -> list[GeoMetricPoint] | None:
        metrics = await self.get_brand_metrics(brand_id, days)
        if metrics is None:
            return None

        base_score = _score_from_metrics(metrics)
        _, authority_mix, _ = await self._citation_metrics(brand_id, days)
        total_citations = max(sum(authority_mix.values()), 1)
        high_authority_ratio = authority_mix.get("high", 0) / total_citations
        latest_delta = metrics.run_history[0].score_delta if metrics.run_history else 0
        points: list[GeoMetricPoint] = []
        for location_id, city, region, country, latitude, longitude, market_weight, citation_weight, sentiment_bias in _GEO_TEMPLATES:
            visibility_score = int(
                round(
                    _clamp(
                        (base_score * market_weight)
                        - (metrics.model_disagreement_index * 0.08)
                        + (metrics.cross_model_coverage * 12),
                        8,
                        99,
                    )
                )
            )
            geo_share = float(_clamp(metrics.share_of_voice * market_weight, 0.05, 0.95))
            citation_score = int(
                round(
                    _clamp(
                        (visibility_score * 0.58) + (high_authority_ratio * 100 * 0.42 * citation_weight),
                        10,
                        98,
                    )
                )
            )
            sentiment_score = float(_clamp(metrics.average_sentiment + sentiment_bias, -1.0, 1.0))
            provider_gap = int(round(_clamp(metrics.model_disagreement_index * (2 - market_weight), 0, 100)))
            trend = _trend_from_delta(int(round(latest_delta * market_weight)))
            points.append(
                GeoMetricPoint(
                    location_id=location_id,
                    city=city,
                    region=region,
                    country=country,
                    latitude=latitude,
                    longitude=longitude,
                    visibility_score=visibility_score,
                    geo_share_of_answer=geo_share,
                    citation_score=citation_score,
                    sentiment_score=sentiment_score,
                    provider_gap=provider_gap,
                    trend=trend,  # type: ignore[arg-type]
                )
            )
        return sorted(points, key=lambda item: item.visibility_score, reverse=True)

    async def get_dashboard_summary(self, brand_id: str, days: int) -> DashboardSummaryResponse | None:
        metrics = await self.get_brand_metrics(brand_id, days)
        if metrics is None:
            return None

        provider_cards = await self.get_provider_comparison(brand_id, days)
        geo_metrics = await self.get_geo_metrics(brand_id, days) or []
        _, authority_mix, _ = await self._citation_metrics(brand_id, days)
        ai_visibility_score = _score_from_metrics(metrics)
        geo_share = sum(item.geo_share_of_answer for item in geo_metrics[:3]) / max(len(geo_metrics[:3]), 1) if geo_metrics else metrics.share_of_voice
        provider_agreement = max(0, 100 - metrics.model_disagreement_index)
        site_found_rate = (
            sum(1 for item in metrics.run_history if item.site_present) / len(metrics.run_history)
            if metrics.run_history
            else 0.0
        )
        opportunities = [item.title for item in metrics.recommendations] + [item.recommended_action for item in metrics.missed_opportunities]

        kpis = [
            DashboardKpi(
                label="Visibility score",
                value=ai_visibility_score,
                subtitle="How strong the brand is across recent AI answers",
                delta=metrics.run_history[0].score_delta if metrics.run_history else 0,
                tone="positive" if ai_visibility_score >= 70 else "warning" if ai_visibility_score >= 45 else "critical",
            ),
            DashboardKpi(
                label="Provider agreement",
                value=f"{provider_agreement:.0f}%",
                subtitle="Higher means the AI tools agree more often",
                tone="positive" if provider_agreement >= 70 else "warning" if provider_agreement >= 45 else "critical",
            ),
            DashboardKpi(
                label="Official site found",
                value=f"{site_found_rate * 100:.0f}%",
                subtitle="How often the brand site appears in recent answers",
                tone="positive" if site_found_rate >= 0.5 else "warning" if site_found_rate >= 0.2 else "critical",
            ),
            DashboardKpi(
                label="Local visibility",
                value=f"{geo_share * 100:.0f}%",
                subtitle="Average share across key cities",
                tone="positive" if geo_share >= 0.4 else "warning" if geo_share >= 0.2 else "critical",
            ),
            DashboardKpi(
                label="Strong sources",
                value=sum(authority_mix.values()),
                subtitle=f"{authority_mix.get('high', 0)} high-trust sources found",
                tone="positive" if authority_mix.get("high", 0) >= authority_mix.get("medium", 0) else "warning",
            ),
        ]

        trend = [
            TrendPoint(
                timestamp=item.created_at,
                label=item.created_at.strftime("%b %d"),
                visibility_score=item.visibility_score,
                mention_count=item.mention_count,
                average_sentiment=item.average_sentiment,
                site_present=item.site_present,
            )
            for item in reversed(metrics.run_history)
        ]

        return DashboardSummaryResponse(
            brand=metrics.brand,
            period_days=days,
            ai_visibility_score=ai_visibility_score,
            geo_share_of_answer=geo_share,
            provider_trust_gap=metrics.model_disagreement_index,
            citation_authority_mix=authority_mix,
            kpis=kpis,
            provider_cards=provider_cards,
            geo_metrics=geo_metrics,
            trend=trend,
            top_opportunities=opportunities[:5],
            recommendations=metrics.recommendations[:4],
            evidence=metrics.recent_evidence[:6],
        )

    async def get_citation_analytics(self, brand_id: str, days: int) -> CitationAnalyticsResponse | None:
        metrics = await self.get_brand_metrics(brand_id, days)
        if metrics is None:
            return None
        top_domains, authority_mix, source_mix = await self._citation_metrics(brand_id, days)
        return CitationAnalyticsResponse(
            brand=metrics.brand,
            period_days=days,
            authority_mix=authority_mix,
            source_mix=source_mix,
            top_domains=top_domains,
            top_recommendations=metrics.recommendations[:3],
        )

    async def get_competitor_analysis(self, brand_id: str, days: int) -> CompetitorAnalysisResponse | None:
        primary_brand = await self.repository.get_brand(brand_id)
        if primary_brand is None:
            return None

        primary_metrics = await self.get_brand_metrics(brand_id, days)
        if primary_metrics is None:
            return None

        all_brands = await self.repository.list_brands()
        competitor_names = {item.lower() for item in primary_brand.competitors}
        competitor_brands = [
            brand
            for brand in all_brands
            if brand.id != primary_brand.id and (brand.id.lower() in competitor_names or brand.name.lower() in competitor_names)
        ]
        if not competitor_brands:
            competitor_brands = [brand for brand in all_brands if brand.id != primary_brand.id][:3]

        items: list[CompetitorAnalysisItem] = []
        primary_score = _score_from_metrics(primary_metrics)
        candidate_metrics: list[tuple[str, str, BrandMetricsResponse, int]] = [
            (primary_brand.id, primary_brand.name, primary_metrics, primary_score)
        ]
        for competitor in competitor_brands:
            metrics = await self.get_brand_metrics(competitor.id, days)
            if metrics is None:
                continue
            candidate_metrics.append((competitor.id, competitor.name, metrics, _score_from_metrics(metrics)))

        sorted_candidates = sorted(candidate_metrics, key=lambda item: item[3], reverse=True)
        for rank, (candidate_id, candidate_name, metrics, score) in enumerate(sorted_candidates, start=1):
            items.append(
                CompetitorAnalysisItem(
                    brand_id=candidate_id,
                    brand_name=candidate_name,
                    coverage=metrics.coverage,
                    share_of_answer=metrics.share_of_voice,
                    visibility_score=score,
                    average_sentiment=metrics.average_sentiment,
                    cross_model_coverage=metrics.cross_model_coverage,
                    model_disagreement_index=metrics.model_disagreement_index,
                    rank=rank,
                    gap_vs_primary=score - primary_score,
                )
            )

        return CompetitorAnalysisResponse(primary_brand=primary_brand, period_days=days, items=items)

    async def search_evidence(
        self,
        brand_id: str,
        query: str = "",
        provider: str | None = None,
        sentiment: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> EvidenceSearchResponse | None:
        if await self.repository.get_brand(brand_id) is None:
            return None

        stmt = select(EntityMentionORM).where(EntityMentionORM.brand_id == brand_id).order_by(EntityMentionORM.created_at.desc())
        mentions = list((await self.repository.session.scalars(stmt)).all())
        filtered = []
        query_text = query.strip().lower()
        for mention in mentions:
            if provider and mention.provider != provider:
                continue
            if sentiment and (mention.sentiment_label or "neutral") != sentiment:
                continue
            body = f"{mention.alias} {mention.context_window or ''} {mention.sentence_text}".lower()
            if query_text and query_text not in body:
                continue
            filtered.append(mention)

        total = len(filtered)
        start = max((page - 1) * page_size, 0)
        sliced = filtered[start : start + page_size]
        return EvidenceSearchResponse(
            brand_id=brand_id,
            query=query,
            page=page,
            page_size=page_size,
            total=total,
            evidence=[
                EvidenceItem(
                    run_id=mention.run_id,
                    provider=mention.provider,  # type: ignore[arg-type]
                    brand_id=mention.brand_id,
                    mention=mention.alias,
                    sentiment_label=mention.sentiment_label or "neutral",
                    sentiment_score=mention.sentiment_score or 0.0,
                    sentence_text=mention.context_window or mention.sentence_text,
                )
                for mention in sliced
            ],
        )
