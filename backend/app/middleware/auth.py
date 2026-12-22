from functools import lru_cache
from typing import Iterable, Optional

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.errors import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.supabase_client import get_supabase_admin

bearer_scheme = HTTPBearer(auto_error=False)


@lru_cache
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, cache_keys=True)


class AuthenticatedUser(BaseModel):
    id: str
    email: str = ""
    full_name: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    default_role: str = "visitor"


def _user_from_claims(payload: dict) -> AuthenticatedUser:
    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Invalid token subject.")
    meta = payload.get("user_metadata") or {}
    return AuthenticatedUser(
        id=str(user_id),
        email=payload.get("email", ""),
        full_name=meta.get("full_name") or meta.get("name"),
        display_name=meta.get("display_name") or meta.get("full_name") or meta.get("name"),
        avatar_url=meta.get("avatar_url") or meta.get("picture"),
    )


def _verify_token_with_supabase(token: str) -> AuthenticatedUser:
    settings = get_settings()

    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg", "")
    except jwt.PyJWTError:
        alg = ""

    # 1. Local HS256 verification when a genuine HMAC JWT secret is configured
    if (
        alg == "HS256"
        and settings.supabase_jwt_secret
        and not settings.supabase_jwt_secret.startswith("sb_")
    ):
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
            )
            return _user_from_claims(payload)
        except jwt.PyJWTError as exc:
            raise UnauthorizedError(f"Invalid or expired token: {exc}") from exc

    # 2. Asymmetric JWKS verification (ES256 / RS256 used by modern Supabase projects)
    if alg in ("ES256", "RS256") and settings.supabase_url:
        try:
            jwks_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
            )
            return _user_from_claims(payload)
        except jwt.PyJWTError:
            # Fall through to Supabase Auth API verification below
            pass
        except Exception:
            pass

    # 3. Fallback: verify via Supabase Auth API using the admin client
    admin = get_supabase_admin()
    try:
        user_resp = admin.auth.get_user(token)
        user = getattr(user_resp, "user", None)
        if not user:
            raise UnauthorizedError("Invalid or expired session token.")
        meta = getattr(user, "user_metadata", None) or {}
        return AuthenticatedUser(
            id=str(user.id),
            email=getattr(user, "email", "") or "",
            full_name=meta.get("full_name") or meta.get("name"),
            display_name=meta.get("display_name") or meta.get("full_name") or meta.get("name"),
            avatar_url=meta.get("avatar_url") or meta.get("picture"),
        )
    except UnauthorizedError:
        raise
    except Exception as exc:
        raise UnauthorizedError("Session verification failed.") from exc


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> AuthenticatedUser:
    if not credentials or not credentials.credentials:
        raise UnauthorizedError("Missing Bearer authentication token.")
    return _verify_token_with_supabase(credentials.credentials)


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Optional[AuthenticatedUser]:
    if not credentials or not credentials.credentials:
        return None
    try:
        return _verify_token_with_supabase(credentials.credentials)
    except UnauthorizedError:
        return None


def get_user_exhibition_role(
    exhibition_id: str, user_id: str
) -> Optional[str]:
    """Resolve user's effective role ('curator' | 'contributor' | None) for an exhibition."""
    admin = get_supabase_admin()
    ex_res = (
        admin.table("exhibitions")
        .select("id, created_by, status")
        .eq("id", exhibition_id)
        .limit(1)
        .execute()
    )
    rows = ex_res.data or []
    if not rows:
        raise NotFoundError("Exhibition not found.")
    exhibition = rows[0]

    if exhibition.get("created_by") == user_id:
        return "curator"

    member_res = (
        admin.table("exhibition_members")
        .select("role")
        .eq("exhibition_id", exhibition_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if member_res.data:
        return member_res.data[0].get("role")
    return None


def assert_exhibition_role(
    exhibition_id: str,
    user: AuthenticatedUser,
    allowed_roles: Iterable[str],
) -> str:
    """Enforce exhibition-specific role permissions server-side."""
    role = get_user_exhibition_role(exhibition_id, user.id)
    if role not in set(allowed_roles):
        raise ForbiddenError(
            "Your role on this exhibition does not allow this action."
        )
    return role


def ensure_profile_exists(user: AuthenticatedUser) -> dict:
    """Ensure a profile row exists for the authenticated user and return it."""
    admin = get_supabase_admin()
    existing = (
        admin.table("profiles").select("*").eq("id", user.id).limit(1).execute()
    )
    if existing.data:
        return existing.data[0]

    fallback_name = user.display_name or (
        user.email.split("@")[0] if user.email else "Visitor"
    )
    inserted = (
        admin.table("profiles")
        .insert(
            {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "display_name": fallback_name,
                "avatar_url": user.avatar_url,
            }
        )
        .execute()
    )
    return (inserted.data or [{}])[0]


def log_activity(
    exhibition_id: str,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[dict] = None,
) -> None:
    """Record curator/contributor workflow events in activity_logs."""
    admin = get_supabase_admin()
    admin.table("activity_logs").insert(
        {
            "exhibition_id": exhibition_id,
            "actor_id": actor_id,
            "action": action,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "details": details or {},
        }
    ).execute()
