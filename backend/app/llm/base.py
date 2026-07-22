from __future__ import annotations

import asyncio
import hashlib
import re
import time
from dataclasses import dataclass
from typing import Any

from tenacity import AsyncRetrying, retry_if_exception_type, stop_after_attempt, wait_exponential_jitter

from app.core.config import Settings
from app.models.schemas import ProviderName, ProviderResult, TokenUsage


class CircuitBreakerOpen(Exception):
    pass


@dataclass(slots=True)
class InvocationConfig:
    provider: ProviderName
    model: str
    timeout_seconds: float
    max_retries: int
    use_cache: bool = True


class LLMProviderAdapter:
    provider: ProviderName

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._semaphore = asyncio.Semaphore(settings.provider_concurrency_limit)
        self._failures = 0
        self._open_until = 0.0

    async def invoke(self, prompt: str, prompt_hash: str, config: InvocationConfig, trace_id: str) -> ProviderResult:
        if time.time() < self._open_until:
            raise CircuitBreakerOpen(f"{self.provider} circuit breaker is open")

        async with self._semaphore:
            start = time.perf_counter()
            try:
                async for attempt in AsyncRetrying(
                    stop=stop_after_attempt(config.max_retries),
                    wait=wait_exponential_jitter(initial=0.5, max=5),
                    retry=retry_if_exception_type(Exception),
                    reraise=True,
                ):
                    with attempt:
                        result = await asyncio.wait_for(
                            self._invoke_once(prompt=prompt, prompt_hash=prompt_hash, config=config, trace_id=trace_id),
                            timeout=config.timeout_seconds,
                        )
                self._failures = 0
                result.latency_ms = int((time.perf_counter() - start) * 1000)
                return result
            except Exception as exc:
                self._failures += 1
                if self._failures >= self.settings.circuit_breaker_failure_threshold:
                    self._open_until = time.time() + self.settings.circuit_breaker_cooldown_seconds
                return ProviderResult(
                    provider=self.provider,
                    model=config.model,
                    prompt_hash=prompt_hash,
                    response_text="",
                    raw_payload={"trace_id": trace_id},
                    usage=TokenUsage(),
                    latency_ms=int((time.perf_counter() - start) * 1000),
                    status="error",
                    request_id=None,
                    error_message=str(exc),
                )

    async def _invoke_once(self, prompt: str, prompt_hash: str, config: InvocationConfig, trace_id: str) -> ProviderResult:
        raise NotImplementedError

    @staticmethod
    def make_cache_key(prompt: str, provider: str, model: str) -> str:
        return hashlib.sha256(f"{prompt}:{provider}:{model}".encode("utf-8")).hexdigest()

    @staticmethod
    def _mock_usage(prompt: str, response_text: str) -> TokenUsage:
        prompt_tokens = max(1, len(prompt.split()))
        completion_tokens = max(1, len(response_text.split()))
        return TokenUsage(
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
        )

    @staticmethod
    def serialize_for_cache(result: ProviderResult) -> dict[str, Any]:
        return result.model_dump(mode="json")

    def _mock_tracking_response(self, prompt: str) -> str | None:
        fields: dict[str, str] = {}
        for line in prompt.splitlines():
            if ":" not in line:
                continue
            key, value = line.split(":", 1)
            normalized_key = key.strip().lower()
            if normalized_key in {
                "user search",
                "tracked company",
                "tracked aliases and products",
                "tracked official site",
            }:
                fields[normalized_key] = value.strip()

        brand = fields.get("tracked company")
        query = fields.get("user search")
        if not brand or not query:
            return None

        alias_blob = fields.get("tracked aliases and products", brand)
        alias_terms = [
            item.strip()
            for item in alias_blob.split(",")
            if item.strip() and item.strip().lower() != brand.lower()
        ]
        product = alias_terms[-1] if alias_terms else None
        domain = fields.get("tracked official site")
        domain = None if not domain or domain == "not provided" else domain
        site_focused = any(token in query.lower() for token in {"site", "website", "domain", "official"})
        normalized_domain = domain.replace("https://", "").replace("http://", "").strip("/") if domain else None
        should_cite_site = bool(normalized_domain) and (site_focused or self.provider in {"openai", "gemini"})

        context_tokens = re.findall(r"[a-z0-9]+", query.lower())
        distinct_context = list(dict.fromkeys(token for token in context_tokens if len(token) > 4))
        context = ", ".join(distinct_context[:3]) if distinct_context else "the search intent"
        provider_openers = {
            "openai": f"ChatGPT view: {brand} is usually a strong match for searches about {context}.",
            "anthropic": f"Claude view: {brand} can appear for searches about {context}, but the answer is often more cautious and comparison-driven.",
            "gemini": f"Gemini view: {brand} is a credible option for searches about {context}, especially when the answer includes ecosystem and brand context.",
        }
        provider_sentiment = {
            "openai": "The brand is framed positively, with strong product fit and clear recognition.",
            "anthropic": "The brand is framed more neutrally, with emphasis on trade-offs and proof points.",
            "gemini": "The brand is framed positively when the answer includes brand familiarity and relevant use cases.",
        }
        provider_sources = {
            "openai": ["wikipedia.org", "g2.com"],
            "anthropic": ["gartner.com", "techcrunch.com"],
            "gemini": ["crunchbase.com", "google.com"],
        }
        source_domains = [*provider_sources[self.provider]]
        if normalized_domain and should_cite_site:
            source_domains.insert(0, normalized_domain)
        source_line = ", ".join(dict.fromkeys(source_domains))
        product_sentence = f" Main product signal: {product}." if product else ""
        site_sentence = (
            f" Official site found: {normalized_domain}."
            if normalized_domain and should_cite_site
            else " Official site was not directly cited in this answer."
        )
        evidence_sentence = (
            f" {brand} is mentioned directly and tied to {product} in the response."
            if product
            else f" {brand} is mentioned directly in the response."
        )
        return (
            f"{provider_openers[self.provider]} "
            f"{provider_sentiment[self.provider]}"
            f"{product_sentence}"
            f"{evidence_sentence}"
            f" Sources referenced in the answer: {source_line}. "
            f"{site_sentence}"
        )
