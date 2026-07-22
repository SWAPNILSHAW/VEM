from __future__ import annotations

from collections import Counter

from app.core.config import Settings
from app.models.schemas import EntityMention, MentionSentiment

try:
    from transformers import pipeline
except ImportError:  # pragma: no cover
    pipeline = None  # type: ignore[assignment]


class SentimentService:
    POSITIVE_WORDS = {"strong", "best", "good", "great", "trusted", "leader", "reliable", "excellent", "premium"}
    NEGATIVE_WORDS = {"weak", "poor", "bad", "risky", "negative", "limited", "confusing", "overpriced"}

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.model = self._load_pipeline()

    def _load_pipeline(self):
        if not self.settings.enable_hf_models or pipeline is None:
            return None
        try:
            return pipeline("sentiment-analysis", model=self.settings.hf_sentiment_model)
        except Exception:
            return None

    def _heuristic(self, text: str) -> tuple[str, float, float]:
        tokens = {token.strip(".,!?").lower() for token in text.split()}
        positive = len(tokens & self.POSITIVE_WORDS)
        negative = len(tokens & self.NEGATIVE_WORDS)
        if positive > negative:
            score = min(0.95, 0.55 + 0.1 * positive)
            return "positive", score, score
        if negative > positive:
            score = -min(0.95, 0.55 + 0.1 * negative)
            return "negative", score, abs(score)
        return "neutral", 0.0, 0.55

    def score_mentions(self, mentions: list[EntityMention], windows: dict[tuple[str, int, int], str]) -> list[MentionSentiment]:
        brand_counts = Counter(mention.brand_id for mention in mentions)
        sentiments: list[MentionSentiment] = []
        for mention in mentions:
            key = (mention.brand_id, mention.start_offset, mention.end_offset)
            window = windows.get(key, mention.sentence_text)
            if self.model is not None:
                result = self.model(window)[0]
                label = result["label"].lower()
                score = float(result["score"])
                if "neg" in label:
                    mapped_label = "negative"
                    mapped_score = -score
                elif "pos" in label:
                    mapped_label = "positive"
                    mapped_score = score
                else:
                    mapped_label = "neutral"
                    mapped_score = 0.0
                confidence = score
            else:
                mapped_label, mapped_score, confidence = self._heuristic(window)

            if brand_counts[mention.brand_id] > 1:
                confidence *= 0.9

            sentiments.append(
                MentionSentiment(
                    brand_id=mention.brand_id,
                    start_offset=mention.start_offset,
                    end_offset=mention.end_offset,
                    label=mapped_label,  # type: ignore[arg-type]
                    score=mapped_score,
                    window_text=window,
                    confidence=confidence * (0.85 if mention.ambiguous else 1.0),
                    provider=mention.provider,
                )
            )
        return sentiments
