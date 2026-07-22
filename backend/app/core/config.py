from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "VEM Pro"
    app_env: Literal["development", "staging", "production"] = "development"
    frontend_origin: str = "http://localhost:5173"
    database_url: str = "sqlite+aiosqlite:///./vem.db"
    redis_url: str = "redis://localhost:6379/0"
    s3_bucket: str = "vem-raw-results"

    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    google_api_key: str | None = None
    gemini_api_key: str | None = None
    pinecone_api_key: str | None = None
    pinecone_index: str = "vem-responses"

    use_mock_providers: bool = True
    enable_hf_models: bool = False
    enable_pinecone: bool = False
    enable_openai_embeddings: bool = False
    request_cache_ttl_seconds: int = 1800
    enable_raw_archives: bool = True
    raw_archive_dir: str = "./data/raw-results"

    openai_chat_model: str = "gpt-4.1-mini"
    openai_embed_model: str = "text-embedding-3-small"
    anthropic_model: str = "claude-3-5-sonnet-latest"
    gemini_model: str = "gemini-2.5-flash"
    hf_ner_model: str = "dslim/bert-base-NER"
    hf_sentiment_model: str = "distilbert/distilbert-base-uncased-finetuned-sst-2-english"

    provider_timeout_seconds: float = 20.0
    provider_max_retries: int = 3
    provider_concurrency_limit: int = 4
    circuit_breaker_cooldown_seconds: int = 120
    circuit_breaker_failure_threshold: int = 3
    prompt_set_concurrency_limit: int = 4

    vector_dimension: int = 64
    prompt_set_default_limit: int = 5

    default_brands: list[dict[str, str | list[str] | None]] = Field(
        default_factory=lambda: [
            {
                "id": "openai",
                "name": "OpenAI",
                "aliases": ["ChatGPT", "GPT-4", "GPT-4o", "OpenAI"],
                "products": ["ChatGPT", "OpenAI API"],
                "competitors": ["Anthropic", "Google"],
                "ticker": None,
                "domain": "openai.com",
                "description": "AI research and product company.",
            },
            {
                "id": "anthropic",
                "name": "Anthropic",
                "aliases": ["Claude", "Anthropic"],
                "products": ["Claude"],
                "competitors": ["OpenAI", "Google"],
                "ticker": None,
                "domain": "anthropic.com",
                "description": "AI assistant company focused on Claude.",
            },
            {
                "id": "google",
                "name": "Google",
                "aliases": ["Google", "Gemini", "Alphabet"],
                "products": ["Gemini", "Google AI"],
                "competitors": ["OpenAI", "Anthropic"],
                "ticker": "GOOGL",
                "domain": "google.com",
                "description": "Search and AI products under Alphabet.",
            },
            {
                "id": "microsoft",
                "name": "Microsoft",
                "aliases": ["Microsoft", "Copilot", "Azure OpenAI"],
                "products": ["Copilot", "Azure OpenAI"],
                "competitors": ["Google", "OpenAI"],
                "ticker": "MSFT",
                "domain": "microsoft.com",
                "description": "Cloud and productivity platform company.",
            },
        ]
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
