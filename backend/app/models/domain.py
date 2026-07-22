from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

from app.models.schemas import EntityMention, MentionSentiment, ProviderResult, Recommendation, ResponseEmbedding


@dataclass(slots=True)
class ProviderAnalysis:
    result: ProviderResult
    mentions: list[EntityMention] = field(default_factory=list)
    sentiments: list[MentionSentiment] = field(default_factory=list)
    embeddings: list[ResponseEmbedding] = field(default_factory=list)


@dataclass(slots=True)
class RunAnalysis:
    run_id: str
    prompt: str
    prompt_hash: str
    created_at: datetime
    prompt_set_id: str | None = None
    provider_analyses: list[ProviderAnalysis] = field(default_factory=list)
    recommendations: list[Recommendation] = field(default_factory=list)
