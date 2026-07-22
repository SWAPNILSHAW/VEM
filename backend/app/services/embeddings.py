from __future__ import annotations

import hashlib
import math
from collections import Counter

from app.core.config import Settings

try:
    from openai import AsyncOpenAI
except ImportError:  # pragma: no cover
    AsyncOpenAI = None  # type: ignore[assignment]


class EmbeddingService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.client = (
            AsyncOpenAI(api_key=settings.openai_api_key)
            if settings.enable_openai_embeddings and settings.openai_api_key and AsyncOpenAI
            else None
        )

    async def embed_text(self, text: str) -> list[float]:
        if self.client is not None:
            response = await self.client.embeddings.create(model=self.settings.openai_embed_model, input=text)
            return list(response.data[0].embedding)
        return self._hash_embedding(text)

    def _hash_embedding(self, text: str) -> list[float]:
        counts = Counter(token.lower().strip(".,!?") for token in text.split() if token.strip())
        vector = [0.0] * self.settings.vector_dimension
        for token, count in counts.items():
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            index = digest[0] % self.settings.vector_dimension
            vector[index] += float(count)
        norm = math.sqrt(sum(value * value for value in vector)) or 1.0
        return [round(value / norm, 6) for value in vector]

