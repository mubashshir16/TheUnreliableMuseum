from typing import Literal, Optional
from pydantic import BaseModel, Field

ExhibitionRole = Literal["curator", "contributor", "visitor"]
ExhibitionStatus = Literal["draft", "published", "archived"]
SubmissionStatus = Literal["pending", "approved", "rejected"]
EvidenceType = Literal["photograph", "pdf", "document", "audio", "transcript"]


class ProfileResponse(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    default_role: ExhibitionRole = "visitor"


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=120)
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    bio: Optional[str] = Field(default=None, max_length=600)
