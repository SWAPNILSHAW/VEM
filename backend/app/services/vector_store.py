from __future__ import annotations

import math
from typing import Any

from app.core.config import Settings

try:
    from pinecone import Pinecone
except ImportError:  # pragma: no cover
    Pinecone = None  # type: ignore[assignment]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    numerator = sum(x * y for x, y in zip(a, b, strict=False))
    a_norm = math.sqrt(sum(x * x for x in a)) or 1.0
    b_norm = math.sqrt(sum(y * y for y in b)) or 1.0
    return numerator / (a_norm * b_norm)


class VectorStore:
    async def upsert(self, vector_id: str, values: list[float], metadata: dict[str, Any]) -> None:
        raise NotImplementedError

    async def query(self, values: list[float], top_k: int = 5, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        raise NotImplementedError


class InMemoryVectorStore(VectorStore):
    def __init__(self) -> None:
        self._vectors: dict[str, tuple[list[float], dict[str, Any]]] = {}

    async def upsert(self, vector_id: str, values: list[float], metadata: dict[str, Any]) -> None:
        self._vectors[vector_id] = (values, metadata)

    async def query(self, values: list[float], top_k: int = 5, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        matches: list[dict[str, Any]] = []
        for vector_id, (candidate, metadata) in self._vectors.items():
            if filters and any(metadata.get(key) != expected for key, expected in filters.items()):
                continue
            matches.append(
                {
                    "id": vector_id,
                    "score": cosine_similarity(values, candidate),
                    "metadata": metadata,
                }
            )
        matches.sort(key=lambda item: item["score"], reverse=True)
        return matches[:top_k]


class PineconeVectorStore(VectorStore):
    def __init__(self, settings: Settings) -> None:
        if Pinecone is None:  # pragma: no cover
            raise RuntimeError("pinecone package is not installed")
        client = Pinecone(api_key=settings.pinecone_api_key)
        self.index = client.Index(settings.pinecone_index)

    async def upsert(self, vector_id: str, values: list[float], metadata: dict[str, Any]) -> None:
        self.index.upsert(vectors=[{"id": vector_id, "values": values, "metadata": metadata}])

    async def query(self, values: list[float], top_k: int = 5, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        response = self.index.query(vector=values, top_k=top_k, include_metadata=True, filter=filters)
        return [match.to_dict() if hasattr(match, "to_dict") else match for match in response.matches]


def build_vector_store(settings: Settings) -> VectorStore:
    if settings.enable_pinecone and settings.pinecone_api_key and Pinecone is not None:
        try:
            return PineconeVectorStore(settings)
        except Exception:
            return InMemoryVectorStore()
    return InMemoryVectorStore()

