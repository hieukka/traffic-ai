from pydantic_settings import BaseSettings, SettingsConfigDict


class AIConfig(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    AI_MOCK_MODE: bool = True
    YOLO_MODEL_PATH: str = "yolov8n.pt"
    DETECTION_CONF_THRESHOLD: float = 0.45
    RED_LIGHT_STABLE_FRAMES: int = 4
    BACKEND_URL: str = "http://localhost:8000"
    AI_INTERNAL_TOKEN: str = "dev-internal-ai-token"
    EVIDENCE_DIR: str = "./evidence_output"
    SPEED_LIMIT_KMH: float = 60.0
