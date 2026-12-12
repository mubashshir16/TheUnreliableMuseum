import hashlib
import json
import re
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile, status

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
from app.schemas.evidence import (
    EvidenceResponse,
    EvidenceReviewRequest,
    EvidenceSignedUrlResponse,
)

router = APIRouter(tags=["Evidence & Supabase Storage"])

ALLOWED_MIME_TYPES = {
    "image/jpeg": "photograph",
    "image/png": "photograph",
    "image/webp": "photograph",
    "application/pdf": "pdf",
    "text/plain": "document",
    "text/markdown": "document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
    "audio/mpeg": "audio",
    "audio/mp3": "audio",
    "audio/wav": "audio",
    "audio/x-wav": "audio",
    "audio/mp4": "audio",
    "audio/ogg": "audio",
    "audio/webm": "audio",
}

ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".pdf",
    ".txt",
    ".md",
    ".docx",
    ".mp3",
    ".wav",
    ".m4a",
    ".ogg",
    ".webm",
}


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "_", name or "upload")
    return cleaned[:100] or "upload"


@router.get(
    "/exhibitions/{exhibition_id}/evidence/mine",
    response_model=List[EvidenceResponse],
    summary="List evidence uploaded by the current user for an exhibition",
)
async def list_my_evidence(
    exhibition_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> List[EvidenceResponse]:
    assert_exhibition_role(exhibition_id, user, ["curator", "contributor"])
    admin = get_supabase_admin()
    rows = (
        admin.table("evidence")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .eq("uploaded_by", user.id)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    return [EvidenceResponse(**r) for r in rows]


@router.post(
    "/exhibitions/{exhibition_id}/evidence",
    response_model=EvidenceResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload secure evidence file (photo, PDF, document, or audio) to private storage",
)
async def upload_evidence(
    exhibition_id: str,
    file: UploadFile = File(...),
    title: str = Form(..., min_length=2, max_length=160),
    description: Optional[str] = Form(default=None, max_length=1000),
    testimony_id: Optional[str] = Form(default=None),
    metadata_json: Optional[str] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> EvidenceResponse:
    ensure_profile_exists(user)
    role = assert_exhibition_role(exhibition_id, user, ["curator", "contributor"])
    settings = get_settings()

    ext = Path(file.filename or "").suffix.lower()
    content_type = (file.content_type or "").lower()

    if content_type not in ALLOWED_MIME_TYPES or (ext and ext not in ALLOWED_EXTENSIONS):
        raise MuseumAPIError(
            "Unsupported file type. Allowed: JPG, PNG, WebP, PDF, TXT, MD, DOCX, MP3, WAV, M4A, OGG, WEBM.",
            code="unsupported_media_type",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    raw = await file.read()
    if len(raw) == 0:
        raise MuseumAPIError(
            "Uploaded file is empty.",
            code="empty_file",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    if len(raw) > settings.max_upload_bytes:
        raise MuseumAPIError(
            f"File exceeds maximum allowed size of {settings.max_upload_mb} MB.",
            code="file_too_large",
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
        )

    extra_metadata = {}
    if metadata_json:
        try:
            parsed = json.loads(metadata_json)
            if isinstance(parsed, dict):
                extra_metadata = parsed
        except json.JSONDecodeError as exc:
            raise MuseumAPIError(
                "Invalid metadata_json payload.",
                code="invalid_metadata",
                status_code=status.HTTP_400_BAD_REQUEST,
            ) from exc

    checksum = hashlib.sha256(raw).hexdigest()
    safe_name = _safe_filename(file.filename or f"evidence{ext}")
    storage_path = f"{exhibition_id}/{user.id}/{secrets.token_hex(6)}_{safe_name}"
    evidence_type = ALLOWED_MIME_TYPES[content_type]

    admin = get_supabase_admin()
    admin.storage.from_(settings.evidence_bucket).upload(
        path=storage_path,
        file=raw,
        file_options={"content-type": content_type, "upsert": "false"},
    )

    initial_status = "approved" if role == "curator" else "pending"
    now_iso = datetime.now(timezone.utc).isoformat()

    merged_metadata = {
        **extra_metadata,
        "uploaded_at_utc": now_iso,
        "original_content_type": content_type,
        "original_extension": ext,
    }

    res = (
        admin.table("evidence")
        .insert(
            {
                "exhibition_id": exhibition_id,
                "testimony_id": testimony_id or None,
                "uploaded_by": user.id,
                "title": title.strip(),
                "description": description.strip() if description else None,
                "evidence_type": evidence_type,
                "storage_bucket": settings.evidence_bucket,
                "storage_path": storage_path,
                "mime_type": content_type,
                "file_size_bytes": len(raw),
                "original_filename": file.filename or safe_name,
                "checksum_sha256": checksum,
                "metadata": merged_metadata,
                "status": initial_status,
                "reviewed_by": user.id if role == "curator" else None,
                "reviewed_at": now_iso if role == "curator" else None,
            }
        )
        .execute()
    )
    created = res.data[0]

    log_activity(
        exhibition_id=exhibition_id,
        actor_id=user.id,
        action="evidence.uploaded",
        entity_type="evidence",
        entity_id=created["id"],
        details={
            "evidence_type": evidence_type,
            "filename": created["original_filename"],
            "size_bytes": len(raw),
        },
    )

    return EvidenceResponse(**created)


@router.get(
    "/evidence/{evidence_id}/url",
    response_model=EvidenceSignedUrlResponse,
    summary="Generate short-lived signed URL for private evidence access",
)
async def get_evidence_signed_url(
    evidence_id: str,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> EvidenceSignedUrlResponse:
    admin = get_supabase_admin()
    ev_res = (
        admin.table("evidence").select("*").eq("id", evidence_id).limit(1).execute()
    )
    if not ev_res.data:
        raise NotFoundError("Evidence item not found.")
    item = ev_res.data[0]

    ex_res = (
        admin.table("exhibitions")
        .select("id, status, created_by")
        .eq("id", item["exhibition_id"])
        .single()
        .execute()
    )
    exhibition = ex_res.data

    is_public = exhibition["status"] == "published" and item["status"] == "approved"
    if not is_public:
        if not user:
            raise ForbiddenError("Authentication required to inspect unapproved or draft evidence.")
        role = get_user_exhibition_role(item["exhibition_id"], user.id)
        if item["uploaded_by"] != user.id and role != "curator":
            raise ForbiddenError("You do not have access to this private evidence file.")

    ttl = 600
    signed = admin.storage.from_(item["storage_bucket"]).create_signed_url(
        item["storage_path"], ttl
    )
    signed_url = signed.get("signedURL") or signed.get("signedUrl") or ""

    return EvidenceSignedUrlResponse(
        evidence_id=evidence_id,
        signed_url=signed_url,
        expires_in_seconds=ttl,
    )


@router.post(
    "/evidence/{evidence_id}/review",
    response_model=EvidenceResponse,
    summary="Curator approves, rejects, or orders evidence before publication",
)
async def review_evidence(
    evidence_id: str,
    payload: EvidenceReviewRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> EvidenceResponse:
    admin = get_supabase_admin()
    ev_res = (
        admin.table("evidence").select("*").eq("id", evidence_id).limit(1).execute()
    )
    if not ev_res.data:
        raise NotFoundError("Evidence item not found.")
    item = ev_res.data[0]

    assert_exhibition_role(item["exhibition_id"], user, ["curator"])

    updates = {
        "status": payload.decision,
        "reviewed_by": user.id,
        "reviewed_at": datetime.now(timezone.utc).isoformat(),
        "rejection_reason": (
            payload.rejection_reason if payload.decision == "rejected" else None
        ),
    }
    if payload.display_order is not None:
        updates["display_order"] = payload.display_order

    updated = (
        admin.table("evidence")
        .update(updates)
        .eq("id", evidence_id)
        .execute()
        .data[0]
    )

    log_activity(
        exhibition_id=item["exhibition_id"],
        actor_id=user.id,
        action=f"evidence.{payload.decision}",
        entity_type="evidence",
        entity_id=evidence_id,
        details={"title": item["title"]},
    )

    return EvidenceResponse(**updated)
