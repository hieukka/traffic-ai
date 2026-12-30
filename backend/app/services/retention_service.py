from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import AuditLog, Evidence, VehicleDetection


def purge_expired_data(db: Session) -> dict[str, int]:
    """Delete expired evidence rows and old detections per DATA_RETENTION_DAYS."""
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=get_settings().DATA_RETENTION_DAYS)

    deleted_evidence = (
        db.query(Evidence)
        .filter(Evidence.expires_at.isnot(None), Evidence.expires_at < now)
        .delete(synchronize_session=False)
    )
    deleted_detections = (
        db.query(VehicleDetection)
        .filter(VehicleDetection.detected_at < cutoff)
        .delete(synchronize_session=False)
    )
    deleted_audits = (
        db.query(AuditLog)
        .filter(AuditLog.created_at < cutoff - timedelta(days=60))
        .delete(synchronize_session=False)
    )
    db.commit()
    return {
        "deleted_evidence": deleted_evidence,
        "deleted_detections": deleted_detections,
        "deleted_audits": deleted_audits,
    }
