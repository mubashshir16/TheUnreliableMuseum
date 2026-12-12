from typing import List, Optional
from pydantic import BaseModel, Field


class InterpretationCreateRequest(BaseModel):
    interpretation_label: str = Field(..., min_length=2, max_length=140)
    rationale: Optional[str] = Field(default=None, max_length=1000)
    session_fingerprint: Optional[str] = Field(default=None, max_length=120)
    selected_claim_ids: List[str] = Field(default_factory=list, max_length=20)
    selected_evidence_ids: List[str] = Field(default_factory=list, max_length=20)


class InterpretationBucket(BaseModel):
    label: str
    count: int
    share_percent: int


class InterpretationItem(BaseModel):
    id: str
    exhibition_id: str
    interpretation_label: str
    rationale: Optional[str] = None
    selected_claim_ids: List[str] = Field(default_factory=list)
    selected_evidence_ids: List[str] = Field(default_factory=list)
    created_at: str


class InterpretationsSummaryResponse(BaseModel):
    total_responses: int
    note: str = "Visitor interpretations reflect community readings and never establish factual truth."
    buckets: List[InterpretationBucket]
    recent: List[InterpretationItem]
