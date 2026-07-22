from __future__ import annotations

import uuid

from app.llm.base import InvocationConfig, LLMProviderAdapter
from app.models.schemas import ProviderResult

try:
    from google import genai
except ImportError:  # pragma: no cover
    genai = None  # type: ignore[assignment]


class GeminiAdapter(LLMProviderAdapter):
    provider = "gemini"

    def __init__(self, settings) -> None:
        super().__init__(settings)
        api_key = settings.gemini_api_key or settings.google_api_key
        self.client = genai.Client(api_key=api_key) if genai and api_key else None

    async def _invoke_once(self, prompt: str, prompt_hash: str, config: InvocationConfig, trace_id: str) -> ProviderResult:
        if self.settings.use_mock_providers or self.client is None:
            response_text = self._mock_tracking_response(prompt) or (
                "Gemini analysis: Google and Gemini show up in multimodal and ecosystem discussions, while OpenAI and "
                "Anthropic are treated as close rivals for premium AI assistant demand."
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

        response = await self.client.aio.models.generate_content(model=config.model, contents=prompt)
        raw_payload = response.model_dump() if hasattr(response, "model_dump") else {}
        return ProviderResult(
            provider=self.provider,
            model=config.model,
            prompt_hash=prompt_hash,
            response_text=getattr(response, "text", ""),
            raw_payload=raw_payload,
            usage=self._mock_usage(prompt, getattr(response, "text", "")),
            latency_ms=0,
            status="success",
            request_id=raw_payload.get("response_id"),
        )
