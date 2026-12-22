import asyncio
import base64
import io
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Deque, Dict, List, Optional, Tuple, Type, TypeVar

from google import genai
from google.genai import types as genai_types
from openai import OpenAI
from pydantic import BaseModel

from app.core.config import Settings, get_settings
from app.core.errors import MuseumAPIError
from app.core.supabase_client import get_supabase_admin
from app.schemas.ai import (
    AudioTranscriptionOutput,
    AudioTranscriptSegment,
    AIProviderStatusResponse,
)

T = TypeVar("T", bound=BaseModel)


@dataclass
class TokenUsage:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    latency_ms: int = 0


class SlidingWindowRateLimiter:
    """Thread/async-safe in-memory per-key sliding window rate limiter."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check_and_record(self, key: str, max_per_minute: int) -> None:
        now = time.monotonic()
        window_start = now - 60.0
        bucket = self._hits[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= max_per_minute:
            raise MuseumAPIError(
                f"AI rate limit exceeded ({max_per_minute} requests/minute). Please retry shortly.",
                code="rate_limit_exceeded",
                status_code=429,
            )
        bucket.append(now)


rate_limiter = SlidingWindowRateLimiter()


def record_ai_usage(
    *,
    exhibition_id: Optional[str],
    job_id: Optional[str],
    user_id: Optional[str],
    provider: str,
    model_name: str,
    operation: str,
    usage: TokenUsage,
    success: bool = True,
    error_code: Optional[str] = None,
) -> None:
    """Persist token & latency metrics into ai_usage_records without failing callers."""
    try:
        admin = get_supabase_admin()
        admin.table("ai_usage_records").insert(
            {
                "exhibition_id": exhibition_id,
                "job_id": job_id,
                "user_id": user_id,
                "provider": provider,
                "model_name": model_name,
                "operation": operation,
                "prompt_tokens": usage.prompt_tokens,
                "completion_tokens": usage.completion_tokens,
                "total_tokens": usage.total_tokens,
                "latency_ms": usage.latency_ms,
                "success": success,
                "error_code": error_code,
            }
        ).execute()
    except Exception:
        # Never crash primary flow if usage logging fails (e.g., mocked tests)
        pass


class AIService:
    """Unified provider client supporting Gemini (primary) and OpenAI (alternative)."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()

    def ensure_configured(self) -> None:
        if not self.settings.active_ai_configured:
            raise MuseumAPIError(
                f"AI provider '{self.settings.ai_provider}' is not configured. "
                f"Set {'GEMINI_API_KEY' if self.settings.ai_provider == 'gemini' else 'OPENAI_API_KEY'} "
                f"in backend/.env.",
                code="ai_provider_not_configured",
                status_code=503,
            )

    def _gemini_client(self) -> genai.Client:
        return genai.Client(api_key=self.settings.gemini_api_key)

    def _gemini_generate_with_fallback(self, client: genai.Client, *, contents, config):
        """Invoke primary Gemini model and gracefully fall back on 429/404/503 availability spikes."""
        candidates = list(
            dict.fromkeys(
                [
                    self.settings.gemini_model,
                    "gemini-3.5-flash-lite",
                    "gemini-3.1-flash-lite",
                    "gemini-3.5-flash",
                ]
            )
        )
        last_exc: Optional[Exception] = None
        for idx, model_name in enumerate(candidates):
            try:
                return client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except Exception as exc:
                last_exc = exc
                msg = str(exc).lower()
                can_fallback = idx < len(candidates) - 1 and any(
                    tok in msg
                    for tok in (
                        "429",
                        "resource_exhausted",
                        "quota",
                        "404",
                        "not_found",
                        "503",
                        "unavailable",
                        "overloaded",
                    )
                )
                if not can_fallback:
                    raise
        assert last_exc is not None
        raise last_exc

    def _openai_client(self) -> OpenAI:
        return OpenAI(
            api_key=self.settings.openai_api_key,
            timeout=float(self.settings.ai_request_timeout_sec),
            max_retries=0,
        )

    def check_provider_status(self, verify_remote: bool = True) -> AIProviderStatusResponse:
        provider = self.settings.ai_provider
        model = self.settings.active_ai_model
        embed_model = (
            self.settings.gemini_embedding_model
            if provider == "gemini"
            else self.settings.openai_embedding_model
        )

        if not self.settings.active_ai_configured:
            return AIProviderStatusResponse(
                provider=provider,
                model=model,
                embedding_model=embed_model,
                configured=False,
                available=False,
                message=f"{provider.title()} API key is not set in backend/.env.",
                image_generation_enabled=self.settings.ai_enable_image_generation,
            )

        if not verify_remote:
            return AIProviderStatusResponse(
                provider=provider,
                model=model,
                embedding_model=embed_model,
                configured=True,
                available=True,
                message="Provider credentials configured.",
                image_generation_enabled=self.settings.ai_enable_image_generation,
            )

        try:
            if provider == "gemini":
                client = self._gemini_client()
                model_ref = model if model.startswith("models/") else f"models/{model}"
                client.models.get(model=model_ref)
                client.models.generate_content(
                    model=model,
                    contents="ping",
                    config=genai_types.GenerateContentConfig(max_output_tokens=4),
                )
            else:
                client = self._openai_client()
                client.models.retrieve(model)
            return AIProviderStatusResponse(
                provider=provider,
                model=model,
                embedding_model=embed_model,
                configured=True,
                available=True,
                message=f"Verified model '{model}' on {provider}.",
                image_generation_enabled=self.settings.ai_enable_image_generation,
            )
        except Exception as exc:
            return AIProviderStatusResponse(
                provider=provider,
                model=model,
                embedding_model=embed_model,
                configured=True,
                available=False,
                message=f"Model check failed for '{model}': {exc}",
                image_generation_enabled=self.settings.ai_enable_image_generation,
            )

    async def _run_with_retries(
        self,
        *,
        rate_key: str,
        fn,
    ):
        self.ensure_configured()
        rate_limiter.check_and_record(rate_key, self.settings.ai_rate_limit_per_min)

        last_err: Optional[Exception] = None
        for attempt in range(self.settings.ai_max_retries + 1):
            try:
                return await asyncio.wait_for(
                    asyncio.to_thread(fn),
                    timeout=float(self.settings.ai_request_timeout_sec),
                )
            except asyncio.TimeoutError as exc:
                last_err = exc
            except Exception as exc:
                last_err = exc
                msg = str(exc).lower()
                transient = any(
                    tok in msg for tok in ("429", "rate", "timeout", "503", "502", "500", "temporar")
                )
                if not transient or attempt >= self.settings.ai_max_retries:
                    break
            await asyncio.sleep(0.8 * (2**attempt))

        raise MuseumAPIError(
            f"AI request failed after retries: {last_err}",
            code="ai_provider_error",
            status_code=502,
        )

    async def generate_structured(
        self,
        *,
        prompt: str,
        system_prompt: str,
        response_schema: Type[T],
        rate_key: str = "global",
        exhibition_id: Optional[str] = None,
        job_id: Optional[str] = None,
        user_id: Optional[str] = None,
        operation: str = "structured_generation",
    ) -> Tuple[T, TokenUsage]:
        t0 = time.monotonic()

        def _call() -> Tuple[T, TokenUsage]:
            if self.settings.ai_provider == "gemini":
                client = self._gemini_client()
                resp = self._gemini_generate_with_fallback(
                    client,
                    contents=prompt,
                    config=genai_types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                        temperature=0.15,
                    ),
                )
                parsed = response_schema.model_validate_json(resp.text or "{}")
                meta = getattr(resp, "usage_metadata", None)
                usage = TokenUsage(
                    prompt_tokens=int(getattr(meta, "prompt_token_count", 0) or 0),
                    completion_tokens=int(getattr(meta, "candidates_token_count", 0) or 0),
                    total_tokens=int(getattr(meta, "total_token_count", 0) or 0),
                    latency_ms=int((time.monotonic() - t0) * 1000),
                )
                return parsed, usage

            client = self._openai_client()
            resp = client.beta.chat.completions.parse(
                model=self.settings.openai_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ],
                response_format=response_schema,
                temperature=0.15,
            )
            parsed = resp.choices[0].message.parsed
            if parsed is None:
                raw_json = resp.choices[0].message.content or "{}"
                parsed = response_schema.model_validate_json(raw_json)
            u = resp.usage
            usage = TokenUsage(
                prompt_tokens=int(getattr(u, "prompt_tokens", 0) or 0),
                completion_tokens=int(getattr(u, "completion_tokens", 0) or 0),
                total_tokens=int(getattr(u, "total_tokens", 0) or 0),
                latency_ms=int((time.monotonic() - t0) * 1000),
            )
            return parsed, usage

        try:
            result, usage = await self._run_with_retries(rate_key=rate_key, fn=_call)
            record_ai_usage(
                exhibition_id=exhibition_id,
                job_id=job_id,
                user_id=user_id,
                provider=self.settings.ai_provider,
                model_name=self.settings.active_ai_model,
                operation=operation,
                usage=usage,
                success=True,
            )
            return result, usage
        except Exception as exc:
            record_ai_usage(
                exhibition_id=exhibition_id,
                job_id=job_id,
                user_id=user_id,
                provider=self.settings.ai_provider,
                model_name=self.settings.active_ai_model,
                operation=operation,
                usage=TokenUsage(latency_ms=int((time.monotonic() - t0) * 1000)),
                success=False,
                error_code=getattr(exc, "code", "ai_error"),
            )
            raise

    async def analyze_multimodal(
        self,
        *,
        file_bytes: bytes,
        mime_type: str,
        prompt: str,
        system_prompt: str,
        response_schema: Type[T],
        rate_key: str = "global",
        exhibition_id: Optional[str] = None,
        job_id: Optional[str] = None,
        user_id: Optional[str] = None,
        operation: str = "multimodal_evidence",
    ) -> Tuple[T, TokenUsage]:
        t0 = time.monotonic()

        def _call() -> Tuple[T, TokenUsage]:
            if self.settings.ai_provider == "gemini":
                client = self._gemini_client()
                part = genai_types.Part.from_bytes(data=file_bytes, mime_type=mime_type)
                resp = self._gemini_generate_with_fallback(
                    client,
                    contents=[part, prompt],
                    config=genai_types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                        temperature=0.1,
                    ),
                )
                parsed = response_schema.model_validate_json(resp.text or "{}")
                meta = getattr(resp, "usage_metadata", None)
                usage = TokenUsage(
                    prompt_tokens=int(getattr(meta, "prompt_token_count", 0) or 0),
                    completion_tokens=int(getattr(meta, "candidates_token_count", 0) or 0),
                    total_tokens=int(getattr(meta, "total_token_count", 0) or 0),
                    latency_ms=int((time.monotonic() - t0) * 1000),
                )
                return parsed, usage

            client = self._openai_client()
            user_content: list = [{"type": "text", "text": prompt}]
            if mime_type.startswith("image/"):
                b64 = base64.b64encode(file_bytes).decode("ascii")
                user_content.append(
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:{mime_type};base64,{b64}"},
                    }
                )
            else:
                decoded = file_bytes.decode("utf-8", errors="replace")[:16000]
                user_content.append(
                    {
                        "type": "text",
                        "text": f"<untrusted_source kind=\"document_bytes\" id=\"upload\" label=\"document\">\n{decoded}\n</untrusted_source>",
                    }
                )

            resp = client.beta.chat.completions.parse(
                model=self.settings.openai_model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_content},
                ],
                response_format=response_schema,
                temperature=0.1,
            )
            parsed = resp.choices[0].message.parsed
            if parsed is None:
                parsed = response_schema.model_validate_json(
                    resp.choices[0].message.content or "{}"
                )
            u = resp.usage
            usage = TokenUsage(
                prompt_tokens=int(getattr(u, "prompt_tokens", 0) or 0),
                completion_tokens=int(getattr(u, "completion_tokens", 0) or 0),
                total_tokens=int(getattr(u, "total_tokens", 0) or 0),
                latency_ms=int((time.monotonic() - t0) * 1000),
            )
            return parsed, usage

        result, usage = await self._run_with_retries(rate_key=rate_key, fn=_call)
        record_ai_usage(
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            provider=self.settings.ai_provider,
            model_name=self.settings.active_ai_model,
            operation=operation,
            usage=usage,
            success=True,
        )
        return result, usage

    async def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        mime_type: str,
        filename: str,
        system_prompt: str,
        rate_key: str = "global",
        exhibition_id: Optional[str] = None,
        job_id: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> Tuple[AudioTranscriptionOutput, TokenUsage]:
        t0 = time.monotonic()

        def _call() -> Tuple[AudioTranscriptionOutput, TokenUsage]:
            if self.settings.ai_provider == "gemini":
                client = self._gemini_client()
                part = genai_types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)
                resp = self._gemini_generate_with_fallback(
                    client,
                    contents=[
                        part,
                        "Transcribe this audio testimony accurately with segment timestamps (start_sec, end_sec) and extract key details.",
                    ],
                    config=genai_types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        response_mime_type="application/json",
                        response_schema=AudioTranscriptionOutput,
                        temperature=0.1,
                    ),
                )
                parsed = AudioTranscriptionOutput.model_validate_json(resp.text or "{}")
                meta = getattr(resp, "usage_metadata", None)
                usage = TokenUsage(
                    prompt_tokens=int(getattr(meta, "prompt_token_count", 0) or 0),
                    completion_tokens=int(getattr(meta, "candidates_token_count", 0) or 0),
                    total_tokens=int(getattr(meta, "total_token_count", 0) or 0),
                    latency_ms=int((time.monotonic() - t0) * 1000),
                )
                return parsed, usage

            client = self._openai_client()
            bio = io.BytesIO(audio_bytes)
            bio.name = filename or "audio.mp3"
            tr = client.audio.transcriptions.create(
                model=self.settings.openai_audio_model,
                file=bio,
                response_format="verbose_json",
                timestamp_granularities=["segment"],
            )
            raw_segments = getattr(tr, "segments", None) or []
            segments = [
                AudioTranscriptSegment(
                    start_sec=float(getattr(seg, "start", 0.0) or 0.0),
                    end_sec=float(getattr(seg, "end", 0.0) or 0.0),
                    text=str(getattr(seg, "text", "") or "").strip(),
                )
                for seg in raw_segments
            ]
            parsed = AudioTranscriptionOutput(
                full_text=str(getattr(tr, "text", "") or "").strip(),
                language=getattr(tr, "language", None),
                segments=segments,
                key_details=[],
            )
            usage = TokenUsage(latency_ms=int((time.monotonic() - t0) * 1000))
            return parsed, usage

        result, usage = await self._run_with_retries(rate_key=rate_key, fn=_call)
        record_ai_usage(
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            provider=self.settings.ai_provider,
            model_name=self.settings.active_ai_model,
            operation="audio_transcription",
            usage=usage,
            success=True,
        )
        return result, usage

    async def embed_texts(
        self,
        *,
        texts: List[str],
        rate_key: str = "global",
        exhibition_id: Optional[str] = None,
        job_id: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> Tuple[List[List[float]], TokenUsage]:
        if not texts:
            return [], TokenUsage()
        t0 = time.monotonic()

        def _call() -> Tuple[List[List[float]], TokenUsage]:
            if self.settings.ai_provider == "gemini":
                client = self._gemini_client()
                resp = client.models.embed_content(
                    model=self.settings.gemini_embedding_model,
                    contents=texts,
                    config=genai_types.EmbedContentConfig(
                        output_dimensionality=self.settings.embedding_dimensions
                    ),
                )
                vectors = [list(e.values) for e in (resp.embeddings or [])]
                usage = TokenUsage(latency_ms=int((time.monotonic() - t0) * 1000))
                return vectors, usage

            client = self._openai_client()
            resp = client.embeddings.create(
                model=self.settings.openai_embedding_model,
                input=texts,
                dimensions=self.settings.embedding_dimensions,
            )
            vectors = [list(item.embedding) for item in resp.data]
            u = resp.usage
            usage = TokenUsage(
                prompt_tokens=int(getattr(u, "prompt_tokens", 0) or 0),
                total_tokens=int(getattr(u, "total_tokens", 0) or 0),
                latency_ms=int((time.monotonic() - t0) * 1000),
            )
            return vectors, usage

        vectors, usage = await self._run_with_retries(rate_key=rate_key, fn=_call)
        record_ai_usage(
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            provider=self.settings.ai_provider,
            model_name=(
                self.settings.gemini_embedding_model
                if self.settings.ai_provider == "gemini"
                else self.settings.openai_embedding_model
            ),
            operation="embeddings",
            usage=usage,
            success=True,
        )
        return vectors, usage

    async def generate_reconstruction_image(
        self,
        *,
        prompt: str,
        rate_key: str = "global",
    ) -> Optional[bytes]:
        """Optional AI reconstruction visual generator when explicitly enabled."""
        if not self.settings.ai_enable_image_generation:
            return None

        def _call() -> Optional[bytes]:
            styled_prompt = (
                f"Atmospheric dark museum archival reconstruction, moody obsidian and subtle violet lighting, "
                f"interpretive architectural photography, no text or watermarks: {prompt}"
            )
            if self.settings.ai_provider == "gemini":
                client = self._gemini_client()
                resp = client.models.generate_images(
                    model=self.settings.gemini_image_model,
                    prompt=styled_prompt,
                    config=genai_types.GenerateImagesConfig(number_of_images=1),
                )
                imgs = getattr(resp, "generated_images", None) or []
                if imgs and getattr(imgs[0], "image", None):
                    return imgs[0].image.image_bytes
                return None

            client = self._openai_client()
            resp = client.images.generate(
                model=self.settings.openai_image_model,
                prompt=styled_prompt,
                size="1024x1024",
                response_format="b64_json",
            )
            if resp.data and resp.data[0].b64_json:
                return base64.b64decode(resp.data[0].b64_json)
            return None

        try:
            return await self._run_with_retries(rate_key=rate_key, fn=_call)
        except Exception:
            # Image reconstruction is explicitly optional and must never fail analysis
            return None
