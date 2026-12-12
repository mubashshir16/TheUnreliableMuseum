import secrets
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, status

from app.core.errors import MuseumAPIError, NotFoundError
from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import (
    AuthenticatedUser,
    assert_exhibition_role,
    ensure_profile_exists,
    get_current_user,
    log_activity,
)
from app.schemas.invitation import (
    InvitationCreateRequest,
    InvitationPreviewResponse,
    InvitationResponse,
)

router = APIRouter(tags=["Invitations"])


@router.post(
    "/exhibitions/{exhibition_id}/invitations",
    response_model=InvitationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate an exhibition invitation link token",
)
async def create_invitation(
    exhibition_id: str,
    payload: InvitationCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> InvitationResponse:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    admin = get_supabase_admin()

    token = secrets.token_urlsafe(24)
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=payload.expires_in_days)
    ).isoformat()

    res = (
        admin.table("invitations")
        .insert(
            {
                "exhibition_id": exhibition_id,
                "token": token,
                "email": payload.email.strip() if payload.email else None,
                "role": payload.role,
                "created_by": user.id,
                "max_uses": payload.max_uses,
                "expires_at": expires_at,
            }
        )
        .execute()
    )
    invite = res.data[0]

    log_activity(
        exhibition_id=exhibition_id,
        actor_id=user.id,
        action="invitation.created",
        entity_type="invitation",
        entity_id=invite["id"],
        details={"role": payload.role, "max_uses": payload.max_uses},
    )

    return InvitationResponse(**invite)


@router.get(
    "/exhibitions/{exhibition_id}/invitations",
    response_model=List[InvitationResponse],
    summary="List invitation tokens for an exhibition",
)
async def list_invitations(
    exhibition_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> List[InvitationResponse]:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    admin = get_supabase_admin()
    rows = (
        admin.table("invitations")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return [InvitationResponse(**row) for row in rows]


@router.get(
    "/invitations/{token}",
    response_model=InvitationPreviewResponse,
    summary="Preview an exhibition invitation by token",
)
async def preview_invitation(token: str) -> InvitationPreviewResponse:
    admin = get_supabase_admin()
    inv_res = (
        admin.table("invitations")
        .select("*")
        .eq("token", token)
        .limit(1)
        .execute()
    )
    if not inv_res.data:
        raise NotFoundError("Invitation link not found.")
    inv = inv_res.data[0]

    ex_res = (
        admin.table("exhibitions")
        .select("id, slug, title, subtitle, location, event_date")
        .eq("id", inv["exhibition_id"])
        .single()
        .execute()
    )
    ex = ex_res.data

    expires_dt = datetime.fromisoformat(inv["expires_at"].replace("Z", "+00:00"))
    expired = expires_dt < datetime.now(timezone.utc)
    exhausted = inv["use_count"] >= inv["max_uses"]

    return InvitationPreviewResponse(
        token=inv["token"],
        role=inv["role"],
        expires_at=inv["expires_at"],
        expired=expired,
        exhausted=exhausted,
        exhibition_id=ex["id"],
        exhibition_slug=ex["slug"],
        exhibition_title=ex["title"],
        exhibition_subtitle=ex.get("subtitle"),
        exhibition_location=ex.get("location"),
        exhibition_date=ex.get("event_date"),
    )


@router.post(
    "/invitations/{token}/accept",
    summary="Accept an exhibition invitation and join as contributor or curator",
)
async def accept_invitation(
    token: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    ensure_profile_exists(user)
    admin = get_supabase_admin()

    inv_res = (
        admin.table("invitations")
        .select("*")
        .eq("token", token)
        .limit(1)
        .execute()
    )
    if not inv_res.data:
        raise NotFoundError("Invitation link not found.")
    inv = inv_res.data[0]

    expires_dt = datetime.fromisoformat(inv["expires_at"].replace("Z", "+00:00"))
    if expires_dt < datetime.now(timezone.utc):
        raise MuseumAPIError(
            "This invitation link has expired.",
            code="invitation_expired",
            status_code=status.HTTP_410_GONE,
        )

    if inv["use_count"] >= inv["max_uses"]:
        raise MuseumAPIError(
            "This invitation link has reached its maximum number of uses.",
            code="invitation_exhausted",
            status_code=status.HTTP_410_GONE,
        )

    admin.table("exhibition_members").upsert(
        {
            "exhibition_id": inv["exhibition_id"],
            "user_id": user.id,
            "role": inv["role"],
            "invited_by": inv["created_by"],
        },
        on_conflict="exhibition_id,user_id",
    ).execute()

    admin.table("invitations").update(
        {
            "use_count": inv["use_count"] + 1,
            "accepted_by": user.id,
            "accepted_at": datetime.now(timezone.utc).isoformat(),
        }
    ).eq("id", inv["id"]).execute()

    log_activity(
        exhibition_id=inv["exhibition_id"],
        actor_id=user.id,
        action="invitation.accepted",
        entity_type="exhibition_member",
        entity_id=user.id,
        details={"role": inv["role"]},
    )

    return {
        "accepted": True,
        "exhibition_id": inv["exhibition_id"],
        "role": inv["role"],
    }
