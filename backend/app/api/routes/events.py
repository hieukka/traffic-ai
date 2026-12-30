import uuid
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Header, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rbac import require_roles
from app.core.security import decode_access_token
from app.db.models import Camera, Evidence, Notification, User, Violation
from app.db.session import get_db
from app.schemas.domain import AIIngestViolation
from app.services.retention_service import purge_expired_data
from app.services.ws_manager import ws_manager

router = APIRouter(tags=["events"])


@router.websocket("/ws/events")
async def websocket_events(websocket: WebSocket, token: str | None = Query(default=None)) -> None:
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    try:
        decode_access_token(token)
    except ValueError:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)


@router.post("/api/internal/events/violation", status_code=status.HTTP_201_CREATED)
async def ingest_ai_violation(
    payload: AIIngestViolation,
    x_internal_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, str | int]:
    settings = get_settings()
    if x_internal_token != settings.AI_INTERNAL_TOKEN:
        raise HTTPException(status_code=403, detail="Invalid internal service token")

    cam = db.query(Camera).filter(Camera.code == payload.camera_code).first()
    if not cam:
        raise HTTPException(status_code=404, detail=f"Camera {payload.camera_code} not found")

    # Enforce calibration rule: never store speed if camera is uncalibrated.
    safe_speed = payload.speed_kmh if cam.is_calibrated else None

    code = f"VIO-{'MOCK-' if payload.is_mock else ''}{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now(timezone.utc)
    v = Violation(
        code=code,
        license_plate=payload.license_plate,
        vehicle_type=payload.vehicle_type,
        violation_type=payload.violation_type,
        camera_id=cam.id,
        timestamp=now,
        confidence=payload.confidence,
        speed_kmh=safe_speed,
        status="pending",
        requires_manual_check=True,
        is_mock=payload.is_mock,
    )
    db.add(v)
    db.flush()

    expires = now + timedelta(days=settings.DATA_RETENTION_DAYS)
    if payload.evidence_image_path:
        db.add(
            Evidence(
                violation_id=v.id,
                kind="image",
                storage_path=payload.evidence_image_path,
                mime_type="image/jpeg",
                expires_at=expires,
            )
        )
    if payload.evidence_video_path:
        db.add(
            Evidence(
                violation_id=v.id,
                kind="video",
                storage_path=payload.evidence_video_path,
                mime_type="video/mp4",
                expires_at=expires,
            )
        )

    db.add(
        Notification(
            event_type="violation_created",
            title="Vi phạm mới cần xác minh",
            message=f"{payload.license_plate} ({payload.violation_type}) tại {cam.name}",
            severity="critical",
            is_mock=payload.is_mock,
        )
    )
    db.commit()

    await ws_manager.broadcast(
        "violation_created",
        "Vi phạm mới cần xác minh",
        f"{payload.license_plate} ({payload.violation_type}) tại {cam.name}",
        severity="critical",
        payload={"violation_id": v.id, "code": code},
        is_mock=payload.is_mock,
    )
    return {"id": v.id, "code": code}


@router.post("/api/internal/retention/purge")
def run_retention_purge(
    _: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    return purge_expired_data(db)
