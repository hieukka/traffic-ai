from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user
from app.core.security import create_access_token, verify_password
from app.db.models import User
from app.db.session import get_db
from app.schemas.domain import LoginRequest, LoginResponse, UserOut
from app.services.audit_service import write_audit_log

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role.name if user.role else "viewer",
        is_active=user.is_active,
    )


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == payload.email.lower())
        .first()
    )
    if not user or not user.is_active or not verify_password(payload.password, user.hashed_password):
        write_audit_log(
            db,
            action="auth.login_failed",
            resource="auth",
            actor_email=payload.email.lower(),
            ip_address=request.client.host if request.client else None,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không đúng",
        )

    role_name = user.role.name if user.role else "viewer"
    token = create_access_token(subject=user.email, role=role_name, user_id=user.id)
    write_audit_log(
        db,
        action="auth.login_success",
        resource="auth",
        actor=user,
        ip_address=request.client.host if request.client else None,
    )
    return LoginResponse(access_token=token, user=_to_user_out(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return _to_user_out(current_user)
