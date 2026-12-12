import re
from typing import List, Optional

from app.ai.prompts import RAG_SYSTEM_PROMPT
from app.ai.providers import AIService
from app.ai.sanitizer import wrap_untrusted_source
from app.core.config import get_settings
from app.core.errors import ForbiddenError, NotFoundError
from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import AuthenticatedUser, get_user_exhibition_role
from app.schemas.ai import AIAskResponse, RAGAnswerOutput, RAGCitation


def _lexical_fallback_search(
    *,
    exhibition_id: str,
    question: str,
    include_unapproved: bool,
    top_k: int,
) -> List[RAGCitation]:
    """Deterministic fallback across authorized sources when vector embeddings are empty."""
    admin = get_supabase_admin()
    terms = set(re.findall(r"[a-z0-9]{3,}", question.lower()))
    hits: List[RAGCitation] = []

    t_query = admin.table("testimonies").select("*").eq("exhibition_id", exhibition_id)
    if not include_unapproved:
        t_query = t_query.eq("status", "approved")
    for t in t_query.execute().data or []:
        words = set(re.findall(r"[a-z0-9]{3,}", t["content"].lower()))
        score = len(terms & words) / max(len(terms), 1)
        if score > 0 or not terms:
            hits.append(
                RAGCitation(
                    source_kind="testimony",
                    source_id=t["id"],
                    title=t["witness_name"],
                    snippet=t["content"][:500],
                    similarity=round(score, 3),
                )
            )

    e_query = admin.table("evidence").select("*").eq("exhibition_id", exhibition_id)
    if not include_unapproved:
        e_query = e_query.eq("status", "approved")
    for e in e_query.execute().data or []:
        blob = f"{e['title']} {e.get('description') or ''} {e['original_filename']}"
        words = set(re.findall(r"[a-z0-9]{3,}", blob.lower()))
        score = len(terms & words) / max(len(terms), 1)
        if score > 0:
            hits.append(
                RAGCitation(
                    source_kind="evidence",
                    source_id=e["id"],
                    title=e["title"],
                    snippet=blob[:500],
                    similarity=round(score, 3),
                )
            )

    hits.sort(key=lambda h: h.similarity, reverse=True)
    return hits[:top_k]


async def answer_exhibition_question(
    *,
    exhibition_id: str,
    question: str,
    top_k: int,
    user: Optional[AuthenticatedUser],
    ai: Optional[AIService] = None,
) -> AIAskResponse:
    """Strictly exhibition-scoped Semantic Search + RAG Q&A."""
    ai = ai or AIService()
    settings = get_settings()
    admin = get_supabase_admin()

    ex_res = (
        admin.table("exhibitions")
        .select("id, title, status")
        .eq("id", exhibition_id)
        .limit(1)
        .execute()
    )
    if not ex_res.data:
        raise NotFoundError("Exhibition not found.")
    exhibition = ex_res.data[0]

    role = get_user_exhibition_role(exhibition_id, user.id) if user else None
    if exhibition["status"] != "published" and role not in ("curator", "contributor"):
        raise ForbiddenError("You do not have permission to search this draft exhibition.")

    include_unapproved = role == "curator"

    ai.ensure_configured()
    q_vecs, _ = await ai.embed_texts(
        texts=[question],
        rate_key=f"rag:{user.id if user else 'anon'}:{exhibition_id}",
        exhibition_id=exhibition_id,
        user_id=user.id if user else None,
    )

    citations: List[RAGCitation] = []
    if q_vecs:
        try:
            rpc_res = admin.rpc(
                "match_exhibition_sources",
                {
                    "target_exhibition_id": exhibition_id,
                    "query_embedding": q_vecs[0],
                    "match_count": max(top_k * 2, 12),
                    "include_unapproved": include_unapproved,
                },
            ).execute()
            raw_rows = rpc_res.data or []
            # Prioritize primary testimonies, audio, and evidence alongside claims
            primary = [r for r in raw_rows if r["source_kind"] in ("testimony", "audio_transcript", "evidence")]
            secondary = [r for r in raw_rows if r["source_kind"] == "claim"]
            ordered = (primary[:top_k] + secondary)[:top_k]
            for row in ordered:
                citations.append(
                    RAGCitation(
                        source_kind=row["source_kind"],
                        source_id=str(row["source_id"]),
                        title=row["title"],
                        snippet=row["snippet"],
                        similarity=float(row.get("similarity") or 0.0),
                    )
                )
        except Exception:
            citations = []

    if not citations:
        citations = _lexical_fallback_search(
            exhibition_id=exhibition_id,
            question=question,
            include_unapproved=include_unapproved,
            top_k=top_k,
        )

    if not citations:
        return AIAskResponse(
            sufficient_evidence=False,
            answer="Insufficient authorized evidence in this exhibition to answer that question.",
            uncertainty_note="No approved testimonies, transcripts, or evidence matched your query.",
            citations=[],
            provider=settings.ai_provider,
            model=settings.active_ai_model,
        )

    # Also include authorized contradiction summaries when available so relational queries stay grounded
    rel_q = admin.table("contradictions").select("id, relationship_class, explanation").eq("exhibition_id", exhibition_id)
    if not include_unapproved:
        rel_q = rel_q.eq("review_status", "approved")
    rel_rows = rel_q.limit(6).execute().data or []

    context_parts = [
        wrap_untrusted_source(c.source_kind, c.source_id, c.title, c.snippet)
        for c in citations
    ]
    for r in rel_rows:
        context_parts.append(
            wrap_untrusted_source(
                "contradiction_analysis",
                r["id"],
                f"Detected {r['relationship_class']}",
                r["explanation"],
            )
        )
    context_blocks = "\n\n".join(context_parts)
    prompt = (
        f"Exhibition: {exhibition['title']}\n"
        f"Question: {question}\n\n"
        f"Authorized Sources:\n{context_blocks}"
    )

    rag_out, _ = await ai.generate_structured(
        prompt=prompt,
        system_prompt=RAG_SYSTEM_PROMPT,
        response_schema=RAGAnswerOutput,
        rate_key=f"rag:{user.id if user else 'anon'}:{exhibition_id}",
        exhibition_id=exhibition_id,
        user_id=user.id if user else None,
        operation="rag_question",
    )

    # Filter citations strictly to authorized retrieved source IDs
    cited_set = set(rag_out.cited_source_ids)
    verified_citations = [c for c in citations if c.source_id in cited_set] or (
        citations[:3] if rag_out.sufficient_evidence else []
    )

    return AIAskResponse(
        sufficient_evidence=rag_out.sufficient_evidence,
        answer=rag_out.answer,
        uncertainty_note=rag_out.uncertainty_note,
        citations=verified_citations if rag_out.sufficient_evidence else [],
        provider=settings.ai_provider,
        model=settings.active_ai_model,
    )
