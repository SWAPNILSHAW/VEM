from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


ProviderName = Literal["openai", "anthropic", "gemini"]
RunStatus = Literal["pending", "completed", "partial", "failed"]
ProviderStatus = Literal["success", "cached", "error", "skipped"]


def _validate_providers(value: list[ProviderName]) -> list[ProviderName]:
    if not value:
        raise ValueError("At least one provider is required.")
    if len(set(value)) != len(value):
        raise ValueError("Providers must be unique.")
    return value


class BrandProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    aliases: list[str] = Field(default_factory=list)
    products: list[str] = Field(default_factory=list)
    competitors: list[str] = Field(default_factory=list)
    ticker: str | None = None
    domain: str | None = None
    description: str | None = None


class PromptSet(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str
    prompts: list[str]
    created_at: datetime | None = None


class TokenUsage(BaseModel):
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


class ProviderResult(BaseModel):
    provider: ProviderName
    model: str
    prompt_hash: str
    prompt_text: str = ""
    response_text: str
    original_response_text: str = ""
    normalized_response_text: str = ""
    raw_payload: dict[str, Any] = Field(default_factory=dict)
    usage: TokenUsage = Field(default_factory=TokenUsage)
    latency_ms: int
    status: ProviderStatus
    request_id: str | None = None
    error_message: str | None = None
    cached: bool = False
    archive_uri: str | None = None


class EntityMention(BaseModel):
    brand_id: str
    alias: str
    start_offset: int
    end_offset: int
    sentence_text: str
    detection_source: Literal["catalog", "spacy", "huggingface"]
    confidence: float
    ambiguous: bool = False
    provider: ProviderName


class MentionSentiment(BaseModel):
    brand_id: str
    start_offset: int
    end_offset: int
    label: Literal["positive", "neutral", "negative"]
    score: float
    window_text: str
    confidence: float
    provider: ProviderName


class ResponseEmbedding(BaseModel):
    vector_id: str
    run_id: str
    provider: ProviderName
    text_scope: Literal["response", "mention"]
    vector_backend: str
    brand_ids: list[str] = Field(default_factory=list)
    brand_id: str | None = None
    topic_cluster: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    timestamp: datetime


class EvidenceItem(BaseModel):
    run_id: str
    provider: ProviderName
    brand_id: str
    mention: str
    sentiment_label: str
    sentiment_score: float
    sentence_text: str
    similar_text: str | None = None


class Recommendation(BaseModel):
    brand_id: str
    priority: Literal["high", "medium", "low"]
    title: str
    rationale: str
    suggested_actions: list[str]


class TopicSummary(BaseModel):
    label: str
    relevance: float
    evidence_count: int


class RunPromptRequest(BaseModel):
    prompt: str = Field(min_length=3)
    providers: list[ProviderName] = Field(default_factory=lambda: ["openai", "anthropic", "gemini"])
    use_cache: bool = True
    prompt_set_id: str | None = None
    tracked_brands: list[BrandProfile] = Field(default_factory=list)

    @field_validator("providers")
    @classmethod
    def validate_providers(cls, value: list[ProviderName]) -> list[ProviderName]:
        return _validate_providers(value)


class ProviderRunPayload(BaseModel):
    result: ProviderResult
    mentions: list[EntityMention] = Field(default_factory=list)
    sentiments: list[MentionSentiment] = Field(default_factory=list)
    evidence: list[EvidenceItem] = Field(default_factory=list)


class AnalyticsExplanation(BaseModel):
    mention_reason: str = ""
    sentiment_reason: str = ""
    rank_reason: str = ""
    visibility_reason: str = ""


class QueryRunResponse(BaseModel):
    run_id: str
    prompt: str
    prompt_hash: str
    status: RunStatus
    created_at: datetime
    prompt_set_id: str | None = None
    providers: list[ProviderRunPayload]
    recommendations: list[Recommendation] = Field(default_factory=list)


class RunDetailResponse(QueryRunResponse):
    similar_responses: list[EvidenceItem] = Field(default_factory=list)


class BrandMetricsResponse(BaseModel):
    brand: BrandProfile
    date_range_days: int
    total_runs: int
    coverage: float
    share_of_voice: float
    cross_model_coverage: float
    average_sentiment: float
    sentiment_breakdown: dict[str, int]
    top_topics: list[TopicSummary]
    recommendations: list[Recommendation]
    recent_evidence: list[EvidenceItem]
    run_history: list["BrandRunHistoryItem"] = Field(default_factory=list)
    model_disagreement_index: int = 0
    context_clusters: list["ContextCluster"] = Field(default_factory=list)
    missed_opportunities: list["MissedOpportunity"] = Field(default_factory=list)


class BrandRunHistoryItem(BaseModel):
    run_id: str
    created_at: datetime
    prompt: str
    status: RunStatus
    providers_total: int
    providers_mentioning: int
    visibility_score: int
    mention_count: int
    average_sentiment: float
    site_present: bool = False
    score_delta: int = 0


class ContextCluster(BaseModel):
    label: str
    evidence_count: int
    average_sentiment: float
    providers: list[ProviderName] = Field(default_factory=list)
    evidence_sentences: list[str] = Field(default_factory=list)


class MissedOpportunity(BaseModel):
    run_id: str
    prompt: str
    visibility_score: int
    providers_mentioning: list[ProviderName] = Field(default_factory=list)
    reason: str
    recommended_action: str


class PromptSetExecutionResponse(BaseModel):
    prompt_set: PromptSet
    run_ids: list[str]


class HealthResponse(BaseModel):
    status: str
    app: str


class DashboardKpi(BaseModel):
    label: str
    value: float | int | str
    subtitle: str = ""
    delta: float = 0.0
    tone: Literal["positive", "neutral", "warning", "critical"] = "neutral"


class ProviderComparisonCard(BaseModel):
    provider: ProviderName
    display_name: str
    mention_rate: float
    average_visibility_score: int
    citation_count: int
    average_latency_ms: int
    trust_gap: int
    status: ProviderStatus | RunStatus


class TrendPoint(BaseModel):
    timestamp: datetime
    label: str
    visibility_score: int
    mention_count: int
    average_sentiment: float
    site_present: bool = False


class GeoMetricPoint(BaseModel):
    location_id: str
    city: str
    region: str
    country: str
    latitude: float
    longitude: float
    visibility_score: int
    geo_share_of_answer: float
    citation_score: int
    sentiment_score: float
    provider_gap: int
    trend: Literal["up", "flat", "down"] = "flat"


class CitationDomainMetric(BaseModel):
    domain: str
    count: int
    authority_bucket: Literal["high", "medium", "low"]
    source_type: Literal["first_party", "editorial", "directory", "review", "reference", "other"]


class DashboardSummaryResponse(BaseModel):
    brand: BrandProfile
    period_days: int
    ai_visibility_score: int
    geo_share_of_answer: float
    provider_trust_gap: int
    citation_authority_mix: dict[str, int] = Field(default_factory=dict)
    kpis: list[DashboardKpi] = Field(default_factory=list)
    provider_cards: list[ProviderComparisonCard] = Field(default_factory=list)
    geo_metrics: list[GeoMetricPoint] = Field(default_factory=list)
    trend: list[TrendPoint] = Field(default_factory=list)
    top_opportunities: list[str] = Field(default_factory=list)
    recommendations: list[Recommendation] = Field(default_factory=list)
    evidence: list[EvidenceItem] = Field(default_factory=list)


class CitationAnalyticsResponse(BaseModel):
    brand: BrandProfile
    period_days: int
    authority_mix: dict[str, int] = Field(default_factory=dict)
    source_mix: dict[str, int] = Field(default_factory=dict)
    top_domains: list[CitationDomainMetric] = Field(default_factory=list)
    top_recommendations: list[Recommendation] = Field(default_factory=list)


class CompetitorAnalysisItem(BaseModel):
    brand_id: str
    brand_name: str
    coverage: float
    share_of_answer: float
    visibility_score: int
    average_sentiment: float
    cross_model_coverage: float
    model_disagreement_index: int
    rank: int
    gap_vs_primary: int = 0


class CompetitorAnalysisResponse(BaseModel):
    primary_brand: BrandProfile
    period_days: int
    items: list[CompetitorAnalysisItem] = Field(default_factory=list)


class EvidenceSearchResponse(BaseModel):
    brand_id: str
    query: str = ""
    page: int = 1
    page_size: int = 20
    total: int = 0
    evidence: list[EvidenceItem] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    query: str = Field(min_length=3)
    brand: str = Field(min_length=2)
    product: str | None = None
    domain: str | None = None
    providers: list[ProviderName] = Field(default_factory=lambda: ["openai", "anthropic", "gemini"])
    use_cache: bool = True

    @field_validator("providers")
    @classmethod
    def validate_providers(cls, value: list[ProviderName]) -> list[ProviderName]:
        return _validate_providers(value)


class AnalyzeProviderSummary(BaseModel):
    provider: ProviderName
    mentioned: bool
    mention_count: int
    sentiment: Literal["positive", "neutral", "negative"]
    rank: Literal["top", "middle", "low", "not_mentioned"]
    visibility_score: int
    context_relevance: int
    matched_terms: list[str] = Field(default_factory=list)
    site_present: bool = False
    site_reference_count: int = 0
    site_explanation: str = ""
    response_text: str
    analytics_explanations: AnalyticsExplanation = Field(default_factory=AnalyticsExplanation)


class AnalyzeResponse(BaseModel):
    brand: str
    brand_id: str
    product: str | None = None
    domain: str | None = None
    query: str
    run_id: str
    mentioned: bool
    mention_count: int
    sentiment: Literal["positive", "neutral", "negative"]
    rank: Literal["top", "middle", "low", "not_mentioned"]
    visibility_score: int
    context_relevance: int
    tracked_terms: list[str] = Field(default_factory=list)
    matched_terms: list[str] = Field(default_factory=list)
    geo_priority: Literal["high", "medium", "low"] = "medium"
    site_present: bool = False
    site_reference_count: int = 0
    site_visibility_explanation: str = ""
    why_not_visible: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    provider_breakdown: list[AnalyzeProviderSummary] = Field(default_factory=list)
    run: QueryRunResponse
