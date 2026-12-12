import hashlib
import json
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.ai.prompts import (
    AI_CURATOR_SYSTEM_PROMPT,
    AUDIO_TRANSCRIPTION_SYSTEM_PROMPT,
    CONTRADICTION_SYSTEM_PROMPT,
    FRAGMENTED_TIMELINE_SYSTEM_PROMPT,
    MEMORY_EVOLUTION_SYSTEM_PROMPT,
    MULTIMODAL_EVIDENCE_SYSTEM_PROMPT,
    PARALLEL_REALITIES_SYSTEM_PROMPT,
)
from app.ai.providers import AIService, TokenUsage
from app.ai.sanitizer import (
    find_grounded_fallback_excerpt,
    verify_excerpt_in_source,
    wrap_untrusted_source,
)
from app.core.config import get_settings
from app.core.errors import MuseumAPIError, NotFoundError
from app.core.supabase_client import get_supabase_admin
from app.middleware.auth import log_activity
from app.schemas.ai import (
    AudioTranscriptionOutput,
    ContradictionEngineOutput,
    CuratorPackOutput,
    FragmentedTimelineOutput,
    Gallery3DExhibitSpot,
    Gallery3DManifestOutput,
    MemoryEvolutionOutput,
    MultimodalEvidenceOutput,
    ParallelRealitiesOutput,
)


def compute_source_fingerprint(
    testimonies: List[dict], evidence: List[dict]
) -> str:
    """Hash semantic source content/status only (never embedding/ai_processed timestamps)."""
    payload = {
        "testimonies": [
            {
                "id": t["id"],
                "v": t.get("current_version", 1),
                "s": t.get("status", "approved"),
                "c": hashlib.sha256((t.get("content") or "").encode("utf-8")).hexdigest()[:16],
            }
            for t in sorted(testimonies, key=lambda x: x["id"])
        ],
        "evidence": [
            {
                "id": e["id"],
                "sha": e.get("checksum_sha256", ""),
                "s": e.get("status", "approved"),
                "t": e.get("title", ""),
            }
            for e in sorted(evidence, key=lambda x: x["id"])
        ],
    }
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()


def _update_job(job_id: str, **fields: Any) -> None:
    admin = get_supabase_admin()
    admin.table("ai_analysis_jobs").update(fields).eq("id", job_id).execute()


def _merge_usage(acc: Dict[str, int], u: TokenUsage) -> None:
    acc["prompt_tokens"] = acc.get("prompt_tokens", 0) + u.prompt_tokens
    acc["completion_tokens"] = acc.get("completion_tokens", 0) + u.completion_tokens
    acc["total_tokens"] = acc.get("total_tokens", 0) + u.total_tokens


async def inspect_single_evidence(
    *,
    exhibition_id: str,
    evidence_row: dict,
    user_id: str,
    ai: Optional[AIService] = None,
    job_id: Optional[str] = None,
) -> dict:
    """Process one uploaded evidence file (audio transcription or multimodal inspection)."""
    ai = ai or AIService()
    ai.ensure_configured()
    settings = get_settings()
    admin = get_supabase_admin()

    file_bytes: bytes = admin.storage.from_(evidence_row["storage_bucket"]).download(
        evidence_row["storage_path"]
    )
    mime_type = evidence_row["mime_type"]
    ev_type = evidence_row["evidence_type"]

    # Fetch existing approved claims for linking
    existing_claims = (
        admin.table("claims")
        .select("id, claim_text")
        .eq("exhibition_id", exhibition_id)
        .execute()
        .data
        or []
    )
    claim_context = "\n".join(
        f"- {c['id']}: {c['claim_text']}" for c in existing_claims[:40]
    )

    if ev_type == "audio":
        tr_out, _usage = await ai.transcribe_audio(
            audio_bytes=file_bytes,
            mime_type=mime_type,
            filename=evidence_row["original_filename"],
            system_prompt=AUDIO_TRANSCRIPTION_SYSTEM_PROMPT,
            rate_key=f"user:{user_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
        )
        vecs, _ = await ai.embed_texts(
            texts=[tr_out.full_text[:6000]] if tr_out.full_text else [],
            rate_key=f"user:{user_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
        )
        record = {
            "evidence_id": evidence_row["id"],
            "exhibition_id": exhibition_id,
            "provider": settings.ai_provider,
            "model_name": settings.active_ai_model,
            "full_text": tr_out.full_text,
            "language": tr_out.language,
            "segments": [s.model_dump() for s in tr_out.segments],
            "key_details": tr_out.key_details,
            "review_status": "pending",
            "embedding": vecs[0] if vecs else None,
        }
        res = (
            admin.table("audio_transcripts")
            .upsert(record, on_conflict="evidence_id")
            .execute()
        )
        admin.table("evidence").update(
            {
                "ai_processed_at": datetime.now(timezone.utc).isoformat(),
                "ai_review_status": "pending",
            }
        ).eq("id", evidence_row["id"]).execute()
        return {"kind": "audio_transcript", "record": res.data[0]}

    # Image / PDF / Document multimodal inspection
    prompt = (
        f"Inspect this museum evidence item titled '{evidence_row['title']}' "
        f"(type: {ev_type}, filename: {evidence_row['original_filename']}).\n"
        f"Existing exhibition claims (link only if directly relevant):\n{claim_context or 'None yet.'}"
    )
    obs_out, _usage = await ai.analyze_multimodal(
        file_bytes=file_bytes,
        mime_type=mime_type,
        prompt=prompt,
        system_prompt=MULTIMODAL_EVIDENCE_SYSTEM_PROMPT,
        response_schema=MultimodalEvidenceOutput,
        rate_key=f"user:{user_id}",
        exhibition_id=exhibition_id,
        job_id=job_id,
        user_id=user_id,
    )
    valid_claim_ids = {c["id"] for c in existing_claims}
    linked = [cid for cid in obs_out.related_claim_ids if cid in valid_claim_ids]

    record = {
        "evidence_id": evidence_row["id"],
        "exhibition_id": exhibition_id,
        "provider": settings.ai_provider,
        "model_name": settings.active_ai_model,
        "visible_observations": obs_out.visible_observations,
        "extracted_text": obs_out.extracted_text,
        "detected_dates": obs_out.detected_dates,
        "detected_locations": obs_out.detected_locations,
        "ai_interpretations": obs_out.ai_interpretations,
        "linked_claim_ids": linked,
        "review_status": "pending",
    }
    res = (
        admin.table("evidence_observations")
        .upsert(record, on_conflict="evidence_id")
        .execute()
    )
    summary_text = " ".join(obs_out.visible_observations[:3])
    if obs_out.extracted_text:
        summary_text = f"{summary_text} {obs_out.extracted_text[:2000]}".strip()
    ev_vecs, _ = await ai.embed_texts(
        texts=[f"{evidence_row['title']}: {summary_text}"] if summary_text else [],
        rate_key=f"user:{user_id}",
        exhibition_id=exhibition_id,
        job_id=job_id,
        user_id=user_id,
    )
    admin.table("evidence").update(
        {
            "ai_observations": obs_out.model_dump(),
            "ai_processed_at": datetime.now(timezone.utc).isoformat(),
            "ai_review_status": "pending",
            **({"embedding": ev_vecs[0]} if ev_vecs else {}),
        }
    ).eq("id", evidence_row["id"]).execute()

    return {"kind": "evidence_observation", "record": res.data[0]}


async def run_memory_evolution_for_exhibition(
    *,
    exhibition_id: str,
    user_id: str,
    testimony_id: Optional[str] = None,
    job_id: Optional[str] = None,
    ai: Optional[AIService] = None,
) -> List[dict]:
    """Compare successive testimony_versions without altering original testimonies."""
    ai = ai or AIService()
    ai.ensure_configured()
    admin = get_supabase_admin()

    t_query = (
        admin.table("testimonies")
        .select("*")
        .eq("exhibition_id", exhibition_id)
        .eq("status", "approved")
    )
    if testimony_id:
        t_query = t_query.eq("id", testimony_id)
    testimonies = t_query.execute().data or []

    reports: List[dict] = []
    for t in testimonies:
        versions = (
            admin.table("testimony_versions")
            .select("*")
            .eq("testimony_id", t["id"])
            .order("version_number", desc=False)
            .execute()
            .data
            or []
        )
        if len(versions) < 2:
            continue

        older = versions[-2]
        newer = versions[-1]
        prompt = (
            f"Compare version {older['version_number']} and version {newer['version_number']} "
            f"of witness '{t['witness_name']}'.\n"
            + wrap_untrusted_source(
                "testimony_older",
                f"{t['id']}_v{older['version_number']}",
                f"{t['witness_name']} v{older['version_number']}",
                older["content"],
            )
            + "\n"
            + wrap_untrusted_source(
                "testimony_newer",
                f"{t['id']}_v{newer['version_number']}",
                f"{t['witness_name']} v{newer['version_number']}",
                newer["content"],
            )
        )
        evo_out, _ = await ai.generate_structured(
            prompt=prompt,
            system_prompt=MEMORY_EVOLUTION_SYSTEM_PROMPT,
            response_schema=MemoryEvolutionOutput,
            rate_key=f"user:{user_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            operation="memory_evolution",
        )
        inserted = (
            admin.table("memory_evolution_reports")
            .insert(
                {
                    "exhibition_id": exhibition_id,
                    "testimony_id": t["id"],
                    "analysis_job_id": job_id,
                    "from_version": older["version_number"],
                    "to_version": newer["version_number"],
                    "added_details": evo_out.added_details,
                    "removed_details": evo_out.removed_details,
                    "modified_statements": evo_out.modified_statements,
                    "changed_timestamps": evo_out.changed_timestamps,
                    "emerging_contradictions": evo_out.emerging_contradictions,
                    "consistent_recollections": evo_out.consistent_recollections,
                    "summary": evo_out.summary,
                    "review_status": "pending",
                }
            )
            .execute()
            .data[0]
        )
        reports.append(inserted)
    return reports


def build_gallery_3d_manifest(
    *,
    exhibition: dict,
    testimonies: List[dict],
    evidence: List[dict],
    contradictions: List[dict],
) -> Gallery3DManifestOutput:
    """Arrange approved exhibition data into structured spatial 3D coordinates."""
    spots: List[Gallery3DExhibitSpot] = []

    for idx, t in enumerate(testimonies[:8]):
        wing = "left_wing" if idx % 2 == 0 else "right_wing"
        x = -4.2 if idx % 2 == 0 else 4.2
        z = -2.0 * (idx // 2)
        rot_y = 0.55 if idx % 2 == 0 else -0.55
        spots.append(
            Gallery3DExhibitSpot(
                spot_id=f"witness-{idx + 1}",
                title=t["witness_name"],
                room_zone=wing,
                position=[x, 1.4, z],
                rotation=[0.0, rot_y, 0.0],
                item_kind="testimony",
                item_id=t["id"],
                plaque_text=(t.get("summary") or t["content"][:160]),
                perspective_group=t.get("perspective_label") or t.get("witness_role"),
            )
        )

    for idx, ev in enumerate(evidence[:8]):
        kind = "echo" if ev["evidence_type"] == "audio" else "evidence"
        zone = "echo_alcove" if kind == "echo" else "timeline_corridor"
        x = -1.8 + (idx % 3) * 1.8
        z = -5.5 - (idx // 3) * 2.2
        spots.append(
            Gallery3DExhibitSpot(
                spot_id=f"artifact-{idx + 1}",
                title=ev["title"],
                room_zone=zone,
                position=[x, 1.25, z],
                rotation=[0.0, 0.0, 0.0],
                item_kind=kind,
                item_id=ev["id"],
                plaque_text=ev.get("description") or ev["original_filename"],
            )
        )

    for idx, c in enumerate(contradictions[:4]):
        spots.append(
            Gallery3DExhibitSpot(
                spot_id=f"fracture-{idx + 1}",
                title=f"Contradiction {idx + 1}",
                room_zone="center_monolith",
                position=[0.0, 0.9 + idx * 0.45, -1.5],
                rotation=[0.0, idx * 0.4, 0.0],
                item_kind="contradiction",
                item_id=c["id"],
                plaque_text=c["explanation"][:180],
            )
        )

    return Gallery3DManifestOutput(
        exhibition_id=exhibition["id"],
        room_title=exhibition["title"],
        curatorial_theme=exhibition.get("category") or "Memory",
        spots=spots,
    )


async def run_exhibition_analysis_job(
    *,
    job_id: str,
    exhibition_id: str,
    user_id: str,
    analysis_version: int,
    source_fingerprint: str,
    include_images: bool = False,
) -> None:
    """Execute full multi-stage Phase 3 AI analysis in the background."""
    ai = AIService()
    settings = get_settings()
    admin = get_supabase_admin()
    usage_totals: Dict[str, int] = {
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "total_tokens": 0,
    }
    stages_done: List[str] = []

    try:
        _update_job(
            job_id,
            status="running",
            progress_percent=5,
            current_stage="loading_sources",
            started_at=datetime.now(timezone.utc).isoformat(),
        )

        ex_row = (
            admin.table("exhibitions").select("*").eq("id", exhibition_id).single().execute().data
        )
        if not ex_row:
            raise NotFoundError("Exhibition not found.")

        testimonies = (
            admin.table("testimonies")
            .select("*")
            .eq("exhibition_id", exhibition_id)
            .eq("status", "approved")
            .order("created_at", desc=False)
            .execute()
            .data
            or []
        )
        evidence_list = (
            admin.table("evidence")
            .select("*")
            .eq("exhibition_id", exhibition_id)
            .eq("status", "approved")
            .order("display_order", desc=False)
            .execute()
            .data
            or []
        )

        if not testimonies and not evidence_list:
            raise MuseumAPIError(
                "Approve at least one witness testimony or evidence file before running AI analysis.",
                code="no_approved_sources",
                status_code=400,
            )

        # Stage 1: Evidence inspection & audio transcription for unprocessed files
        _update_job(
            job_id,
            progress_percent=15,
            current_stage="evidence_and_audio",
        )
        for ev in evidence_list:
            if not ev.get("ai_processed_at"):
                try:
                    await inspect_single_evidence(
                        exhibition_id=exhibition_id,
                        evidence_row=ev,
                        user_id=user_id,
                        ai=ai,
                        job_id=job_id,
                    )
                except Exception:
                    # Keep analysis moving for other sources while leaving unprocessed flag intact
                    pass
        stages_done.append("evidence_and_audio")

        # Refresh observations & audio transcripts for grounded context
        obs_rows = (
            admin.table("evidence_observations")
            .select("*")
            .eq("exhibition_id", exhibition_id)
            .execute()
            .data
            or []
        )
        tr_rows = (
            admin.table("audio_transcripts")
            .select("*")
            .eq("exhibition_id", exhibition_id)
            .execute()
            .data
            or []
        )
        obs_by_ev = {o["evidence_id"]: o for o in obs_rows}
        tr_by_ev = {tr["evidence_id"]: tr for tr in tr_rows}

        source_texts_by_id: Dict[str, str] = {}
        source_blocks: List[str] = []

        for t in testimonies:
            source_texts_by_id[t["id"]] = t["content"]
            source_blocks.append(
                wrap_untrusted_source(
                    "testimony",
                    t["id"],
                    f"{t['witness_name']} ({t.get('witness_role') or 'Witness'})",
                    t["content"],
                )
            )

        for ev in evidence_list:
            parts = [ev.get("description") or ev["original_filename"]]
            if ev["id"] in obs_by_ev:
                obs = obs_by_ev[ev["id"]]
                if obs.get("visible_observations"):
                    parts.append("Visible: " + "; ".join(obs["visible_observations"]))
                if obs.get("extracted_text"):
                    parts.append("OCR: " + obs["extracted_text"])
            if ev["id"] in tr_by_ev:
                parts.append("Transcript: " + tr_by_ev[ev["id"]]["full_text"])
            joined = "\n".join(parts)
            source_texts_by_id[ev["id"]] = joined
            source_blocks.append(
                wrap_untrusted_source(
                    "evidence",
                    ev["id"],
                    f"{ev['title']} ({ev['evidence_type']})",
                    joined,
                )
            )

        joined_sources = "\n\n".join(source_blocks)

        # Stage 2: Contradiction Engine
        _update_job(
            job_id,
            progress_percent=35,
            current_stage="contradiction_engine",
            stages_completed=stages_done,
        )
        ce_prompt = (
            f"Exhibition: {ex_row['title']} ({ex_row.get('location') or 'Location unspecified'}, "
            f"{ex_row.get('event_date') or 'Date unspecified'})\n"
            f"Description: {ex_row['description']}\n\n"
            f"Analyze the following approved sources:\n{joined_sources}"
        )
        ce_out, u_ce = await ai.generate_structured(
            prompt=ce_prompt,
            system_prompt=CONTRADICTION_SYSTEM_PROMPT,
            response_schema=ContradictionEngineOutput,
            rate_key=f"exhibition:{exhibition_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            operation="contradiction_engine",
        )
        _merge_usage(usage_totals, u_ce)

        # Clear prior unapproved/older claims for fresh analysis_version cleanly
        admin.table("contradictions").delete().eq("exhibition_id", exhibition_id).execute()
        admin.table("claims").delete().eq("exhibition_id", exhibition_id).execute()

        claim_texts = [c.claim_text for c in ce_out.claims]
        claim_embeddings, u_emb = await ai.embed_texts(
            texts=claim_texts,
            rate_key=f"exhibition:{exhibition_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
        )
        _merge_usage(usage_totals, u_emb)

        local_to_db_claim: Dict[str, str] = {}
        valid_testimony_ids = {t["id"] for t in testimonies}
        valid_evidence_ids = {e["id"] for e in evidence_list}

        for idx, c in enumerate(ce_out.claims):
            emb = claim_embeddings[idx] if idx < len(claim_embeddings) else None
            c_row = (
                admin.table("claims")
                .insert(
                    {
                        "exhibition_id": exhibition_id,
                        "analysis_job_id": job_id,
                        "analysis_version": analysis_version,
                        "claim_text": c.claim_text,
                        "status": c.status,
                        "confidence": c.confidence,
                        "topic": c.topic,
                        "ai_model": settings.active_ai_model,
                        "entities": c.entities.model_dump(),
                        "missing_info": c.missing_info,
                        "review_status": "pending",
                        "embedding": emb,
                    }
                )
                .execute()
                .data[0]
            )
            local_to_db_claim[c.local_id] = c_row["id"]

            # Citation verification before inserting claim_sources
            inserted_source_count = 0
            for src in c.sources:
                is_t = src.source_type == "testimony" and src.source_id in valid_testimony_ids
                is_e = src.source_type == "evidence" and src.source_id in valid_evidence_ids
                if not (is_t or is_e):
                    continue
                orig_text = source_texts_by_id.get(src.source_id, "")
                excerpt = src.exact_excerpt.strip()
                if not verify_excerpt_in_source(excerpt, orig_text):
                    fb = find_grounded_fallback_excerpt(c.claim_text, {src.source_id: orig_text})
                    if not fb:
                        continue
                    excerpt = fb[1]

                admin.table("claim_sources").insert(
                    {
                        "claim_id": c_row["id"],
                        "testimony_id": src.source_id if is_t else None,
                        "evidence_id": src.source_id if is_e else None,
                        "excerpt": excerpt,
                        "stance": src.stance,
                        "timestamp_offset_sec": src.timestamp_offset_sec,
                        "page_number": src.page_number,
                    }
                ).execute()
                inserted_source_count += 1

            # Guarantee source grounding if model cited nothing valid
            if inserted_source_count == 0 and testimonies:
                fb = find_grounded_fallback_excerpt(
                    c.claim_text, {t["id"]: t["content"] for t in testimonies}
                )
                if fb:
                    admin.table("claim_sources").insert(
                        {
                            "claim_id": c_row["id"],
                            "testimony_id": fb[0],
                            "excerpt": fb[1],
                            "stance": "supports",
                        }
                    ).execute()

        saved_contradictions: List[dict] = []
        for rel in ce_out.relationships:
            ca = local_to_db_claim.get(rel.claim_a_local_id)
            cb = local_to_db_claim.get(rel.claim_b_local_id)
            if not ca or not cb or ca == cb:
                continue
            row = (
                admin.table("contradictions")
                .insert(
                    {
                        "exhibition_id": exhibition_id,
                        "analysis_job_id": job_id,
                        "analysis_version": analysis_version,
                        "claim_a_id": ca,
                        "claim_b_id": cb,
                        "relationship_class": rel.relationship_class,
                        "contradiction_type": rel.contradiction_type,
                        "explanation": rel.explanation,
                        "severity": rel.severity,
                        "ai_generated": True,
                        "review_status": "pending",
                    }
                )
                .execute()
                .data[0]
            )
            saved_contradictions.append(row)
        stages_done.append("contradiction_engine")

        # Stage 3: Parallel Realities
        _update_job(
            job_id,
            progress_percent=55,
            current_stage="parallel_realities",
            stages_completed=stages_done,
        )
        if testimonies:
            pr_out, u_pr = await ai.generate_structured(
                prompt=f"Generate separate witness-level reconstructions for:\n{joined_sources}",
                system_prompt=PARALLEL_REALITIES_SYSTEM_PROMPT,
                response_schema=ParallelRealitiesOutput,
                rate_key=f"exhibition:{exhibition_id}",
                exhibition_id=exhibition_id,
                job_id=job_id,
                user_id=user_id,
                operation="parallel_realities",
            )
            _merge_usage(usage_totals, u_pr)

            admin.table("generated_narratives").delete().eq("exhibition_id", exhibition_id).execute()

            for p in pr_out.perspectives:
                if p.testimony_id not in valid_testimony_ids:
                    continue
                img_path = None
                img_url = None
                if include_images and p.visual_reconstruction_prompt:
                    img_bytes = await ai.generate_reconstruction_image(
                        prompt=p.visual_reconstruction_prompt,
                        rate_key=f"exhibition:{exhibition_id}",
                    )
                    if img_bytes:
                        img_path = f"{exhibition_id}/recon-{secrets.token_hex(6)}.png"
                        admin.storage.from_(settings.ai_reconstructions_bucket).upload(
                            path=img_path,
                            file=img_bytes,
                            file_options={"content-type": "image/png", "upsert": "true"},
                        )
                        img_url = admin.storage.from_(
                            settings.ai_reconstructions_bucket
                        ).get_public_url(img_path)

                admin.table("generated_narratives").insert(
                    {
                        "exhibition_id": exhibition_id,
                        "analysis_job_id": job_id,
                        "analysis_version": analysis_version,
                        "narrative_type": "parallel_reality",
                        "testimony_id": p.testimony_id,
                        "perspective_label": p.perspective_label,
                        "title": p.title,
                        "content": p.model_dump(),
                        "image_storage_path": img_path,
                        "image_url": img_url,
                        "is_ai_reconstruction": True,
                        "review_status": "pending",
                    }
                ).execute()
        stages_done.append("parallel_realities")

        # Stage 4: Fragmented Timeline
        _update_job(
            job_id,
            progress_percent=70,
            current_stage="fragmented_timeline",
            stages_completed=stages_done,
        )
        tl_out, u_tl = await ai.generate_structured(
            prompt=f"Extract the fragmented chronological timeline from:\n{joined_sources}",
            system_prompt=FRAGMENTED_TIMELINE_SYSTEM_PROMPT,
            response_schema=FragmentedTimelineOutput,
            rate_key=f"exhibition:{exhibition_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            operation="fragmented_timeline",
        )
        _merge_usage(usage_totals, u_tl)

        admin.table("timeline_events").delete().eq("exhibition_id", exhibition_id).execute()
        for idx, ev_node in enumerate(tl_out.events):
            valid_refs = [
                sid
                for sid in ev_node.source_ids
                if sid in valid_testimony_ids or sid in valid_evidence_ids
            ]
            admin.table("timeline_events").insert(
                {
                    "exhibition_id": exhibition_id,
                    "analysis_job_id": job_id,
                    "analysis_version": analysis_version,
                    "event_time_label": ev_node.event_time_label,
                    "sort_order": ev_node.sort_order or idx,
                    "title": ev_node.title,
                    "description": ev_node.description,
                    "status": ev_node.status,
                    "branch_group": ev_node.branch_group,
                    "witness_perspective": ev_node.witness_perspective,
                    "is_missing_period": ev_node.is_missing_period,
                    "source_refs": [
                        {"source_id": sid, "excerpts": ev_node.source_excerpts}
                        for sid in valid_refs
                    ],
                    "review_status": "pending",
                }
            ).execute()
        stages_done.append("fragmented_timeline")

        # Stage 5: Memory Evolution across testimony_versions
        _update_job(
            job_id,
            progress_percent=82,
            current_stage="memory_evolution",
            stages_completed=stages_done,
        )
        admin.table("memory_evolution_reports").delete().eq("exhibition_id", exhibition_id).execute()
        await run_memory_evolution_for_exhibition(
            exhibition_id=exhibition_id,
            user_id=user_id,
            job_id=job_id,
            ai=ai,
        )
        stages_done.append("memory_evolution")

        # Stage 6: AI Curator Pack & 3D Virtual Museum Manifest
        _update_job(
            job_id,
            progress_percent=90,
            current_stage="ai_curator_and_3d",
            stages_completed=stages_done,
        )
        cur_out, u_cur = await ai.generate_structured(
            prompt=(
                f"Generate museum exhibition curatorial materials for '{ex_row['title']}'.\n"
                f"Missing info noted: {ce_out.missing_information}\n"
                f"Sources:\n{joined_sources}"
            ),
            system_prompt=AI_CURATOR_SYSTEM_PROMPT,
            response_schema=CuratorPackOutput,
            rate_key=f"exhibition:{exhibition_id}",
            exhibition_id=exhibition_id,
            job_id=job_id,
            user_id=user_id,
            operation="ai_curator",
        )
        _merge_usage(usage_totals, u_cur)

        admin.table("generated_narratives").insert(
            {
                "exhibition_id": exhibition_id,
                "analysis_job_id": job_id,
                "analysis_version": analysis_version,
                "narrative_type": "ai_curator_pack",
                "title": f"Curator Draft · {ex_row['title']}",
                "content": cur_out.model_dump(),
                "is_ai_reconstruction": True,
                "review_status": "pending",
            }
        ).execute()

        manifest = build_gallery_3d_manifest(
            exhibition=ex_row,
            testimonies=testimonies,
            evidence=evidence_list,
            contradictions=saved_contradictions,
        )
        admin.table("generated_narratives").insert(
            {
                "exhibition_id": exhibition_id,
                "analysis_job_id": job_id,
                "analysis_version": analysis_version,
                "narrative_type": "gallery_3d_manifest",
                "title": f"3D Gallery Layout · {ex_row['title']}",
                "content": manifest.model_dump(),
                "is_ai_reconstruction": True,
                "review_status": "pending",
            }
        ).execute()
        stages_done.append("ai_curator_and_3d")

        # Stage 7: Embed approved testimonies for Semantic Search / RAG
        _update_job(
            job_id,
            progress_percent=96,
            current_stage="embeddings",
            stages_completed=stages_done,
        )
        if testimonies:
            t_vecs, u_te = await ai.embed_texts(
                texts=[f"{t['witness_name']}: {t['content'][:5000]}" for t in testimonies],
                rate_key=f"exhibition:{exhibition_id}",
                exhibition_id=exhibition_id,
                job_id=job_id,
                user_id=user_id,
            )
            _merge_usage(usage_totals, u_te)
            for idx, t in enumerate(testimonies):
                if idx < len(t_vecs):
                    admin.table("testimonies").update({"embedding": t_vecs[idx]}).eq(
                        "id", t["id"]
                    ).execute()
        stages_done.append("embeddings")

        # Update exhibition divergence score & version metadata
        total_rels = max(len(saved_contradictions), 1)
        disputed_rels = sum(
            1
            for r in saved_contradictions
            if r.get("relationship_class") in ("contradiction", "partial_agreement")
        )
        div_score = min(100, round((disputed_rels / total_rels) * 100)) if saved_contradictions else 0

        admin.table("exhibitions").update(
            {
                "latest_analysis_version": analysis_version,
                "source_fingerprint": source_fingerprint,
                "analysis_invalidated": False,
                "divergence_score": div_score,
            }
        ).eq("id", exhibition_id).execute()

        _update_job(
            job_id,
            status="completed",
            progress_percent=100,
            current_stage="completed",
            stages_completed=stages_done,
            token_usage=usage_totals,
            completed_at=datetime.now(timezone.utc).isoformat(),
        )

        log_activity(
            exhibition_id=exhibition_id,
            actor_id=user_id,
            action="ai.analysis_completed",
            entity_type="ai_analysis_job",
            entity_id=job_id,
            details={
                "analysis_version": analysis_version,
                "claims_count": len(ce_out.claims),
                "contradictions_count": len(saved_contradictions),
            },
        )
    except Exception as exc:
        _update_job(
            job_id,
            status="failed",
            current_stage="failed",
            stages_completed=stages_done,
            error_message=str(exc)[:1000],
            token_usage=usage_totals,
            completed_at=datetime.now(timezone.utc).isoformat(),
        )


def recover_interrupted_ai_jobs() -> int:
    """Mark any AI jobs left queued/running across a server restart or sleep as safely failed."""
    settings = get_settings()
    if not settings.supabase_configured:
        return 0
    try:
        admin = get_supabase_admin()
        now_iso = datetime.now(timezone.utc).isoformat()
        res = (
            admin.table("ai_analysis_jobs")
            .update(
                {
                    "status": "failed",
                    "current_stage": "interrupted",
                    "error_message": (
                        "Analysis was interrupted by a server restart or idle sleep. "
                        "Click Analyze Exhibition to run again safely."
                    ),
                    "completed_at": now_iso,
                }
            )
            .in_("status", ["queued", "running"])
            .execute()
        )
        return len(res.data or [])
    except Exception:
        return 0
