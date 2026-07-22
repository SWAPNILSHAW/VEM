from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

TEST_DB = Path("test_vem.db")
TEST_ARCHIVES = Path("test-archives")
BACKEND_ROOT = Path(__file__).resolve().parents[1]

if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("USE_MOCK_PROVIDERS", "true")
os.environ.setdefault("REDIS_URL", "")
os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{TEST_DB.absolute()}")
os.environ.setdefault("RAW_ARCHIVE_DIR", str(TEST_ARCHIVES.absolute()))

if TEST_DB.exists():
    TEST_DB.unlink()
if TEST_ARCHIVES.exists():
    shutil.rmtree(TEST_ARCHIVES)

from app.main import app  # noqa: E402


@pytest.fixture
async def async_client():
    async with app.router.lifespan_context(app):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client
