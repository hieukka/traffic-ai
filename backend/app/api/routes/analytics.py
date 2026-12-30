from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.models import Camera, User, VehicleDetection, Violation
from app.db.session import get_db
from app.schemas.domain import AnalyticsResponse

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsResponse)
def get_analytics(
    days: int = Query(default=7, ge=1, le=90),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsResponse:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)

    violations = (
        db.query(Violation)
        .options(joinedload(Violation.camera))
        .filter(Violation.timestamp >= cutoff)
        .all()
    )
    cameras = db.query(Camera).all()
    detections = db.query(VehicleDetection).filter(VehicleDetection.detected_at >= cutoff).all()

    by_status = dict(Counter(v.status for v in violations))

    zone_stats: dict[str, dict[str, int]] = defaultdict(
        lambda: {"count": 0, "online_cameras": 0, "total_cameras": 0}
    )
    for c in cameras:
        zone_stats[c.zone]["total_cameras"] += 1
        if c.status == "online":
            zone_stats[c.zone]["online_cameras"] += 1
    for v in violations:
        zone_name = v.camera.zone if v.camera else "Khác"
        zone_stats[zone_name]["count"] += 1

    by_zone = [
        {"zone": zone, **stats} for zone, stats in sorted(zone_stats.items())
    ]

    hour_v = Counter(v.timestamp.replace(tzinfo=timezone.utc).strftime("%H:00") for v in violations)
    hour_d = Counter(d.detected_at.replace(tzinfo=timezone.utc).strftime("%H:00") for d in detections)
    by_hour = [
        {"hour": f"{h:02d}:00", "violations": hour_v.get(f"{h:02d}:00", 0), "vehicles": hour_d.get(f"{h:02d}:00", 0)}
        for h in range(0, 24, 3)
    ]

    return AnalyticsResponse(
        period_days=days,
        total_violations=len(violations),
        by_status=by_status,
        by_zone=by_zone,
        by_hour=by_hour,
        ai_mode="mock" if settings.AI_MOCK_MODE else "live",
    )
