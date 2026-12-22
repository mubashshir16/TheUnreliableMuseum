from functools import lru_cache
from pathlib import Path
from typing import List, Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Server-side application configuration loaded from environment variables."""

    app_env: str = Field(default="development")
    api_host: str = Field(default="0.0.0.0")
    api_port: int = Field(default=8000)
    cors_origins: str = Field(default="http://localhost:3000")
    frontend_url: str = Field(default="https://the-unreliable-museum.vercel.app")
    cors_origin_regex: str = Field(
        default=r"^https://the-unreliable-museum(?:-[a-z0-9-]+)?\.vercel\.app$"
    )
    max_upload_mb: int = Field(default=25, ge=1, le=100)

    # Supabase credentials (service_role_key stays strictly server-side)
    supabase_url: str = Field(default="")
    next_public_supabase_url: str = Field(default="")
    supabase_anon_key: str = Field(default="")
    supabase_service_role_key: str = Field(default="")
    supabase_jwt_secret: str = Field(default="")

    # Storage bucket names
    covers_bucket: str = Field(default="exhibition-covers")
    evidence_bucket: str = Field(default="exhibition-evidence")
    ai_reconstructions_bucket: str = Field(default="ai-reconstructions")

    # Phase 3: Server-Side Generative AI Provider Configuration
    ai_provider: Literal["gemini", "openai"] = Field(default="gemini")
    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="gemini-3.5-flash")
    gemini_embedding_model: str = Field(default="gemini-embedding-001")
    gemini_image_model: str = Field(default="imagen-3.0-generate-002")

    openai_api_key: str = Field(default="")
    openai_model: str = Field(default="gpt-4o-mini")
    openai_embedding_model: str = Field(default="text-embedding-3-small")
    openai_audio_model: str = Field(default="whisper-1")
    openai_image_model: str = Field(default="gpt-image-1")

    ai_request_timeout_sec: int = Field(default=45, ge=5, le=180)
    ai_max_retries: int = Field(default=2, ge=0, le=5)
    ai_rate_limit_per_min: int = Field(default=20, ge=1, le=200)
    ai_enable_image_generation: bool = Field(default=False)
    embedding_dimensions: int = Field(default=1536)

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(BACKEND_DIR.parent / ".env.local")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def _resolve_supabase_url(self) -> "Settings":
        url = (self.supabase_url or "").strip()
        if (not url or "YOUR_PROJECT_URL" in url) and self.next_public_supabase_url:
            self.supabase_url = self.next_public_supabase_url.strip()
        return self

    @property
    def cors_origin_list(self) -> List[str]:
        origins: List[str] = []
        for raw in self.cors_origins.split(","):
            cleaned = raw.strip().strip('"').strip("'").rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        if self.app_env.strip().lower() != "development":
            prod_front = (self.frontend_url or "").strip().strip('"').strip("'").rstrip("/")
            if prod_front and prod_front not in origins:
                origins.append(prod_front)
        return origins

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def supabase_configured(self) -> bool:
        return bool(
            self.supabase_url
            and "YOUR_PROJECT_URL" not in self.supabase_url
            and self.supabase_service_role_key
        )

    @property
    def active_ai_model(self) -> str:
        return self.gemini_model if self.ai_provider == "gemini" else self.openai_model

    @property
    def active_ai_configured(self) -> bool:
        if self.ai_provider == "gemini":
            return bool(self.gemini_api_key.strip())
        return bool(self.openai_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
