from typing import List, Literal, Optional
from pydantic import BaseModel


class AICapabilityStatus(BaseModel):
    feature: str
    phase: Literal["phase_3"] = "phase_3"
    status: Literal["planned"] = "planned"
    table_dependencies: List[str]
    description: str


class AICapabilitiesResponse(BaseModel):
    exhibition_id: str
    ai_provider: str
    phase_2_ready: bool = True
    capabilities: List[AICapabilityStatus]


class ContradictionAnalysisRequest(BaseModel):
    reprocess_all: bool = False
    target_language: str = "en"


class AIPlaceholderResponse(BaseModel):
    status: str = "phase_3_pending"
    message: str
    exhibition_id: str
    prepared_schema_tables: List[str]
    requested_by: Optional[str] = None
