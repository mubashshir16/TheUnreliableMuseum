from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", summary="Service and configuration health check")
async def health_check() -> dict:
    settings = get_settings()
    return {
        "status": "ok",
        "service": "the-unreliable-museum-api",
        "environment": settings.app_env,
        "supabase_configured": settings.supabase_configured,
        "ai_provider_configured": bool(
            settings.gemini_api_key or settings.openai_api_key
        ),
    }
