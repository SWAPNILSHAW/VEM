from __future__ import annotations

import uuid

from app.llm.base import InvocationConfig, LLMProviderAdapter
from app.models.schemas import ProviderResult

try:
    from anthropic import AsyncAnthropic
except ImportError:  # pragma: no cover
    AsyncAnthropic = None  # type: ignore[assignment]


class AnthropicAdapter(LLMProviderAdapter):
    provider = "anthropic"

    def __init__(self, settings) -> None:
        super().__init__(settings)
        self.client = AsyncAnthropic(api_key=settings.anthropic_api_key) if AsyncAnthropic and settings.anthropic_api_key else None

    async def _invoke_once(self, prompt: str, prompt_hash: str, config: InvocationConfig, trace_id: str) -> ProviderResult:
        if self.settings.use_mock_providers or self.client is None:
            response_text = self._mock_tracking_response(prompt) or (
                "Anthropic analysis: Claude is described as strong on long-form reasoning, with OpenAI and Gemini "
                "appearing as benchmark competitors in safety and enterprise narratives."
            )
            return ProviderResult(
                provider=self.provider,
                model=config.model,
                prompt_hash=prompt_hash,
                response_text=response_text,
                raw_payload={"trace_id": trace_id, "mode": "mock"},
                usage=self._mock_usage(prompt, response_text),
                latency_ms=0,
                status="success",
                request_id=str(uuid.uuid4()),
            )

        response = await self.client.messages.create(
            model=config.model,
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )
        response_text = "\n".join(block.text for block in response.content if getattr(block, "type", "") == "text")
        usage = getattr(response, "usage", None)
        return ProviderResult(
            provider=self.provider,
            model=config.model,
            prompt_hash=prompt_hash,
            response_text=response_text,
            raw_payload=response.model_dump() if hasattr(response, "model_dump") else {},
            usage={
                "prompt_tokens": getattr(usage, "input_tokens", 0) if usage else 0,
                "completion_tokens": getattr(usage, "output_tokens", 0) if usage else 0,
                "total_tokens": (getattr(usage, "input_tokens", 0) + getattr(usage, "output_tokens", 0)) if usage else 0,
            },
            latency_ms=0,
            status="success",
            request_id=getattr(response, "id", None),
        )
