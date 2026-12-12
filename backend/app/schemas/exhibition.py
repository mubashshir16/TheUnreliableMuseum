from typing import List, Optional
from pydantic import BaseModel, Field

from app.schemas.common import ExhibitionRole, ExhibitionStatus


class ExhibitionCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=140)
    subtitle: Optional[str] = Field(default=None, max_length=240)
    description: str = Field(..., min_length=10, max_length=4000)
    curatorial_note: Optional[str] = Field(default=None, max_length=1500)
    event_date: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, max_length=180)
    category: str = Field(default="Memory", min_length=2, max_length=60)
    status: ExhibitionStatus = "draft"


class ExhibitionUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=140)
    subtitle: Optional[str] = Field(default=None, max_length=240)
    description: Optional[str] = Field(default=None, min_length=10, max_length=4000)
    curatorial_note: Optional[str] = Field(default=None, max_length=1500)
    event_date: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, max_length=180)
    category: Optional[str] = Field(default=None, min_length=2, max_length=60)
    status: Optional[ExhibitionStatus] = None


class ExhibitionSummary(BaseModel):
    id: str
    slug: str
    title: str
    subtitle: Optional[str] = None
    description: str
    curatorial_note: Optional[str] = None
    event_date: Optional[str] = None
    location: Optional[str] = None
    category: str
    cover_image_url: Optional[str] = None
    status: ExhibitionStatus
    is_demo: bool = False
    divergence_score: int = 0
    created_by: str
    published_at: Optional[str] = None
    created_at: str
    updated_at: str
    user_role: Optional[ExhibitionRole] = None
    witness_count: int = 0
    evidence_count: int = 0
    pending_count: int = 0


class ExhibitionDashboardStats(BaseModel):
    total_testimonies: int = 0
    approved_testimonies: int = 0
    pending_testimonies: int = 0
    total_evidence: int = 0
    approved_evidence: int = 0
    pending_evidence: int = 0
    contributor_count: int = 0
    interpretation_count: int = 0


class ActivityLogEntry(BaseModel):
    id: str
    exhibition_id: str
    actor_id: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    details: dict = {}
    created_at: str


class ExhibitionMemberItem(BaseModel):
    id: str
    exhibition_id: str
    user_id: str
    role: ExhibitionRole
    joined_at: str
    display_name: Optional[str] = None
    email: Optional[str] = None


class ExhibitionDashboardResponse(BaseModel):
    exhibition: ExhibitionSummary
    stats: ExhibitionDashboardStats
    members: List[ExhibitionMemberItem]
    recent_activity: List[ActivityLogEntry]
