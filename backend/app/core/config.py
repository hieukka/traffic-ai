from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "sqlite:///./traffic_ai.db"

    JWT_SECRET_KEY: str = "dev-only-change-in-production-32bytes-min"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480

    RTSP_ENCRYPTION_KEY: str = ""

    AI_MOCK_MODE: bool = True
    AI_INTERNAL_TOKEN: str = "dev-internal-ai-token"
    SEED_DEMO: bool = True
    DATA_RETENTION_DAYS: int = 30

    HLS_BASE_URL: str = "http://localhost:8888"
    WEBRTC_BASE_URL: str = "http://localhost:8889"
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:8081,http://localhost:19006"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
