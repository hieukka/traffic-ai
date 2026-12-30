from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CameraStreamOut(BaseModel):
    id: int
    protocol: str
    masked_source_url: str
    hls_url: str | None = None
    webrtc_url: str | None = None
    codec: str
    resolution: str
    fps: int


class CameraOut(BaseModel):
    id: int
    code: str
    name: str
    location: str
    zone: str
    latitude: float
    longitude: float
    status: str
    is_calibrated: bool
    meters_per_pixel: float | None = None
    ai_enabled: bool
    is_mock: bool
    last_heartbeat: datetime | None = None
    stream: CameraStreamOut | None = None


class CameraCreate(BaseModel):
    code: str = Field(min_length=2, max_length=64)
    name: str = Field(min_length=2, max_length=160)
    location: str = Field(min_length=2, max_length=255)
    zone: str = Field(default="Trung tâm", max_length=100)
    latitude: float = Field(default=10.7769, ge=-90, le=90)
    longitude: float = Field(default=106.7009, ge=-180, le=180)
    rtsp_url: str = Field(min_length=5, max_length=512)
    ai_enabled: bool = True
    is_calibrated: bool = False
    meters_per_pixel: float | None = Field(default=None, gt=0)


class CameraUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    location: str | None = Field(default=None, min_length=2, max_length=255)
    zone: str | None = Field(default=None, max_length=100)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    status: Literal["online", "offline", "degraded"] | None = None
    rtsp_url: str | None = None
    ai_enabled: bool | None = None
    is_calibrated: bool | None = None
    meters_per_pixel: float | None = Field(default=None, gt=0)


class EvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    storage_path: str
    mime_type: str
    sha256_hash: str | None = None
    expires_at: datetime | None = None


class ViolationOut(BaseModel):
    id: int
    code: str
    license_plate: str
    vehicle_type: str
    violation_type: str
    camera_id: int
    camera_name: str
    location: str
    timestamp: datetime
    confidence: float
    speed_kmh: float | None = None
    status: str
    review_notes: str | None = None
    requires_manual_check: bool
    is_mock: bool
    evidence: list[EvidenceOut] = []


class ViolationVerifyRequest(BaseModel):
    status: Literal["pending", "verified", "rejected", "processed"]
    review_notes: str | None = Field(default=None, max_length=1000)


class AIIngestViolation(BaseModel):
    camera_code: str
    license_plate: str
    vehicle_type: str
    violation_type: Literal["red_light", "wrong_lane", "wrong_way", "stop_line", "no_helmet", "speeding"]
    confidence: float = Field(ge=0.0, le=1.0)
    speed_kmh: float | None = None
    evidence_image_path: str | None = None
    evidence_video_path: str | None = None
    is_mock: bool = False


class DashboardActivity(BaseModel):
    id: str
    message: str
    severity: Literal["info", "warning", "critical"]
    timestamp: datetime
    is_mock: bool


class DashboardSummary(BaseModel):
    total_cameras: int
    online_cameras: int
    offline_cameras: int
    vehicles_detected_today: int
    violations_today: int
    pending_violations: int
    ai_mode: Literal["mock", "live"]
    violations_by_type: list[dict[str, str | int]]
    traffic_volume_series: list[dict[str, str | int]]
    recent_ai_activities: list[DashboardActivity]
    recent_events: list[ViolationOut]


class AnalyticsResponse(BaseModel):
    period_days: int
    total_violations: int
    by_status: dict[str, int]
    by_zone: list[dict[str, str | int]]
    by_hour: list[dict[str, str | int]]
    ai_mode: Literal["mock", "live"]
