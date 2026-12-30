from collections.abc import Callable
from fastapi import Depends, HTTPException, status

from app.api.deps import get_current_user
from app.db.models import User


def require_roles(*allowed_roles: str) -> Callable[..., User]:
    def dependency(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name if current_user.role else ""
        if role_name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission denied. Required roles: {', '.join(allowed_roles)}",
            )
        return current_user

    return dependency
