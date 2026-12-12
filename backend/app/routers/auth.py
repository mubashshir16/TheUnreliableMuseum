from fastapi import APIRouter, Depends

from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import (
    AuthenticatedUser,
    ensure_profile_exists,
    get_current_user,
)
from app.schemas.common import ProfileResponse, ProfileUpdateRequest

router = APIRouter(prefix="/auth", tags=["Authentication & Profile"])


@router.get("/me", response_model=ProfileResponse, summary="Get current user profile")
async def get_me(
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProfileResponse:
    profile = ensure_profile_exists(user)
    return ProfileResponse(**profile)


@router.patch("/me", response_model=ProfileResponse, summary="Update current user profile")
async def update_me(
    payload: ProfileUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProfileResponse:
    ensure_profile_exists(user)
    admin = get_supabase_admin()
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        row = admin.table("profiles").select("*").eq("id", user.id).single().execute()
        return ProfileResponse(**row.data)

    res = (
        admin.table("profiles")
        .update(updates)
        .eq("id", user.id)
        .execute()
    )
    return ProfileResponse(**res.data[0])
