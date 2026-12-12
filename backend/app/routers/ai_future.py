from fastapi import APIRouter, Depends, status

from app.core.config import get_settings
from app.middleware.auth import AuthenticatedUser, assert_exhibition_role, get_current_user
from app.schemas.ai_future import (
    AICapabilitiesResponse,
    AICapabilityStatus,
    AIPlaceholderResponse,
    ContradictionAnalysisRequest,
)

router = APIRouter(prefix="/ai", tags=["Phase 3 AI Interfaces (Prepared)"])


@router.get(
    "/{exhibition_id}/capabilities",
    response_model=AICapabilitiesResponse,
    summary="Inspect prepared Phase 3 AI pipeline interfaces and schema readiness",
)
async def get_ai_capabilities(exhibition_id: str) -> AICapabilitiesResponse:
    settings = get_settings()
    return AICapabilitiesResponse(
        exhibition_id=exhibition_id,
        ai_provider=settings.ai_provider,
        phase_2_ready=True,
        capabilities=[
            AICapabilityStatus(
                feature="AI Contradiction Engine",
                table_dependencies=["testimonies", "claims", "claim_sources", "contradictions"],
                description="Extracts source-grounded claims and maps agreements, contradictions, and unknowns.",
            ),
            AICapabilityStatus(
                feature="Parallel Realities",
                table_dependencies=["testimonies", "claims", "contradictions"],
                description="Generates side-by-side witness reconstructions clearly labeled as interpretations.",
            ),
            AICapabilityStatus(
                feature="Fragmented Timeline",
                table_dependencies=["timeline_events", "claims"],
                description="Builds branching chronological timelines highlighting agreed and disputed moments.",
            ),
            AICapabilityStatus(
                feature="Memory Echoes",
                table_dependencies=["evidence", "claim_sources"],
                description="Transcribes audio evidence with timestamped excerpts linked to claims.",
            ),
            AICapabilityStatus(
                feature="Multimodal Evidence Inspector",
                table_dependencies=["evidence", "claim_sources"],
                description="Extracts structured observations from photographs, PDFs, and documents.",
            ),
            AICapabilityStatus(
                feature="Memory Evolution",
                table_dependencies=["testimony_versions"],
                description="Compares recollection revisions over time across saved versions.",
            ),
            AICapabilityStatus(
                feature="Generative 3D Museum",
                table_dependencies=["exhibitions", "evidence", "testimonies"],
                description="Curates spatial 3D gallery layouts from approved exhibition artifacts.",
            ),
        ],
    )


@router.post(
    "/{exhibition_id}/analyze-contradictions",
    response_model=AIPlaceholderResponse,
    status_code=status.HTTP_501_NOT_IMPLEMENTED,
    summary="Phase 3 stub for triggering server-side AI contradiction analysis",
)
async def trigger_contradiction_analysis(
    exhibition_id: str,
    _payload: ContradictionAnalysisRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AIPlaceholderResponse:
    assert_exhibition_role(exhibition_id, user, ["curator"])
    return AIPlaceholderResponse(
        message="Database tables and pgvector columns are prepared; live generative AI extraction activates in Phase 3.",
        exhibition_id=exhibition_id,
        prepared_schema_tables=["claims", "claim_sources", "contradictions", "timeline_events"],
        requested_by=user.id,
    )
