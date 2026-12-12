import re
import secrets
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile, status

from app.core.config import get_settings
from app.core.errors import ForbiddenError, MuseumAPIError, NotFoundError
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
from app.schemas.exhibition import (
    ActivityLogEntry,
    ExhibitionCreateRequest,
    ExhibitionDashboardResponse,
    ExhibitionDashboardStats,
    ExhibitionMemberItem,
    ExhibitionSummary,
    ExhibitionUpdateRequest,
)

router = APIRouter(prefix="/exhibitions", tags=["Exhibitions & Studio"])

COVER_MIME_MAP = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def _slugify(title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    base = base[:60] or "exhibition"
    return f"{base}-{secrets.token_hex(3)}"


def _enrich_exhibition(row: dict, user_id: Optional[str] = None) -> ExhibitionSummary:
    admin = get_supabase_admin()
    ex_id = row["id"]

    testimonies_res = (
        admin.table("testimonies")
        .select("id, status")
        .eq("exhibition_id", ex_id)
        .execute()
    )
    t_rows = testimonies_res.data or []
    approved_t = sum(1 for r in t_rows if r.get("status") == "approved")
    pending_t = sum(1 for r in t_rows if r.get("status") == "pending")

    evidence_res = (
        admin.table("evidence")
        .select("id, status")
        .eq("exhibition_id", ex_id)
        .execute()
    )
    e_rows = evidence_res.data or []
    approved_e = sum(1 for r in e_rows if r.get("status") == "approved")
    pending_e = sum(1 for r in e_rows if r.get("status") == "pending")

    role = None
    if user_id:
        if row.get("created_by") == user_id:
            role = "curator"
        else:
            m_res = (
                admin.table("exhibition_members")
                .select("role")
                .eq("exhibition_id", ex_id)
                .eq("user_id", user_id)
                .limit(1)
                .execute()
            )
            if m_res.data:
                role = m_res.data[0].get("role")

    return ExhibitionSummary(
        **row,
        user_role=role,
        witness_count=approved_t,
        evidence_count=approved_e,
        pending_count=pending_t + pending_e,
    )


@router.get("", response_model=List[ExhibitionSummary], summary="List published exhibitions")
async def list_published_exhibitions(
    search: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=60),
    sort: str = Query(default="recent", pattern="^(recent|divergence)$"),
) -> List[ExhibitionSummary]:
    admin = get_supabase_admin()
    query = admin.table("exhibitions").select("*").eq("status", "published")

    if category and category.lower() != "all":
        query = query.eq("category", category)

    if sort == "divergence":
        query = query.order("divergence_score", desc=True)
    else:
        query = query.order("published_at", desc=True)

    rows = query.execute().data or []

    if search:
        q = search.strip().lower()
        rows = [
            r
            for r in rows
            if q in (r.get("title") or "").lower()
            or q in (r.get("location") or "").lower()
            or q in (r.get("description") or "").lower()
        ]

    return [_enrich_exhibition(r) for r in rows]


@router.get(
    "/mine",
    response_model=List[ExhibitionSummary],
    summary="List exhibitions where the current user is curator or contributor",
)
async def list_my_exhibitions(
    user: AuthenticatedUser = Depends(get_current_user),
) -> List[ExhibitionSummary]:
    ensure_profile_exists(user)
    admin = get_supabase_admin()

    created_rows = (
        admin.table("exhibitions")
        .select("*")
        .eq("created_by", user.id)
        .order("updated_at", desc=True)
        .execute()
        .data
        or []
    )
    member_links = (
        admin.table("exhibition_members")
        .select("exhibition_id")
        .eq("user_id", user.id)
        .execute()
        .data
        or []
    )

    seen_ids = {r["id"] for r in created_rows}
    extra_ids = [m["exhibition_id"] for m in member_links if m["exhibition_id"] not in seen_ids]
    extra_rows = []
    if extra_ids:
        extra_rows = (
            admin.table("exhibitions")
            .select("*")
            .in_("id", extra_ids)
            .order("updated_at", desc=True)
            .execute()
            .data
            or []
        )

    combined = created_rows + extra_rows
    return [_enrich_exhibition(r, user_id=user.id) for r in combined]


@router.post(
    "",
    response_model=ExhibitionSummary,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new exhibition (draft or published)",
)
async def create_exhibition(
    payload: ExhibitionCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ExhibitionSummary:
    ensure_profile_exists(user)
    admin = get_supabase_admin()
    slug = _slugify(payload.title)
    now_iso = datetime.now(timezone.utc).isoformat()

    insert_data = {
        "slug": slug,
        "title": payload.title.strip(),
        "subtitle": payload.subtitle.strip() if payload.subtitle else None,
        "description": payload.description.strip(),
        "curatorial_note": (
            payload.curatorial_note.strip() if payload.curatorial_note else None
        ),
        "event_date": payload.event_date.strip() if payload.event_date else None,
        "location": payload.location.strip() if payload.location else None,
        "category": payload.category.strip(),
        "status": payload.status,
        "created_by": user.id,
        "published_at": now_iso if payload.status == "published" else None,
    }

    res = admin.table("exhibitions").insert(insert_data).execute()
    created = res.data[0]

    admin.table("exhibition_members").upsert(
        {
            "exhibition_id": created["id"],
            "user_id": user.id,
            "role": "curator",
            "invited_by": user.id,
        },
        on_conflict="exhibition_id,user_id",
    ).execute()

    log_activity(
        exhibition_id=created["id"],
        actor_id=user.id,
        action="exhibition.created",
        entity_type="exhibition",
        entity_id=created["id"],
        details={"status": payload.status, "title": created["title"]},
    )

    return _enrich_exhibition(created, user_id=user.id)


@router.get("/{slug_or_id}", summary="Get full exhibition details with approved or authorized content")
async def get_exhibition_detail(
    slug_or_id: str,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> dict:
    admin = get_supabase_admin()

    # Check UUID vs slug cleanly
    is_uuid = bool(
        re.match(
            r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
            slug_or_id.lower(),
        )
    )
    field = "id" if is_uuid else "slug"
    res = admin.table("exhibitions").select("*").eq(field, slug_or_id).limit(1).execute()
    rows = res.data or []
    if not rows:
        raise NotFoundError("Exhibition not found.")
    exhibition = rows[0]

    role = get_user_exhibition_role(exhibition["id"], user.id) if user else None
    if exhibition["status"] != "published" and role not in ("curator", "contributor"):
        raise ForbiddenError("This exhibition is a private draft.")

    # Filter testimonies & evidence by authorization
    t_rows = (
        admin.table("testimonies")
        .select("*")
        .eq("exhibition_id", exhibition["id"])
        .order("created_at", desc=False)
        .execute()
        .data
        or []
    )
    e_rows = (
        admin.table("evidence")
        .select("*")
        .eq("exhibition_id", exhibition["id"])
        .order("display_order", desc=False)
        .execute()
        .data
        or []
    )

    if role == "curator":
        visible_testimonies = t_rows
        visible_evidence = e_rows
    elif role == "contributor" and user:
        visible_testimonies = [
            t for t in t_rows if t["status"] == "approved" or t["author_id"] == user.id
        ]
        visible_evidence = [
            e for e in e_rows if e["status"] == "approved" or e["uploaded_by"] == user.id
        ]
    else:
        visible_testimonies = [t for t in t_rows if t["status"] == "approved"]
        visible_evidence = [e for e in e_rows if e["status"] == "approved"]

    claims = (
        admin.table("claims")
        .select("*")
        .eq("exhibition_id", exhibition["id"])
        .execute()
        .data
        or []
    )
    contradictions = (
        admin.table("contradictions")
        .select("*")
        .eq("exhibition_id", exhibition["id"])
        .execute()
        .data
        or []
    )
    timeline = (
        admin.table("timeline_events")
        .select("*")
        .eq("exhibition_id", exhibition["id"])
        .order("sort_order", desc=False)
        .execute()
        .data
        or []
    )

    return {
        "exhibition": _enrich_exhibition(exhibition, user_id=user.id if user else None).model_dump(),
        "testimonies": visible_testimonies,
        "evidence": visible_evidence,
        "claims": claims,
        "contradictions": contradictions,
        "timeline_events": timeline,
    }


@router.patch("/{exhibition_id}", response_model=ExhibitionSummary, summary="Update or publish/unpublish an exhibition")
async def update_exhibition(
    exhibition_id: str,
    payload: ExhibitionUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ExhibitionSummary:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    admin = get_supabase_admin()

    updates = payload.model_dump(exclude_none=True)
    if "status" in updates:
        if updates["status"] == "published":
            updates["published_at"] = datetime.now(timezone.utc).isoformat()
        elif updates["status"] == "draft":
            updates["published_at"] = None

    if not updates:
        row = admin.table("exhibitions").select("*").eq("id", exhibition_id).single().execute()
        return _enrich_exhibition(row.data, user_id=user.id)

    res = admin.table("exhibitions").update(updates).eq("id", exhibition_id).execute()
    updated = res.data[0]

    action_name = "exhibition.updated"
    if payload.status == "published":
        action_name = "exhibition.published"
    elif payload.status == "draft":
        action_name = "exhibition.unpublished"

    log_activity(
        exhibition_id=exhibition_id,
        actor_id=user.id,
        action=action_name,
        entity_type="exhibition",
        entity_id=exhibition_id,
        details=updates,
    )

    return _enrich_exhibition(updated, user_id=user.id)


@router.post("/{exhibition_id}/cover", response_model=ExhibitionSummary, summary="Upload exhibition cover image")
async def upload_exhibition_cover(
    exhibition_id: str,
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
) -> ExhibitionSummary:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    settings = get_settings()

    if file.content_type not in COVER_MIME_MAP:
        raise MuseumAPIError(
            "Cover image must be JPEG, PNG, or WebP.",
            code="unsupported_media_type",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    raw = await file.read()
    if len(raw) == 0 or len(raw) > 10 * 1024 * 1024:
        raise MuseumAPIError(
            "Cover image must be between 1 byte and 10 MB.",
            code="invalid_file_size",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    ext = COVER_MIME_MAP[file.content_type]
    storage_path = f"{exhibition_id}/cover-{secrets.token_hex(6)}{ext}"
    admin = get_supabase_admin()

    admin.storage.from_(settings.covers_bucket).upload(
        path=storage_path,
        file=raw,
        file_options={"content-type": file.content_type, "upsert": "true"},
    )
    public_url = admin.storage.from_(settings.covers_bucket).get_public_url(storage_path)

    res = (
        admin.table("exhibitions")
        .update({"cover_image_path": storage_path, "cover_image_url": public_url})
        .eq("id", exhibition_id)
        .execute()
    )

    log_activity(
        exhibition_id=exhibition_id,
        actor_id=user.id,
        action="exhibition.cover_uploaded",
        entity_type="exhibition",
        entity_id=exhibition_id,
        details={"storage_path": storage_path},
    )

    return _enrich_exhibition(res.data[0], user_id=user.id)


@router.get(
    "/{exhibition_id}/dashboard",
    response_model=ExhibitionDashboardResponse,
    summary="Curator dashboard statistics, roster, and activity logs",
)
async def get_exhibition_dashboard(
    exhibition_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ExhibitionDashboardResponse:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    admin = get_supabase_admin()

    ex_row = (
        admin.table("exhibitions").select("*").eq("id", exhibition_id).single().execute().data
    )
    t_rows = (
        admin.table("testimonies")
        .select("id, status")
        .eq("exhibition_id", exhibition_id)
        .execute()
        .data
        or []
    )
    e_rows = (
        admin.table("evidence")
        .select("id, status")
        .eq("exhibition_id", exhibition_id)
        .execute()
        .data
        or []
    )
    m_rows = (
        admin.table("exhibition_members")
        .select("id, exhibition_id, user_id, role, joined_at")
        .eq("exhibition_id", exhibition_id)
        .execute()
        .data
        or []
    )
    i_rows = (
        admin.table("visitor_interpretations")
        .select("id")
        .eq("exhibition_id", exhibition_id)
        .execute()
        .data
        or []
    )
    logs = (
        admin.table("activity_logs")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .order("created_at", desc=True)
        .limit(25)
        .execute()
        .data
        or []
    )

    # Hydrate member display names
    user_ids = [m["user_id"] for m in m_rows]
    profiles_by_id = {}
    if user_ids:
        p_rows = (
            admin.table("profiles")
            .select("id, display_name, email")
            .in_("id", user_ids)
            .execute()
            .data
            or []
        )
        profiles_by_id = {p["id"]: p for p in p_rows}

    members = [
        ExhibitionMemberItem(
            **m,
            display_name=profiles_by_id.get(m["user_id"], {}).get("display_name"),
            email=profiles_by_id.get(m["user_id"], {}).get("email"),
        )
        for m in m_rows
    ]

    stats = ExhibitionDashboardStats(
        total_testimonies=len(t_rows),
        approved_testimonies=sum(1 for t in t_rows if t["status"] == "approved"),
        pending_testimonies=sum(1 for t in t_rows if t["status"] == "pending"),
        total_evidence=len(e_rows),
        approved_evidence=sum(1 for e in e_rows if e["status"] == "approved"),
        pending_evidence=sum(1 for e in e_rows if e["status"] == "pending"),
        contributor_count=sum(1 for m in m_rows if m["role"] == "contributor"),
        interpretation_count=len(i_rows),
    )

    return ExhibitionDashboardResponse(
        exhibition=_enrich_exhibition(ex_row, user_id=user.id),
        stats=stats,
        members=members,
        recent_activity=[ActivityLogEntry(**entry) for entry in logs],
    )
