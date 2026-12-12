from typing import Optional
from pydantic import BaseModel, Field

from app.schemas.common import EvidenceType, SubmissionStatus


class EvidenceResponse(BaseModel):
    id: str
    exhibition_id: str
    testimony_id: Optional[str] = None
    uploaded_by: str
    title: str
    description: Optional[str] = None
    evidence_type: EvidenceType
    storage_bucket: str
    storage_path: str
    mime_type: str
    file_size_bytes: int
    original_filename: str
    checksum_sha256: Optional[str] = None
    metadata: dict = {}
    status: SubmissionStatus
    rejection_reason: Optional[str] = None
    display_order: int = 0
    created_at: str
    updated_at: str


class EvidenceReviewRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected|pending)$")
    rejection_reason: Optional[str] = Field(default=None, max_length=500)
    display_order: Optional[int] = Field(default=None, ge=0, le=10000)


class EvidenceSignedUrlResponse(BaseModel):
    evidence_id: str
    signed_url: str
    expires_in_seconds: int
