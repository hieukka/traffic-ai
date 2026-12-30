from sqlalchemy.orm import Session
from app.db.models import AuditLog, User


def write_audit_log(
    db: Session,
    action: str,
    resource: str,
    actor: User | None = None,
    actor_email: str | None = None,
    details: str | None = None,
    ip_address: str | None = None,
) -> None:
    db.add(
        AuditLog(
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else actor_email,
            action=action,
            resource=resource,
            details=details,
            ip_address=ip_address,
        )
    )
    db.commit()
