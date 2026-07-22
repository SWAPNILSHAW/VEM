from __future__ import annotations

import re
from collections import OrderedDict

import spacy
from spacy.language import Language

from app.core.config import Settings
from app.models.schemas import BrandProfile, EntityMention, ProviderName
from app.services.brand_catalog import BrandCatalog

try:
    from transformers import pipeline
except ImportError:  # pragma: no cover
    pipeline = None  # type: ignore[assignment]


class EntityDetectionService:
    def __init__(self, settings: Settings, catalog: BrandCatalog) -> None:
        self.settings = settings
        self.catalog = catalog
        self.nlp = self._load_nlp()
        self.hf_pipeline = self._load_hf_pipeline()

    def _load_nlp(self) -> Language:
        try:
            nlp = spacy.load("en_core_web_sm")
        except Exception:
            nlp = spacy.blank("en")
        if "sentencizer" not in nlp.pipe_names:
            nlp.add_pipe("sentencizer")
        return nlp

    def _load_hf_pipeline(self):
        if not self.settings.enable_hf_models or pipeline is None:
            return None
        try:
            return pipeline("ner", model=self.settings.hf_ner_model, aggregation_strategy="simple")
        except Exception:
            return None

    def _sentence_for_span(self, doc, start: int, end: int) -> str:
        for sent in doc.sents:
            if sent.start_char <= start < sent.end_char or sent.start_char < end <= sent.end_char:
                return sent.text.strip()
        return doc.text.strip()

    def detect(self, text: str, provider: ProviderName, catalog: BrandCatalog | None = None) -> list[EntityMention]:
        doc = self.nlp(text)
        active_catalog = catalog or self.catalog
        mentions: OrderedDict[tuple[str, int, int], EntityMention] = OrderedDict()

        for brand, match, alias in active_catalog.exact_matches(text):
            sentence = self._sentence_for_span(doc, match.start(), match.end())
            mentions[(brand.id, match.start(), match.end())] = EntityMention(
                brand_id=brand.id,
                alias=alias,
                start_offset=match.start(),
                end_offset=match.end(),
                sentence_text=sentence,
                detection_source="catalog",
                confidence=0.95,
                provider=provider,
            )

        for entity in doc.ents:
            if entity.label_ not in {"ORG", "PRODUCT"}:
                continue
            brand = active_catalog.resolve(entity.text)
            if brand is None:
                continue
            key = (brand.id, entity.start_char, entity.end_char)
            if key in mentions:
                continue
            mentions[key] = EntityMention(
                brand_id=brand.id,
                alias=entity.text,
                start_offset=entity.start_char,
                end_offset=entity.end_char,
                sentence_text=self._sentence_for_span(doc, entity.start_char, entity.end_char),
                detection_source="spacy",
                confidence=0.8,
                provider=provider,
            )

        if self.hf_pipeline is not None:
            for entity in self.hf_pipeline(text):
                word = entity.get("word", "")
                clean_word = re.sub(r"^##", "", word)
                brand = active_catalog.resolve(clean_word)
                if brand is None:
                    continue
                start = int(entity.get("start", 0))
                end = int(entity.get("end", start + len(clean_word)))
                key = (brand.id, start, end)
                if key in mentions:
                    continue
                mentions[key] = EntityMention(
                    brand_id=brand.id,
                    alias=clean_word,
                    start_offset=start,
                    end_offset=end,
                    sentence_text=self._sentence_for_span(doc, start, end),
                    detection_source="huggingface",
                    confidence=float(entity.get("score", 0.7)),
                    provider=provider,
                )

        sentence_brand_map: dict[str, set[str]] = {}
        for mention in mentions.values():
            sentence_brand_map.setdefault(mention.sentence_text, set()).add(mention.brand_id)

        finalized: list[EntityMention] = []
        for mention in mentions.values():
            ambiguous = len(sentence_brand_map.get(mention.sentence_text, {mention.brand_id})) > 1
            confidence = mention.confidence * (0.9 if ambiguous else 1.0)
            finalized.append(mention.model_copy(update={"ambiguous": ambiguous, "confidence": round(confidence, 4)}))
        return finalized

    def mention_windows(self, text: str, mentions: list[EntityMention]) -> dict[tuple[str, int, int], str]:
        doc = self.nlp(text)
        sentences = list(doc.sents)
        windows: dict[tuple[str, int, int], str] = {}
        for mention in mentions:
            selected = mention.sentence_text
            for index, sent in enumerate(sentences):
                if sent.start_char <= mention.start_offset < sent.end_char:
                    parts = [sent.text.strip()]
                    if len(sent.text.strip()) < 70 and index + 1 < len(sentences):
                        parts.append(sentences[index + 1].text.strip())
                    selected = " ".join(parts)
                    break
            windows[(mention.brand_id, mention.start_offset, mention.end_offset)] = selected
        return windows


def alias_tokens(brand: BrandProfile) -> set[str]:
    return {brand.name.lower(), *[alias.lower() for alias in brand.aliases], *[product.lower() for product in brand.products]}
