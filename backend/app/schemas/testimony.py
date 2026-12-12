from typing import Optional
from pydantic import BaseModel, Field

from app.schemas.common import SubmissionStatus


class TestimonyCreateRequest(BaseModel):
    witness_name: str = Field(..., min_length=2, max_length=120)
    witness_role: Optional[str] = Field(default=None, max_length=120)
    perspective_label: Optional[str] = Field(default=None, max_length=120)
    summary: Optional[str] = Field(default=None, max_length=600)
    content: str = Field(..., min_length=15, max_length=12000)
    source_ref: Optional[str] = Field(default=None, max_length=160)
    reliability_note: Optional[str] = Field(default=None, max_length=200)


class TestimonyUpdateRequest(BaseModel):
    witness_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    witness_role: Optional[str] = Field(default=None, max_length=120)
    perspective_label: Optional[str] = Field(default=None, max_length=120)
    summary: Optional[str] = Field(default=None, max_length=600)
    content: Optional[str] = Field(default=None, min_length=15, max_length=12000)
    change_note: Optional[str] = Field(default=None, max_length=300)


class TestimonyReviewRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected|pending)$")
    rejection_reason: Optional[str] = Field(default=None, max_length=500)


class TestimonyResponse(BaseModel):
    id: str
    exhibition_id: str
    author_id: str
    witness_name: str
    witness_role: Optional[str] = None
    perspective_label: Optional[str] = None
    summary: Optional[str] = None
    content: str
    source_ref: Optional[str] = None
    reliability_note: Optional[str] = None
    status: SubmissionStatus
    rejection_reason: Optional[str] = None
    current_version: int
    created_at: str
    updated_at: str


class TestimonyVersionResponse(BaseModel):
    id: str
    testimony_id: str
    version_number: int
    content: str
    summary: Optional[str] = None
    edited_by: Optional[str] = None
    change_note: Optional[str] = None
    created_at: str
