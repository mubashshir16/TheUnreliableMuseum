from typing import Literal, Optional
from pydantic import BaseModel, Field


class InvitationCreateRequest(BaseModel):
    email: Optional[str] = Field(default=None, max_length=180)
    role: Literal["curator", "contributor"] = "contributor"
    expires_in_days: int = Field(default=14, ge=1, le=90)
    max_uses: int = Field(default=5, ge=1, le=100)


class InvitationResponse(BaseModel):
    id: str
    exhibition_id: str
    token: str
    email: Optional[str] = None
    role: Literal["curator", "contributor"]
    max_uses: int
    use_count: int
    expires_at: str
    created_at: str


class InvitationPreviewResponse(BaseModel):
    token: str
    role: Literal["curator", "contributor"]
    expires_at: str
    expired: bool
    exhausted: bool
    exhibition_id: str
    exhibition_slug: str
    exhibition_title: str
    exhibition_subtitle: Optional[str] = None
    exhibition_location: Optional[str] = None
    exhibition_date: Optional[str] = None
