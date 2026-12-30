from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.rbac import require_roles
from app.core.security import decrypt_rtsp_url, encrypt_rtsp_url, mask_rtsp_url
from app.db.models import Camera, CameraStream, User
from app.db.session import get_db
from app.schemas.domain import CameraCreate, CameraOut, CameraStreamOut, CameraUpdate
from app.services.audit_service import write_audit_log
from app.services.stream_service import build_hls_url, build_webrtc_url
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/cameras", tags=["cameras"])


def serialize_camera(cam: Camera) -> CameraOut:
    stream_out = None
    if cam.stream:
        try:
            raw = decrypt_rtsp_url(cam.stream.encrypted_source_url)
            masked = mask_rtsp_url(raw)
        except Exception:
            masked = "rtsp://***"
        stream_out = CameraStreamOut(
            id=cam.stream.id,
            protocol=cam.stream.protocol,
            masked_source_url=masked,
            hls_url=cam.stream.hls_url,
            webrtc_url=cam.stream.webrtc_url,
            codec=cam.stream.codec,
            resolution=cam.stream.resolution,
            fps=cam.stream.fps,
        )
    return CameraOut(
        id=cam.id,
        code=cam.code,
        name=cam.name,
        location=cam.location,
        zone=cam.zone,
        latitude=cam.latitude,
        longitude=cam.longitude,
        status=cam.status,
        is_calibrated=cam.is_calibrated,
        meters_per_pixel=cam.meters_per_pixel,
        ai_enabled=cam.ai_enabled,
        is_mock=cam.is_mock,
        last_heartbeat=cam.last_heartbeat,
        stream=stream_out,
    )


@router.get("", response_model=list[CameraOut])
def list_cameras(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CameraOut]:
    cams = db.query(Camera).options(joinedload(Camera.stream)).order_by(Camera.id.asc()).all()
    return [serialize_camera(c) for c in cams]


@router.post("", response_model=CameraOut, status_code=status.HTTP_201_CREATED)
async def create_camera(
    payload: CameraCreate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "operator")),
    db: Session = Depends(get_db),
) -> CameraOut:
    if db.query(Camera).filter(Camera.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Mã camera đã tồn tại")

    cam = Camera(
        code=payload.code,
        name=payload.name,
        location=payload.location,
        zone=payload.zone,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status="online",
        is_calibrated=payload.is_calibrated,
        meters_per_pixel=payload.meters_per_pixel,
        ai_enabled=payload.ai_enabled,
        is_mock=False,
        last_heartbeat=datetime.now(timezone.utc),
    )
    db.add(cam)
    db.flush()

    protocol = "http" if payload.rtsp_url.lower().startswith("http") else "rtsp"
    db.add(
        CameraStream(
            camera_id=cam.id,
            protocol=protocol,
            encrypted_source_url=encrypt_rtsp_url(payload.rtsp_url),
            hls_url=build_hls_url(cam.code),
            webrtc_url=build_webrtc_url(cam.code),
        )
    )
    db.commit()
    db.refresh(cam)

    write_audit_log(
        db,
        action="camera.create",
        resource=f"camera:{cam.code}",
        actor=current_user,
        ip_address=request.client.host if request.client else None,
    )
    await ws_manager.broadcast(
        "camera_online",
        "Camera mới được thêm",
        f"{cam.code} - {cam.name} đã được đăng ký.",
        severity="info",
        payload={"camera_id": cam.id, "code": cam.code},
    )
    return serialize_camera(cam)


@router.put("/{camera_id}", response_model=CameraOut)
async def update_camera(
    camera_id: int,
    payload: CameraUpdate,
    request: Request,
    current_user: User = Depends(require_roles("admin", "operator")),
    db: Session = Depends(get_db),
) -> CameraOut:
    cam = db.query(Camera).options(joinedload(Camera.stream)).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Không tìm thấy camera")

    prev_status = cam.status
    data = payload.model_dump(exclude_unset=True)
    rtsp_url = data.pop("rtsp_url", None)

    for key, value in data.items():
        setattr(cam, key, value)

    if rtsp_url and cam.stream:
        cam.stream.encrypted_source_url = encrypt_rtsp_url(rtsp_url)
        cam.stream.protocol = "http" if rtsp_url.lower().startswith("http") else "rtsp"

    db.commit()
    db.refresh(cam)

    write_audit_log(
        db,
        action="camera.update",
        resource=f"camera:{cam.code}",
        actor=current_user,
        ip_address=request.client.host if request.client else None,
    )

    if prev_status != cam.status and cam.status in ("offline", "online"):
        await ws_manager.broadcast(
            "camera_offline" if cam.status == "offline" else "camera_online",
            f"Camera {cam.status}",
            f"{cam.code} ({cam.name}) chuyển sang trạng thái {cam.status}.",
            severity="warning" if cam.status == "offline" else "info",
            payload={"camera_id": cam.id, "code": cam.code},
        )
    return serialize_camera(cam)


@router.delete("/{camera_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_camera(
    camera_id: int,
    request: Request,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> None:
    cam = db.query(Camera).filter(Camera.id == camera_id).first()
    if not cam:
        raise HTTPException(status_code=404, detail="Không tìm thấy camera")
    code = cam.code
    db.delete(cam)
    db.commit()
    write_audit_log(
        db,
        action="camera.delete",
        resource=f"camera:{code}",
        actor=current_user,
        ip_address=request.client.host if request.client else None,
    )
