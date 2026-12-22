from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.ai.pipeline import recover_interrupted_ai_jobs
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.routers import (
    ai,
    auth,
    evidence,
    exhibitions,
    health,
    interpretations,
    invitations,
    testimonies,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    recover_interrupted_ai_jobs()
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="The Unreliable Museum API",
        version="0.3.0",
        description=(
            "Modular REST API for The Unreliable Museum — managing curator studios, "
            "contributor testimonies with version history, private Supabase Storage evidence, "
            "Generative AI contradiction analysis, RAG search, and visitor interpretations."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def security_and_cache_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )
        # Keep private/authenticated API payloads strictly out of shared caches
        path = request.url.path
        has_auth = bool(request.headers.get("authorization"))
        if path == "/api/v1/health" and not has_auth:
            response.headers.setdefault("Cache-Control", "public, max-age=30")
        else:
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    register_exception_handlers(app)

    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(exhibitions.router, prefix=api_prefix)
    app.include_router(invitations.router, prefix=api_prefix)
    app.include_router(testimonies.router, prefix=api_prefix)
    app.include_router(evidence.router, prefix=api_prefix)
    app.include_router(interpretations.router, prefix=api_prefix)
    app.include_router(ai.router, prefix=api_prefix)

    return app


app = create_app()
