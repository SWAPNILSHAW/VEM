from __future__ import annotations

from app.services import cache as cache_module


async def test_redis_cache_falls_back_to_memory_when_redis_is_unavailable(monkeypatch):
    class FailingRedisClient:
        def __init__(self) -> None:
            self.set_calls = 0
            self.get_calls = 0

        async def get(self, key: str):  # pragma: no cover - should not be hit after fallback
            self.get_calls += 1
            raise ConnectionError("Connection refused")

        async def set(self, key: str, value: str, ex: int) -> None:
            self.set_calls += 1
            raise ConnectionError("Connection refused")

    client = FailingRedisClient()

    class DummyRedis:
        @staticmethod
        def from_url(*args, **kwargs):
            return client

    monkeypatch.setattr(cache_module, "Redis", DummyRedis)

    cache = cache_module.RedisCache("redis://localhost:6379/0")
    await cache.set_json("run:1", {"status": "ok"}, ttl_seconds=30)

    assert await cache.get_json("run:1") == {"status": "ok"}
    assert client.set_calls == 1
    assert client.get_calls == 0
