from __future__ import annotations

import uuid

from app.llm.base import InvocationConfig, LLMProviderAdapter
from app.models.schemas import ProviderResult

try:
    from openai import AsyncOpenAI
except ImportError:  # pragma: no cover
    AsyncOpenAI = None  # type: ignore[assignment]


class OpenAIAdapter(LLMProviderAdapter):
    provider = "openai"

    def __init__(self, settings) -> None:
        super().__init__(settings)
        self.client = AsyncOpenAI(api_key=settings.openai_api_key) if AsyncOpenAI and settings.openai_api_key else None

    async def _invoke_once(self, prompt: str, prompt_hash: str, config: InvocationConfig, trace_id: str) -> ProviderResult:
        if self.settings.use_mock_providers or self.client is None:
            response_text = self._mock_tracking_response(prompt) or (
                "OpenAI analysis: ChatGPT and GPT-4 are frequently mentioned for enterprise copilots, "
                "while Microsoft Copilot appears in workflow productivity comparisons."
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

        response = await self.client.responses.create(model=config.model, input=prompt)
        response_text = getattr(response, "output_text", "") or ""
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
                "total_tokens": getattr(usage, "total_tokens", 0) if usage else 0,
            },
            latency_ms=0,
            status="success",
            request_id=getattr(response, "id", None),
        )
