from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.core.runtime import build_shared_runtime
from app.db.session import SessionLocal, init_db
from app.models.schemas import BrandProfile
from app.vem.storage import Repository

settings = get_settings()


def _allowed_frontend_origins() -> list[str]:
    origins = {settings.frontend_origin}
    if "localhost" in settings.frontend_origin:
        origins.add(settings.frontend_origin.replace("localhost", "127.0.0.1"))
    if "127.0.0.1" in settings.frontend_origin:
        origins.add(settings.frontend_origin.replace("127.0.0.1", "localhost"))
    return sorted(origins)


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    await init_db()

    async with SessionLocal() as session:
        repository = Repository(session)
        await repository.seed_defaults([BrandProfile.model_validate(item) for item in settings.default_brands])

    app.state.runtime = build_shared_runtime(settings)
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_frontend_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
