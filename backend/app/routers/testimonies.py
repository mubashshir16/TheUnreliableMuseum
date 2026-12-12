from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, status

from app.core.errors import ForbiddenError, NotFoundError
from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import (
    AuthenticatedUser,
    assert_exhibition_role,
    ensure_profile_exists,
    get_current_user,
    get_optional_user,
    get_user_exhibition_role,
    log_activity,
)
from app.schemas.testimony import (
    TestimonyCreateRequest,
    TestimonyResponse,
    TestimonyReviewRequest,
    TestimonyUpdateRequest,
    TestimonyVersionResponse,
)

router = APIRouter(tags=["Testimonies & Memory Versions"])


@router.get(
    "/exhibitions/{exhibition_id}/testimonies/mine",
    response_model=List[TestimonyResponse],
    summary="List the current contributor's submissions for an exhibition",
)
async def list_my_testimonies(
    exhibition_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> List[TestimonyResponse]:
    assert_exhibition_role(exhibition_id, user, ["curator", "contributor"])
    admin = get_supabase_admin()
    rows = (
        admin.table("testimonies")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .eq("author_id", user.id)
        .order("updated_at", desc=True)
        .execute()
        .data
        or []
    )
    return [TestimonyResponse(**r) for r in rows]


@router.post(
    "/exhibitions/{exhibition_id}/testimonies",
    response_model=TestimonyResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a written memory testimony (creates version 1)",
)
async def submit_testimony(
    exhibition_id: str,
    payload: TestimonyCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> TestimonyResponse:
    ensure_profile_exists(user)
    role = assert_exhibition_role(exhibition_id, user, ["curator", "contributor"])
    admin = get_supabase_admin()

    initial_status = "approved" if role == "curator" else "pending"
    now_iso = datetime.now(timezone.utc).isoformat()

    res = (
        admin.table("testimonies")
        .insert(
            {
                "exhibition_id": exhibition_id,
                "author_id": user.id,
                "witness_name": payload.witness_name.strip(),
                "witness_role": payload.witness_role.strip() if payload.witness_role else None,
                "perspective_label": payload.perspective_label.strip() if payload.perspective_label else None,
                "summary": payload.summary.strip() if payload.summary else None,
                "content": payload.content.strip(),
                "source_ref": payload.source_ref.strip() if payload.source_ref else None,
                "reliability_note": payload.reliability_note.strip() if payload.reliability_note else None,
                "status": initial_status,
                "reviewed_by": user.id if role == "curator" else None,
                "reviewed_at": now_iso if role == "curator" else None,
                "current_version": 1,
            }
        )
        .execute()
    )
    created = res.data[0]

    # Record initial version in testimony_versions for Phase 3 Memory Evolution
    admin.table("testimony_versions").insert(
        {
            "testimony_id": created["id"],
            "version_number": 1,
            "content": created["content"],
            "summary": created.get("summary"),
            "edited_by": user.id,
            "change_note": "Initial submission",
        }
    ).execute()

    log_activity(
        exhibition_id=exhibition_id,
        actor_id=user.id,
        action="testimony.submitted",
        entity_type="testimony",
        entity_id=created["id"],
        details={"witness_name": created["witness_name"], "status": initial_status},
    )

    return TestimonyResponse(**created)


@router.patch(
    "/testimonies/{testimony_id}",
    response_model=TestimonyResponse,
    summary="Edit a testimony and append a new version to testimony_versions",
)
async def update_testimony(
    testimony_id: str,
    payload: TestimonyUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> TestimonyResponse:
    admin = get_supabase_admin()
    existing_res = (
        admin.table("testimonies").select("*").eq("id", testimony_id).limit(1).execute()
    )
    if not existing_res.data:
        raise NotFoundError("Testimony not found.")
    existing = existing_res.data[0]

    role = get_user_exhibition_role(existing["exhibition_id"], user.id)
    if existing["author_id"] != user.id and role != "curator":
        raise ForbiddenError("Only the author or an exhibition curator may edit this testimony.")

    next_version = int(existing.get("current_version", 1)) + 1
    updates = payload.model_dump(exclude_none=True, exclude={"change_note"})
    updates["current_version"] = next_version

    # Contributor edits re-enter curator review queue
    if role != "curator" and existing["status"] != "pending":
        updates["status"] = "pending"
        updates["rejection_reason"] = None

    updated = (
        admin.table("testimonies")
        .update(updates)
        .eq("id", testimony_id)
        .execute()
        .data[0]
    )

    admin.table("testimony_versions").insert(
        {
            "testimony_id": testimony_id,
            "version_number": next_version,
            "content": updated["content"],
            "summary": updated.get("summary"),
            "edited_by": user.id,
            "change_note": payload.change_note or f"Revision v{next_version}",
        }
    ).execute()

    log_activity(
        exhibition_id=existing["exhibition_id"],
        actor_id=user.id,
        action="testimony.edited",
        entity_type="testimony",
        entity_id=testimony_id,
        details={"version": next_version},
    )

    return TestimonyResponse(**updated)


@router.get(
    "/testimonies/{testimony_id}/versions",
    response_model=List[TestimonyVersionResponse],
    summary="Retrieve full version history for a testimony",
)
async def list_testimony_versions(
    testimony_id: str,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> List[TestimonyVersionResponse]:
    admin = get_supabase_admin()
    t_res = (
        admin.table("testimonies").select("*").eq("id", testimony_id).limit(1).execute()
    )
    if not t_res.data:
        raise NotFoundError("Testimony not found.")
    testimony = t_res.data[0]

    role = get_user_exhibition_role(testimony["exhibition_id"], user.id) if user else None
    is_author_or_curator = bool(user and (testimony["author_id"] == user.id or role == "curator"))

    if not is_author_or_curator:
        ex_res = (
            admin.table("exhibitions")
            .select("status")
            .eq("id", testimony["exhibition_id"])
            .limit(1)
            .execute()
        )
        is_published = bool(ex_res.data and ex_res.data[0].get("status") == "published")
        evo_res = (
            admin.table("memory_evolution_reports")
            .select("id")
            .eq("exhibition_id", testimony["exhibition_id"])
            .eq("testimony_id", testimony_id)
            .eq("review_status", "approved")
            .limit(1)
            .execute()
        )
        if not (is_published and testimony.get("status") == "approved" and evo_res.data):
            raise ForbiddenError(
                "Only the author, curator, or visitors viewing approved memory evolution on a published exhibition can inspect version history."
            )

    rows = (
        admin.table("testimony_versions")
        .select("*")
        .eq("testimony_id", testimony_id)
        .order("version_number", desc=True)
        .execute()
        .data
        or []
    )
    return [TestimonyVersionResponse(**r) for r in rows]


@router.post(
    "/testimonies/{testimony_id}/review",
    response_model=TestimonyResponse,
    summary="Curator approves or rejects a submitted testimony",
)
async def review_testimony(
    testimony_id: str,
    payload: TestimonyReviewRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> TestimonyResponse:
    admin = get_supabase_admin()
    t_res = (
        admin.table("testimonies").select("*").eq("id", testimony_id).limit(1).execute()
    )
    if not t_res.data:
        raise NotFoundError("Testimony not found.")
    testimony = t_res.data[0]

    assert_exhibition_role(testimony["exhibition_id"], user, ["curator"])

    updated = (
        admin.table("testimonies")
        .update(
            {
                "status": payload.decision,
                "reviewed_by": user.id,
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
                "rejection_reason": (
                    payload.rejection_reason if payload.decision == "rejected" else None
                ),
            }
        )
        .eq("id", testimony_id)
        .execute()
        .data[0]
    )

    log_activity(
        exhibition_id=testimony["exhibition_id"],
        actor_id=user.id,
        action=f"testimony.{payload.decision}",
        entity_type="testimony",
        entity_id=testimony_id,
        details={"witness_name": testimony["witness_name"]},
    )

    return TestimonyResponse(**updated)
