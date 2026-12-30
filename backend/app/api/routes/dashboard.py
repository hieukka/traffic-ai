from collections import Counter
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.api.routes.violations import serialize_violation
from app.core.config import get_settings
from app.db.models import Camera, Notification, User, VehicleDetection, Violation
from app.db.session import get_db
from app.schemas.domain import DashboardActivity, DashboardSummary

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardSummary)
def get_dashboard(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummary:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    day_start = now - timedelta(hours=24)

    cameras = db.query(Camera).all()
    total_cameras = len(cameras)
    online_cameras = sum(1 for c in cameras if c.status == "online")
    offline_cameras = sum(1 for c in cameras if c.status == "offline")

    recent_violations = (
        db.query(Violation)
        .options(joinedload(Violation.camera), joinedload(Violation.evidence))
        .order_by(Violation.timestamp.desc())
        .limit(8)
        .all()
    )
    all_violations = db.query(Violation).all()
    pending_count = sum(1 for v in all_violations if v.status == "pending")
    violations_today = sum(1 for v in all_violations if v.timestamp.replace(tzinfo=timezone.utc) >= day_start)

    detections = db.query(VehicleDetection).filter(VehicleDetection.detected_at >= day_start).all()
    vehicles_detected_today = len(detections)

    type_counts = Counter(v.violation_type for v in all_violations)
    violations_by_type = [
        {"label": k, "count": int(v)} for k, v in type_counts.most_common()
    ]

    hour_buckets: dict[str, int] = {}
    for h in range(7, -1, -1):
        label = (now - timedelta(hours=h)).strftime("%H:00")
        hour_buckets[label] = 0
    for d in detections:
        label = d.detected_at.replace(tzinfo=timezone.utc).strftime("%H:00")
        if label in hour_buckets:
            hour_buckets[label] += 1
    traffic_volume_series = [{"hour": k, "count": v} for k, v in hour_buckets.items()]

    notifs = db.query(Notification).order_by(Notification.created_at.desc()).limit(6).all()
    activities = [
        DashboardActivity(
            id=str(n.id),
            message=n.message,
            severity=n.severity if n.severity in ("info", "warning", "critical") else "info",
            timestamp=n.created_at,
            is_mock=n.is_mock,
        )
        for n in notifs
    ]

    return DashboardSummary(
        total_cameras=total_cameras,
        online_cameras=online_cameras,
        offline_cameras=offline_cameras,
        vehicles_detected_today=vehicles_detected_today,
        violations_today=violations_today,
        pending_violations=pending_count,
        ai_mode="mock" if settings.AI_MOCK_MODE else "live",
        violations_by_type=violations_by_type,
        traffic_volume_series=traffic_volume_series,
        recent_ai_activities=activities,
        recent_events=[serialize_violation(v) for v in recent_violations],
    )
