from typing import List, Literal, Optional
from pydantic import BaseModel, Field

RelationshipClass = Literal[
    "agreement",
    "contradiction",
    "partial_agreement",
    "unrelated",
    "insufficient_evidence",
]
ClaimStatus = Literal["agreed", "disputed", "unknown"]
ContradictionType = Literal["direct", "temporal", "spatial", "omission"]
ReviewDecision = Literal["approved", "rejected", "pending"]


# ----------------------------------------------------------------------------
# Structured LLM Output Schemas (validated directly from model JSON)
# ----------------------------------------------------------------------------

class ExtractedEntities(BaseModel):
    people: List[str] = Field(default_factory=list)
    locations: List[str] = Field(default_factory=list)
    objects: List[str] = Field(default_factory=list)
    estimated_time: Optional[str] = None


class ExtractedSourceLink(BaseModel):
    source_type: Literal["testimony", "evidence"]
    source_id: str
    exact_excerpt: str = Field(..., min_length=3)
    stance: Literal["supports", "contradicts", "uncertain"]
    timestamp_offset_sec: Optional[float] = None
    page_number: Optional[int] = None


class ExtractedClaim(BaseModel):
    local_id: str
    claim_text: str = Field(..., min_length=5)
    topic: Optional[str] = None
    status: ClaimStatus = "unknown"
    confidence: float = Field(default=0.5, ge=0.0, le=1.0)
    entities: ExtractedEntities = Field(default_factory=ExtractedEntities)
    missing_info: Optional[str] = None
    sources: List[ExtractedSourceLink] = Field(default_factory=list)


class ExtractedContradiction(BaseModel):
    claim_a_local_id: str
    claim_b_local_id: str
    relationship_class: RelationshipClass
    contradiction_type: ContradictionType = "direct"
    explanation: str = Field(..., min_length=5)
    severity: float = Field(default=0.5, ge=0.0, le=1.0)


class ContradictionEngineOutput(BaseModel):
    claims: List[ExtractedClaim] = Field(default_factory=list)
    relationships: List[ExtractedContradiction] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)


class ParallelRealityItem(BaseModel):
    testimony_id: str
    perspective_label: str
    title: str
    narrative: str
    event_sequence: List[str] = Field(default_factory=list)
    supporting_evidence_ids: List[str] = Field(default_factory=list)
    contradictory_details: List[str] = Field(default_factory=list)
    explicit_uncertainty: str
    visual_reconstruction_prompt: Optional[str] = None


class ParallelRealitiesOutput(BaseModel):
    perspectives: List[ParallelRealityItem] = Field(default_factory=list)


class TimelineEventExtracted(BaseModel):
    event_time_label: str
    sort_order: int = 0
    title: str
    description: str
    status: ClaimStatus = "unknown"
    branch_group: Optional[str] = None
    witness_perspective: Optional[str] = None
    is_missing_period: bool = False
    source_ids: List[str] = Field(default_factory=list)
    source_excerpts: List[str] = Field(default_factory=list)


class FragmentedTimelineOutput(BaseModel):
    events: List[TimelineEventExtracted] = Field(default_factory=list)


class AudioTranscriptSegment(BaseModel):
    start_sec: float = Field(..., ge=0.0)
    end_sec: float = Field(..., ge=0.0)
    text: str
    speaker: Optional[str] = None
    linked_claim_ids: List[str] = Field(default_factory=list)


class AudioTranscriptionOutput(BaseModel):
    full_text: str
    language: Optional[str] = None
    segments: List[AudioTranscriptSegment] = Field(default_factory=list)
    key_details: List[str] = Field(default_factory=list)


class MultimodalEvidenceOutput(BaseModel):
    visible_observations: List[str] = Field(default_factory=list)
    extracted_text: Optional[str] = None
    detected_dates: List[str] = Field(default_factory=list)
    detected_locations: List[str] = Field(default_factory=list)
    ai_interpretations: List[str] = Field(default_factory=list)
    related_claim_ids: List[str] = Field(default_factory=list)


class MemoryEvolutionOutput(BaseModel):
    added_details: List[str] = Field(default_factory=list)
    removed_details: List[str] = Field(default_factory=list)
    modified_statements: List[str] = Field(default_factory=list)
    changed_timestamps: List[str] = Field(default_factory=list)
    emerging_contradictions: List[str] = Field(default_factory=list)
    consistent_recollections: List[str] = Field(default_factory=list)
    summary: str


class MuseumLabel(BaseModel):
    wing: str
    label: str


class CuratorPackOutput(BaseModel):
    title_suggestions: List[str] = Field(default_factory=list)
    exhibition_description: str
    museum_labels: List[MuseumLabel] = Field(default_factory=list)
    event_summary: str
    contradiction_report: str
    unanswered_questions: List[str] = Field(default_factory=list)
    suggested_organization: List[str] = Field(default_factory=list)


class Gallery3DExhibitSpot(BaseModel):
    spot_id: str
    title: str
    room_zone: Literal["center_monolith", "left_wing", "right_wing", "timeline_corridor", "echo_alcove"]
    position: List[float]
    rotation: List[float]
    item_kind: Literal["testimony", "evidence", "contradiction", "echo"]
    item_id: str
    plaque_text: str
    perspective_group: Optional[str] = None


class Gallery3DManifestOutput(BaseModel):
    exhibition_id: str
    room_title: str
    curatorial_theme: str
    spots: List[Gallery3DExhibitSpot] = Field(default_factory=list)


class RAGAnswerOutput(BaseModel):
    sufficient_evidence: bool
    answer: str
    cited_source_ids: List[str] = Field(default_factory=list)
    uncertainty_note: Optional[str] = None


# ----------------------------------------------------------------------------
# API Request / Response Models
# ----------------------------------------------------------------------------

class AIAnalyzeRequest(BaseModel):
    force: bool = False
    include_images: bool = False


class AIProviderStatusResponse(BaseModel):
    provider: Literal["gemini", "openai"]
    model: str
    embedding_model: str
    configured: bool
    available: bool
    message: str
    image_generation_enabled: bool = False


class AIJobResponse(BaseModel):
    id: str
    exhibition_id: str
    analysis_version: int
    source_fingerprint: str
    provider: str
    model_name: str
    status: str
    progress_percent: int
    current_stage: str
    stages_completed: List[str] = Field(default_factory=list)
    error_message: Optional[str] = None
    token_usage: dict = Field(default_factory=dict)
    created_at: str
    updated_at: str
    completed_at: Optional[str] = None


class AIAskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=600)
    top_k: int = Field(default=6, ge=1, le=15)


class RAGCitation(BaseModel):
    source_kind: Literal["testimony", "evidence", "audio_transcript", "claim"]
    source_id: str
    title: str
    snippet: str
    similarity: float = 0.0


class AIAskResponse(BaseModel):
    sufficient_evidence: bool
    answer: str
    uncertainty_note: Optional[str] = None
    citations: List[RAGCitation] = Field(default_factory=list)
    provider: str
    model: str


class AIReviewRequest(BaseModel):
    decision: ReviewDecision
    target_type: Literal[
        "all",
        "claim",
        "contradiction",
        "timeline_event",
        "narrative",
        "audio_transcript",
        "evidence_observation",
        "memory_evolution",
    ] = "all"
    target_id: Optional[str] = None


class MemoryEvolutionRunRequest(BaseModel):
    testimony_id: Optional[str] = None


class DemoWitnessStatement(BaseModel):
    id: str = Field(..., min_length=1, max_length=32)
    witness_name: str = Field(..., min_length=1, max_length=80)
    role: str = Field(default="Witness", max_length=80)
    statement: str = Field(..., min_length=12, max_length=1200)


class DemoAnalyzeRequest(BaseModel):
    event_title: str = Field(..., min_length=3, max_length=140)
    statements: List[DemoWitnessStatement] = Field(..., min_length=2, max_length=4)


class DemoExtractedClaim(BaseModel):
    witness_name: str
    statement_id: str
    claim: str
    status: Literal["agreement", "contradiction", "uncertain"]


class DemoContradictionItem(BaseModel):
    topic: str
    witness_a: str
    witness_b: str
    explanation: str
    severity: Literal["high", "medium", "low"] = "medium"


class DemoTimelineEventItem(BaseModel):
    time_label: str
    event: str
    status: Literal["agreed", "disputed", "unknown"]
    sources: List[str] = Field(default_factory=list)


class DemoAlternativeExplanation(BaseModel):
    title: str
    rationale: str
    uncertainty: str


class DemoAnalyzeStructured(BaseModel):
    claims: List[DemoExtractedClaim] = Field(default_factory=list)
    agreements: List[str] = Field(default_factory=list)
    contradictions: List[DemoContradictionItem] = Field(default_factory=list)
    supporting_evidence: List[str] = Field(default_factory=list)
    reconstructed_timeline: List[DemoTimelineEventItem] = Field(default_factory=list)
    alternative_explanations: List[DemoAlternativeExplanation] = Field(default_factory=list)


class DemoAnalyzeResponse(DemoAnalyzeStructured):
    mode: Literal["live_ai", "precomputed_demo"] = "live_ai"
    provider: str
    model: str

