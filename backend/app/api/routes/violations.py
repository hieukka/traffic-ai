from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.rbac import require_roles
from app.db.models import User, Violation
from app.db.session import get_db
from app.schemas.domain import EvidenceOut, ViolationOut, ViolationVerifyRequest
from app.services.audit_service import write_audit_log
from app.services.ws_manager import ws_manager

router = APIRouter(prefix="/api/violations", tags=["violations"])


def serialize_violation(v: Violation) -> ViolationOut:
    return ViolationOut(
        id=v.id,
        code=v.code,
        license_plate=v.license_plate,
        vehicle_type=v.vehicle_type,
        violation_type=v.violation_type,
        camera_id=v.camera_id,
        camera_name=v.camera.name if v.camera else f"CAM-{v.camera_id}",
        location=v.camera.location if v.camera else "N/A",
        timestamp=v.timestamp,
        confidence=v.confidence,
        speed_kmh=v.speed_kmh,
        status=v.status,
        review_notes=v.review_notes,
        requires_manual_check=v.requires_manual_check,
        is_mock=v.is_mock,
        evidence=[EvidenceOut.model_validate(e) for e in v.evidence],
    )


@router.get("", response_model=list[ViolationOut])
def list_violations(
    status: str | None = Query(default=None),
    violation_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ViolationOut]:
    query = db.query(Violation).options(
        joinedload(Violation.camera), joinedload(Violation.evidence)
    )
    if status:
        query = query.filter(Violation.status == status)
    if violation_type:
        query = query.filter(Violation.violation_type == violation_type)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Violation.license_plate.ilike(pattern),
                Violation.code.ilike(pattern),
            )
        )
    rows = query.order_by(Violation.timestamp.desc()).limit(limit).all()
    return [serialize_violation(r) for r in rows]


@router.get("/{violation_id}", response_model=ViolationOut)
def get_violation(
    violation_id: int,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ViolationOut:
    row = (
        db.query(Violation)
        .options(joinedload(Violation.camera), joinedload(Violation.evidence))
        .filter(Violation.id == violation_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy hồ sơ vi phạm")
    return serialize_violation(row)


@router.patch("/{violation_id}/verify", response_model=ViolationOut)
async def verify_violation(
    violation_id: int,
    payload: ViolationVerifyRequest,
    request: Request,
    current_user: User = Depends(require_roles("admin", "operator", "reviewer")),
    db: Session = Depends(get_db),
) -> ViolationOut:
    row = (
        db.query(Violation)
        .options(joinedload(Violation.camera), joinedload(Violation.evidence))
        .filter(Violation.id == violation_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Không tìm thấy hồ sơ vi phạm")

    row.status = payload.status
    row.review_notes = payload.review_notes
    row.reviewed_by = current_user.id
    row.reviewed_at = datetime.now(timezone.utc)
    row.requires_manual_check = payload.status == "pending"
    db.commit()
    db.refresh(row)

    write_audit_log(
        db,
        action="violation.verify",
        resource=f"violation:{row.code}",
        actor=current_user,
        details=f"status={payload.status}",
        ip_address=request.client.host if request.client else None,
    )
    await ws_manager.broadcast(
        "violation_updated",
        "Cập nhật trạng thái vi phạm",
        f"Hồ sơ {row.code} ({row.license_plate}) -> {row.status}.",
        severity="info",
        payload={"violation_id": row.id, "status": row.status},
        is_mock=row.is_mock,
    )
    return serialize_violation(row)
