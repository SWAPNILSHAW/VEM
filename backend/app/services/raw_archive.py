from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

from app.core.config import Settings


class RawArchiveService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.base_dir = Path(settings.raw_archive_dir).expanduser().resolve()

    async def archive(self, run_id: str, provider: str, payload: dict[str, Any]) -> str | None:
        if not self.settings.enable_raw_archives:
            return None

        path = self.base_dir / run_id / f"{provider}.json"
        await asyncio.to_thread(path.parent.mkdir, parents=True, exist_ok=True)
        await asyncio.to_thread(path.write_text, json.dumps(payload, indent=2, sort_keys=True, default=str), "utf-8")
        return str(path)
