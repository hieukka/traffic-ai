import hashlib
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.rbac import require_roles
from app.db.models import Notification, User
from app.db.session import get_db
from app.services.audit_service import write_audit_log
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/videos", tags=["videos"])

UPLOAD_DIR = Path("/tmp/traffic_ai_uploads")
INDEX_FILE = UPLOAD_DIR / "index.json"
ALLOWED_EXTS = {".mp4", ".mov", ".avi", ".mkv", ".webm"}
MIME_MAP = {
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".avi": "video/x-msvideo",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
}
MAX_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB limit for Cloud Run Starter Tier


def _ensure_dir() -> None:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _load_index() -> list[dict[str, Any]]:
    _ensure_dir()
    if not INDEX_FILE.is_file():
        return []
    try:
        return json.loads(INDEX_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


def _save_index(items: list[dict[str, Any]]) -> None:
    _ensure_dir()
    INDEX_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")


@router.get("")
def list_videos(_: User = Depends(get_current_user)) -> list[dict[str, Any]]:
    items = _load_index()
    # Return newest first
    return sorted(items, key=lambda x: x.get("uploaded_at", ""), reverse=True)


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_video(
    request: Request,
    file: UploadFile = File(...),
    camera_code: str = Form(default="CAM-Q1-01"),
    notes: str = Form(default=""),
    current_user: User = Depends(require_roles("admin", "operator", "reviewer")),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    _ensure_dir()
    original_name = Path(file.filename or "video.mp4").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Định dạng không hỗ trợ ({ext}). Chỉ chấp nhận: {', '.join(sorted(ALLOWED_EXTS))}",
        )

    video_id = uuid.uuid4().hex[:12]
    safe_filename = f"{video_id}{ext}"
    dest = UPLOAD_DIR / safe_filename

    hasher = hashlib.sha256()
    total_bytes = 0
    try:
        with dest.open("wb") as out:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > MAX_SIZE_BYTES:
                    out.close()
                    dest.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail="Video vượt quá giới hạn 50 MB trên Cloud Run Starter Tier.",
                    )
                hasher.update(chunk)
                out.write(chunk)
    finally:
        await file.close()

    if total_bytes == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="File video rỗng.")

    settings = get_settings()
    is_mock = settings.AI_MOCK_MODE
    record: dict[str, Any] = {
        "id": video_id,
        "original_name": original_name,
        "stored_name": safe_filename,
        "mime_type": MIME_MAP.get(ext, "video/mp4"),
        "size_bytes": total_bytes,
        "sha256": hasher.hexdigest()[:16],
        "camera_code": camera_code.strip() or "CAM-Q1-01",
        "notes": notes.strip(),
        "uploaded_by": current_user.email,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "status": "queued_mock" if is_mock else "queued",
        "is_mock": is_mock,
        "stream_url": f"/api/videos/{video_id}/stream",
        "message": (
            "Đã tải video thành công. Cloud Run Starter Tier đang ở AI_MOCK_MODE=true nên chưa chạy suy luận YOLO tự động; video đã sẵn sàng xem lại và đưa vào worker ai_server."
            if is_mock
            else "Đã tải video thành công và đưa vào hàng đợi phân tích AI."
        ),
    }

    items = _load_index()
    items.append(record)
    _save_index(items)

    write_audit_log(
        db,
        action="video.upload",
        resource=f"video:{video_id}",
        actor=current_user,
        details=f"name={original_name}, size={total_bytes}, cam={record['camera_code']}",
        ip_address=request.client.host if request.client else None,
    )
    db.add(
        Notification(
            event_type="video_uploaded",
            title="Video giao thông mới đã tải lên",
            message=f"{original_name} ({record['camera_code']}) đã sẵn sàng xem lại.",
            severity="info",
            is_mock=is_mock,
        )
    )
    db.commit()

    await ws_manager.broadcast(
        "video_uploaded",
        "Video mới đã tải lên",
        f"{original_name} ({record['camera_code']})",
        severity="info",
        payload={"video_id": video_id, "camera_code": record["camera_code"]},
        is_mock=is_mock,
    )
    return record


@router.get("/{video_id}/stream")
def stream_video(video_id: str) -> FileResponse:
    items = _load_index()
    match = next((x for x in items if x.get("id") == video_id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Không tìm thấy video")
    path = (UPLOAD_DIR / match["stored_name"]).resolve()
    if not path.is_file() or not str(path).startswith(str(UPLOAD_DIR.resolve())):
        raise HTTPException(status_code=404, detail="File video không còn tồn tại trên máy chủ")
    return FileResponse(str(path), media_type=match.get("mime_type", "video/mp4"))


@router.delete("/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_video(
    video_id: str,
    request: Request,
    current_user: User = Depends(require_roles("admin", "operator")),
    db: Session = Depends(get_db),
) -> None:
    items = _load_index()
    match = next((x for x in items if x.get("id") == video_id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Không tìm thấy video")
    path = (UPLOAD_DIR / match["stored_name"]).resolve()
    if path.is_file() and str(path).startswith(str(UPLOAD_DIR.resolve())):
        path.unlink(missing_ok=True)
    _save_index([x for x in items if x.get("id") != video_id])
    write_audit_log(
        db,
        action="video.delete",
        resource=f"video:{video_id}",
        actor=current_user,
        ip_address=request.client.host if request.client else None,
    )
