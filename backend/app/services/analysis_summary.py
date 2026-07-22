from __future__ import annotations

import re
from collections import OrderedDict
from urllib.parse import urlparse

from app.models.schemas import (
    AnalyzeProviderSummary,
    AnalyzeResponse,
    BrandProfile,
    MentionSentiment,
    ProviderRunPayload,
    QueryRunResponse,
)
from app.services.brand_catalog import BrandCatalog

_STOPWORDS = {
    "about",
    "after",
    "against",
    "between",
    "best",
    "brand",
    "brands",
    "compare",
    "comparison",
    "for",
    "from",
    "have",
    "into",
    "most",
    "should",
    "that",
    "their",
    "them",
    "they",
    "this",
    "what",
    "which",
    "with",
    "would",
}

_DOMAIN_PATTERN = re.compile(r"(?:(?:https?://)?(?:www\.)?)?([a-z0-9.-]+\.[a-z]{2,})(?:/[^\s]*)?", re.IGNORECASE)


def _dedupe_preserve_order(values: list[str]) -> list[str]:
    ordered = OrderedDict()
    for value in values:
        cleaned = value.strip()
        if not cleaned:
            continue
        ordered.setdefault(cleaned, None)
    return list(ordered.keys())


def normalize_domain(raw_domain: str | None) -> str | None:
    if not raw_domain:
        return None
    value = raw_domain.strip().lower()
    if not value:
        return None
    if "://" not in value:
        value = f"https://{value}"
    parsed = urlparse(value)
    host = parsed.netloc or parsed.path
    host = host.lower().split("/")[0].strip()
    host = re.sub(r"^www\.", "", host)
    return host or None


def resolve_tracked_brand(
    raw_brand: str,
    catalog: BrandCatalog,
    product: str | None = None,
    domain: str | None = None,
) -> BrandProfile:
    cleaned_brand = raw_brand.strip()
    cleaned_product = product.strip() if product else None
    normalized_domain = normalize_domain(domain)
    resolved = catalog.resolve(cleaned_brand) or catalog.get(cleaned_brand.lower())
    if resolved is not None:
        aliases = _dedupe_preserve_order([resolved.name, *resolved.aliases])
        products = _dedupe_preserve_order([*resolved.products, cleaned_product or ""])
        return resolved.model_copy(
            update={
                "aliases": aliases,
                "products": products,
                "domain": normalized_domain or resolved.domain,
            }
        )

    slug = re.sub(r"[^a-z0-9]+", "-", cleaned_brand.lower()).strip("-") or "tracked-brand"
    return BrandProfile(
        id=slug,
        name=cleaned_brand,
        aliases=[cleaned_brand],
        products=[cleaned_product] if cleaned_product else [],
        competitors=[],
        domain=normalized_domain,
        description="User-specified company or product tracked for AI visibility analysis.",
    )


def tracked_terms(brand: BrandProfile) -> list[str]:
    return _dedupe_preserve_order([brand.name, *brand.aliases, *brand.products])


def build_analysis_prompt(query: str, brand: BrandProfile) -> str:
    aliases = tracked_terms(brand)
    alias_text = ", ".join(aliases) if aliases else brand.name
    domain_text = brand.domain or "not provided"
    return (
        f"User search: {query.strip()}\n"
        f"Tracked company: {brand.name}\n"
        f"Tracked aliases and products: {alias_text}\n"
        f"Tracked official site: {domain_text}\n\n"
        "Please answer the search naturally, assess whether the tracked company or product is relevant, "
        "and note whether the official site is surfaced directly or the answer stays at the brand-summary level."
    )


def _query_terms(query: str) -> set[str]:
    return {
        token
        for token in re.findall(r"[a-z0-9]+", query.lower())
        if len(token) > 3 and token not in _STOPWORDS
    }


def _sentiment_label(scores: list[float]) -> str:
    if not scores:
        return "neutral"
    average = sum(scores) / len(scores)
    if average > 0.15:
        return "positive"
    if average < -0.15:
        return "negative"
    return "neutral"


def _rank_for_offsets(offsets: list[int], response_text: str) -> str:
    if not offsets or not response_text:
        return "not_mentioned"
    ratio = min(offsets) / max(len(response_text), 1)
    if ratio <= 0.2:
        return "top"
    if ratio <= 0.6:
        return "middle"
    return "low"


def _context_relevance(texts: list[str], query: str) -> int:
    query_terms = _query_terms(query)
    if not texts or not query_terms:
        return 0

    scores: list[float] = []
    for text in texts:
        text_terms = {token for token in re.findall(r"[a-z0-9]+", text.lower()) if len(token) > 3}
        if not text_terms:
            continue
        scores.append(len(query_terms & text_terms) / len(query_terms))
    if not scores:
        return 0
    return int(round((sum(scores) / len(scores)) * 100))


def _matched_terms(text: str, brand: BrandProfile) -> list[str]:
    matches: list[str] = []
    for term in tracked_terms(brand):
        pattern = re.compile(rf"\b{re.escape(term)}\b", re.IGNORECASE)
        if pattern.search(text):
            matches.append(term)
    return _dedupe_preserve_order(matches)


def _site_reference_count(text: str, domain: str | None) -> int:
    normalized_domain = normalize_domain(domain)
    if not normalized_domain:
        return 0
    count = 0
    for match in _DOMAIN_PATTERN.finditer(text):
        candidate = normalize_domain(match.group(1))
        if candidate == normalized_domain:
            count += 1
    return count


def _contains_any_site_reference(text: str) -> bool:
    return bool(_DOMAIN_PATTERN.search(text))


def _site_explanation(
    *,
    domain: str | None,
    site_reference_count: int,
    mentioned: bool,
    has_any_site_reference: bool,
) -> str:
    if not domain:
        return "Add the official domain to check whether LLMs surface your site directly."
    if site_reference_count > 0:
        return f"The official site {domain} was surfaced directly in this provider response."
    if mentioned:
        if has_any_site_reference:
            return "The provider mentioned the brand or product, but it did not surface the official site."
        return "The provider discussed the brand at a summary level without surfacing any website URLs."
    return "The provider did not surface the brand or the official site for this query."


def _mention_reason(mentions_count: int, matched_terms: list[str], tracked_terms: list[str]) -> str:
    if mentions_count == 0:
        return "No tracked aliases or products were detected in this provider response."
    if matched_terms:
        return (
            f"The provider mentioned {mentions_count} tracked term(s). "
            f"Matched signals: {', '.join(matched_terms[:5])}."
        )
    return (
        f"The provider mentioned the tracked brand {mentions_count} time(s), "
        "but direct alias matching was limited after normalization."
    )


def _sentiment_reason(sentiments: list[MentionSentiment]) -> str:
    if not sentiments:
        return "No provider-level sentiment windows were found for the tracked brand."
    strongest = max(sentiments, key=lambda item: abs(item.score))
    return (
        f"Sentiment is derived from mention windows. "
        f"Strongest window: '{strongest.window_text[:140]}' with score {strongest.score:.2f}."
    )


def _rank_reason(rank: str, mentions: list, response_text: str) -> str:
    if not mentions:
        return "Rank is 'not mentioned' because no brand mention was detected in the response."
    first_offset = min(mention.start_offset for mention in mentions)
    position_ratio = first_offset / max(len(response_text), 1)
    return (
        f"Rank is '{rank}' because the first mention appears at character {first_offset}, "
        f"roughly {position_ratio:.0%} into the response."
    )


def _visibility_reason(mentioned: bool, mentions_count: int, context_relevance: int, site_present: bool) -> str:
    if not mentioned:
        return "Visibility score is 0 because the provider did not mention the tracked brand."
    site_clause = " The official site was surfaced." if site_present else " The official site was not surfaced."
    return (
        f"Visibility score is 100 for this provider because the brand was detected. "
        f"Mention count: {mentions_count}. Context relevance: {context_relevance}%."
        f"{site_clause}"
    )


def _geo_priority(*, mentioned: bool, visibility_score: int, context_relevance: int, site_present: bool, domain: str | None) -> str:
    if not mentioned or visibility_score < 50:
        return "high"
    if domain and not site_present:
        return "high"
    if visibility_score < 100 or context_relevance < 60:
        return "medium"
    return "low"


def _why_not_visible(
    *,
    mentioned: bool,
    visibility_score: int,
    context_relevance: int,
    site_present: bool,
    domain: str | None,
    product: str | None,
    matched_terms: list[str],
    provider_breakdown: list[AnalyzeProviderSummary],
) -> list[str]:
    reasons: list[str] = []
    if not mentioned:
        reasons.append("The LLM responses did not clearly recognize the searched brand or product for this query.")
    if visibility_score < 100:
        missing = [item.provider for item in provider_breakdown if not item.mentioned]
        if missing:
            reasons.append(f"Coverage is uneven across providers: {', '.join(missing)} did not surface the brand.")
    if context_relevance < 50:
        reasons.append("The mentions that did appear were only loosely tied to the actual search intent.")
    if domain and not site_present:
        if any(item.site_reference_count > 0 for item in provider_breakdown):
            reasons.append("Other sites or domains appeared, but the official site did not win that citation slot.")
        else:
            reasons.append("The responses stayed in answer mode and did not surface website URLs, so the official site never appeared.")
    if product and product not in matched_terms:
        reasons.append("The product name itself did not surface strongly, so the brand lacks product-level visibility signals.")
    return _dedupe_preserve_order(reasons)


def _build_provider_summary(payload: ProviderRunPayload, query: str, brand: BrandProfile) -> AnalyzeProviderSummary:
    mentions = [mention for mention in payload.mentions if mention.brand_id == brand.id]
    sentiments = [sentiment for sentiment in payload.sentiments if sentiment.brand_id == brand.id]
    evidence_windows = [sentiment.window_text for sentiment in sentiments] or [mention.sentence_text for mention in mentions]
    matched_terms = _matched_terms(payload.result.response_text, brand)
    site_reference_count = _site_reference_count(payload.result.response_text, brand.domain)
    mentioned = bool(mentions)
    has_any_site_reference = _contains_any_site_reference(payload.result.response_text)
    rank = _rank_for_offsets([mention.start_offset for mention in mentions], payload.result.response_text)
    context_relevance = _context_relevance(evidence_windows, query)
    tracked_brand_terms = tracked_terms(brand)
    visibility_score = 100 if mentioned else 0

    return AnalyzeProviderSummary(
        provider=payload.result.provider,
        mentioned=mentioned,
        mention_count=len(mentions),
        sentiment=_sentiment_label([sentiment.score for sentiment in sentiments]),
        rank=rank,
        visibility_score=visibility_score,
        context_relevance=context_relevance,
        matched_terms=matched_terms,
        site_present=site_reference_count > 0,
        site_reference_count=site_reference_count,
        site_explanation=_site_explanation(
            domain=brand.domain,
            site_reference_count=site_reference_count,
            mentioned=mentioned,
            has_any_site_reference=has_any_site_reference,
        ),
        response_text=payload.result.response_text,
        analytics_explanations={
            "mention_reason": _mention_reason(len(mentions), matched_terms, tracked_brand_terms),
            "sentiment_reason": _sentiment_reason(sentiments),
            "rank_reason": _rank_reason(rank, mentions, payload.result.response_text),
            "visibility_reason": _visibility_reason(mentioned, len(mentions), context_relevance, site_reference_count > 0),
        },
    )


def build_analyze_response(run: QueryRunResponse, query: str, brand: BrandProfile) -> AnalyzeResponse:
    provider_breakdown = [_build_provider_summary(payload, query, brand) for payload in run.providers]
    brand_sentiments: list[MentionSentiment] = [
        sentiment for payload in run.providers for sentiment in payload.sentiments if sentiment.brand_id == brand.id
    ]
    all_mentions = [mention for payload in run.providers for mention in payload.mentions if mention.brand_id == brand.id]

    suggestions = list(
        OrderedDict.fromkeys(
            action
            for recommendation in run.recommendations
            if recommendation.brand_id == brand.id
            for action in recommendation.suggested_actions
        )
    )

    mentioned_providers = [item for item in provider_breakdown if item.mentioned]
    context_scores = [item.context_relevance for item in mentioned_providers]
    matched_terms = _dedupe_preserve_order([term for item in provider_breakdown for term in item.matched_terms])
    site_reference_count = sum(item.site_reference_count for item in provider_breakdown)
    site_present = site_reference_count > 0
    rank_priority = {"top": 0, "middle": 1, "low": 2, "not_mentioned": 3}
    overall_rank = (
        min((item.rank for item in mentioned_providers), key=lambda value: rank_priority[value])
        if mentioned_providers
        else "not_mentioned"
    )
    visibility_score = int(round((len(mentioned_providers) / max(len(provider_breakdown), 1)) * 100))
    context_relevance = int(round(sum(context_scores) / len(context_scores))) if context_scores else 0
    why_not_visible = _why_not_visible(
        mentioned=bool(all_mentions),
        visibility_score=visibility_score,
        context_relevance=context_relevance,
        site_present=site_present,
        domain=brand.domain,
        product=brand.products[0] if brand.products else None,
        matched_terms=matched_terms,
        provider_breakdown=provider_breakdown,
    )
    if site_present:
        site_visibility_explanation = f"The official site {brand.domain} appeared directly in {site_reference_count} provider response(s)."
    elif brand.domain:
        site_visibility_explanation = f"The official site {brand.domain} did not appear in the analyzed LLM responses."
    else:
        site_visibility_explanation = "No official site was supplied, so the analysis focused on brand and product visibility only."

    return AnalyzeResponse(
        brand=brand.name,
        brand_id=brand.id,
        product=brand.products[0] if brand.products else None,
        domain=brand.domain,
        query=query,
        run_id=run.run_id,
        mentioned=bool(all_mentions),
        mention_count=len(all_mentions),
        sentiment=_sentiment_label([sentiment.score for sentiment in brand_sentiments]),
        rank=overall_rank,
        visibility_score=visibility_score,
        context_relevance=context_relevance,
        tracked_terms=tracked_terms(brand),
        matched_terms=matched_terms,
        geo_priority=_geo_priority(
            mentioned=bool(all_mentions),
            visibility_score=visibility_score,
            context_relevance=context_relevance,
            site_present=site_present,
            domain=brand.domain,
        ),
        site_present=site_present,
        site_reference_count=site_reference_count,
        site_visibility_explanation=site_visibility_explanation,
        why_not_visible=why_not_visible,
        suggestions=suggestions,
        provider_breakdown=provider_breakdown,
        run=run,
    )
