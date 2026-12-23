from typing import Optional

from fastapi import Depends, HTTPException, Query, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.core.security import decode_access_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def resolve_request_token(request: Request, header_token: Optional[str], access_token: Optional[str]) -> Optional[str]:
    """Resolve a bearer token from the header, query string, or preview cookie.

    Preview pages are loaded in an iframe, which cannot send an Authorization
    header. Those read-only routes therefore also accept ``?access_token=``
    or the ``clonex_preview_token`` cookie. All other routes stay header-only.
    """
    if header_token:
        return header_token
    if access_token:
        return access_token
    return request.cookies.get("clonex_preview_token")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: AsyncSession = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    user_id = decode_access_token(token)
    if user_id is None:
        raise credentials_exception

    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if user is None or not user.is_active:
        raise credentials_exception
    return user


async def get_current_user_flexible(
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme_optional),
    access_token: Optional[str] = Query(None),
    session: AsyncSession = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    effective_token = resolve_request_token(request, token, access_token)
    if not effective_token:
        raise credentials_exception
    user_id = decode_access_token(effective_token)
    if user_id is None:
        raise credentials_exception
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if user is None or not user.is_active:
        raise credentials_exception
    return user


async def get_current_active_superuser(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Superuser privileges required",
        )
    return current_user
