from __future__ import annotations

from app.core.config import get_settings
from app.models.schemas import BrandProfile
from app.vem.entity_detection import BrandCatalog, EntityDetectionService
from app.vem.sentiment import SentimentService


def test_entity_detection_and_sentiment_pipeline():
    settings = get_settings()
    catalog = BrandCatalog([BrandProfile.model_validate(item) for item in settings.default_brands])
    detector = EntityDetectionService(settings, catalog)
    sentiment = SentimentService(settings)

    text = "ChatGPT is a strong assistant for enterprise work. Claude is also reliable for long-form analysis."
    mentions = detector.detect(text, "openai")
    windows = detector.mention_windows(text, mentions)
    sentiments = sentiment.score_mentions(mentions, windows)

    brand_ids = {mention.brand_id for mention in mentions}
    assert "openai" in brand_ids
    assert "anthropic" in brand_ids
    assert all(item.label in {"positive", "neutral", "negative"} for item in sentiments)
