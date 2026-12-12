from collections import Counter
import json
from typing import List, Optional, Tuple

from fastapi import APIRouter, Depends, status

from app.core.errors import ForbiddenError, NotFoundError
from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import AuthenticatedUser, get_optional_user, get_user_exhibition_role
from app.schemas.interpretation import (
    InterpretationBucket,
    InterpretationCreateRequest,
    InterpretationItem,
    InterpretationsSummaryResponse,
)

router = APIRouter(tags=["Visitor Interpretations"])

_REFS_MARKER = "\n<!--UM_REFS:"
_REFS_SUFFIX = "-->"


def _encode_rationale(
    rationale: Optional[str],
    claim_ids: List[str],
    evidence_ids: List[str],
) -> Optional[str]:
    clean_text = rationale.strip() if rationale and rationale.strip() else ""
    clean_claims = [c for c in dict.fromkeys(claim_ids) if isinstance(c, str) and c.strip()][:20]
    clean_evidence = [e for e in dict.fromkeys(evidence_ids) if isinstance(e, str) and e.strip()][:20]
    if not clean_claims and not clean_evidence:
        return clean_text or None
    meta = json.dumps({"claims": clean_claims, "evidence": clean_evidence}, separators=(",", ":"))
    return f"{clean_text}{_REFS_MARKER}{meta}{_REFS_SUFFIX}"


def _decode_rationale(raw: Optional[str]) -> Tuple[Optional[str], List[str], List[str]]:
    if not raw:
        return None, [], []
    idx = raw.find(_REFS_MARKER)
    if idx == -1 or not raw.endswith(_REFS_SUFFIX):
        return raw, [], []
    text_part = raw[:idx].strip() or None
    json_part = raw[idx + len(_REFS_MARKER) : -len(_REFS_SUFFIX)]
    try:
        parsed = json.loads(json_part)
        claims = [str(c) for c in parsed.get("claims", []) if isinstance(c, str)]
        evidence = [str(e) for e in parsed.get("evidence", []) if isinstance(e, str)]
        return text_part, claims, evidence
    except Exception:
        return text_part, [], []


@router.get(
    "/exhibitions/{exhibition_id}/interpretations",
    response_model=InterpretationsSummaryResponse,
    summary="Get aggregated visitor interpretations for an exhibition",
)
async def list_interpretations(
    exhibition_id: str,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> InterpretationsSummaryResponse:
    admin = get_supabase_admin()
    ex_res = (
        admin.table("exhibitions")
        .select("id, status")
        .eq("id", exhibition_id)
        .limit(1)
        .execute()
    )
    if not ex_res.data:
        raise NotFoundError("Exhibition not found.")
    ex = ex_res.data[0]

    if ex["status"] != "published":
        if not user or get_user_exhibition_role(exhibition_id, user.id) not in (
            "curator",
            "contributor",
        ):
            raise ForbiddenError("Draft exhibition interpretations are private.")

    rows = (
        admin.table("visitor_interpretations")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )

    total = len(rows)
    counts = Counter(r["interpretation_label"] for r in rows)
    buckets = [
        InterpretationBucket(
            label=label,
            count=count,
            share_percent=round((count / total) * 100) if total else 0,
        )
        for label, count in counts.most_common()
    ]

    recent_items: List[InterpretationItem] = []
    for r in rows[:20]:
        text_rationale, claim_ids, evidence_ids = _decode_rationale(r.get("rationale"))
        recent_items.append(
            InterpretationItem(
                id=r["id"],
                exhibition_id=r["exhibition_id"],
                interpretation_label=r["interpretation_label"],
                rationale=text_rationale,
                selected_claim_ids=claim_ids,
                selected_evidence_ids=evidence_ids,
                created_at=r["created_at"],
            )
        )

    return InterpretationsSummaryResponse(
        total_responses=total,
        buckets=buckets,
        recent=recent_items,
    )


@router.post(
    "/exhibitions/{exhibition_id}/interpretations",
    response_model=InterpretationItem,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a visitor interpretation on a published exhibition",
)
async def submit_interpretation(
    exhibition_id: str,
    payload: InterpretationCreateRequest,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> InterpretationItem:
    admin = get_supabase_admin()
    ex_res = (
        admin.table("exhibitions")
        .select("id, status")
        .eq("id", exhibition_id)
        .limit(1)
        .execute()
    )
    if not ex_res.data:
        raise NotFoundError("Exhibition not found.")
    if ex_res.data[0]["status"] != "published":
        raise ForbiddenError("Interpretations can only be recorded on published exhibitions.")

    encoded_rationale = _encode_rationale(
        payload.rationale,
        payload.selected_claim_ids,
        payload.selected_evidence_ids,
    )

    res = (
        admin.table("visitor_interpretations")
        .insert(
            {
                "exhibition_id": exhibition_id,
                "visitor_id": user.id if user else None,
                "session_fingerprint": payload.session_fingerprint,
                "interpretation_label": payload.interpretation_label.strip(),
                "rationale": encoded_rationale,
            }
        )
        .execute()
    )
    row = res.data[0]
    text_rationale, claim_ids, evidence_ids = _decode_rationale(row.get("rationale"))
    return InterpretationItem(
        id=row["id"],
        exhibition_id=row["exhibition_id"],
        interpretation_label=row["interpretation_label"],
        rationale=text_rationale,
        selected_claim_ids=claim_ids,
        selected_evidence_ids=evidence_ids,
        created_at=row["created_at"],
    )
