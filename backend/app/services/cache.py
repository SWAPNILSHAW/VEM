from __future__ import annotations

import json
import logging
import time
from typing import Any

from app.core.config import Settings

try:
    from redis.asyncio import Redis
except ImportError:  # pragma: no cover
    Redis = None  # type: ignore[assignment]

logger = logging.getLogger(__name__)


class CacheBackend:
    async def get_json(self, key: str) -> dict[str, Any] | None:
        raise NotImplementedError

    async def set_json(self, key: str, value: dict[str, Any], ttl_seconds: int) -> None:
        raise NotImplementedError


class InMemoryCache(CacheBackend):
    def __init__(self) -> None:
        self._store: dict[str, tuple[float, dict[str, Any]]] = {}

    async def get_json(self, key: str) -> dict[str, Any] | None:
        payload = self._store.get(key)
        if payload is None:
            return None
        expires_at, value = payload
        if expires_at < time.time():
            self._store.pop(key, None)
            return None
        return value

    async def set_json(self, key: str, value: dict[str, Any], ttl_seconds: int) -> None:
        self._store[key] = (time.time() + ttl_seconds, value)


class RedisCache(CacheBackend):
    def __init__(self, redis_url: str) -> None:
        if Redis is None:  # pragma: no cover
            raise RuntimeError("redis is not installed")
        self.client = Redis.from_url(redis_url, decode_responses=True)
        self._fallback = InMemoryCache()
        self._using_fallback = False

    def _switch_to_fallback(self, exc: Exception) -> None:
        if self._using_fallback:
            return
        self._using_fallback = True
        logger.warning("Redis unavailable, falling back to in-memory cache: %s", exc)

    async def get_json(self, key: str) -> dict[str, Any] | None:
        if self._using_fallback:
            return await self._fallback.get_json(key)

        try:
            payload = await self.client.get(key)
        except Exception as exc:
            self._switch_to_fallback(exc)
            return await self._fallback.get_json(key)

        return json.loads(payload) if payload else None

    async def set_json(self, key: str, value: dict[str, Any], ttl_seconds: int) -> None:
        if self._using_fallback:
            await self._fallback.set_json(key, value, ttl_seconds)
            return

        try:
            await self.client.set(key, json.dumps(value), ex=ttl_seconds)
        except Exception as exc:
            self._switch_to_fallback(exc)
            await self._fallback.set_json(key, value, ttl_seconds)


def build_cache_backend(settings: Settings) -> CacheBackend:
    if settings.redis_url and Redis is not None:
        try:
            return RedisCache(settings.redis_url)
        except Exception:
            return InMemoryCache()
    return InMemoryCache()
