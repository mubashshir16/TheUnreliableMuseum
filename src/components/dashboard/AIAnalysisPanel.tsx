"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Cpu,
  FileSearch,
  GitBranch,
  History,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  ApiAIJob,
  ApiAIProviderStatus,
  ApiAIResultsResponse,
  ApiClientError,
  ApiEvidence,
  museumApi,
} from "@/lib/api";

export function AIAnalysisPanel({
  exhibitionId,
  evidence,
  onAfterReview,
}: {
  exhibitionId: string;
  evidence: ApiEvidence[];
  onAfterReview?: () => void;
}) {
  const [providerStatus, setProviderStatus] = useState<ApiAIProviderStatus | null>(null);
  const [results, setResults] = useState<ApiAIResultsResponse | null>(null);
  const [jobs, setJobs] = useState<ApiAIJob[]>([]);
  const [activeJob, setActiveJob] = useState<ApiAIJob | null>(null);
  const [includeImages, setIncludeImages] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inspectingEvId, setInspectingEvId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAIState = useCallback(async () => {
    try {
      const [statusRes, resData, jobList] = await Promise.all([
        museumApi.getAIProviderStatus(false),
        museumApi.getAIResults(exhibitionId),
        museumApi.listAIJobs(exhibitionId),
      ]);
      setProviderStatus(statusRes);
      setResults(resData);
      setJobs(jobList);
      const running = jobList.find((j) => j.status === "queued" || j.status === "running");
      if (running) setActiveJob(running);
    } catch {
      // Quietly handle if backend/tables unavailable
    }
  }, [exhibitionId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      museumApi.getAIProviderStatus(false),
      museumApi.getAIResults(exhibitionId),
      museumApi.listAIJobs(exhibitionId),
    ])
      .then(([statusRes, resData, jobList]) => {
        if (!active) return;
        setProviderStatus(statusRes);
        setResults(resData);
        setJobs(jobList);
        const running = jobList.find(
          (j) => j.status === "queued" || j.status === "running"
        );
        if (running) setActiveJob(running);
      })
      .catch(() => {
        // Quietly handle if backend/tables unavailable
      });
    return () => {
      active = false;
    };
  }, [exhibitionId]);

  // Poll active background job while queued/running
  useEffect(() => {
    if (!activeJob || (activeJob.status !== "queued" && activeJob.status !== "running")) {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await museumApi.getAIJob(activeJob.id);
        setActiveJob(updated);
        if (updated.status === "completed") {
          setNotice("AI analysis completed. Review generated items below before visitor release.");
          await loadAIState();
        } else if (updated.status === "failed") {
          setError(updated.error_message || "AI analysis failed.");
          await loadAIState();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeJob, loadAIState]);

  const handleAnalyze = async (force = false) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const job = await museumApi.startAIAnalysis(exhibitionId, {
        force,
        include_images: includeImages,
      });
      setActiveJob(job);
      if (job.status === "completed") {
        setNotice("Existing up-to-date AI analysis reused for current sources.");
      } else {
        setNotice(`Analysis job v${job.analysis_version} started (${job.provider}/${job.model_name}).`);
      }
      await loadAIState();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not start AI analysis."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInspectSingle = async (evId: string) => {
    setError(null);
    setNotice(null);
    setInspectingEvId(evId);
    try {
      await museumApi.inspectEvidenceAI(exhibitionId, evId);
      setNotice("Evidence processed and saved for curator review.");
      await loadAIState();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Evidence inspection failed."
      );
    } finally {
      setInspectingEvId(null);
    }
  };

  const handleReviewAll = async (decision: "approved" | "rejected") => {
    setError(null);
    setNotice(null);
    try {
      await museumApi.reviewAIOutputs(exhibitionId, {
        decision,
        target_type: "all",
      });
      setNotice(
        decision === "approved"
          ? "All AI claims, timelines, narratives, and transcripts approved for visitors."
          : "All AI-generated items marked rejected."
      );
      await loadAIState();
      onAfterReview?.();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Review update failed.");
    }
  };

  const handleReviewOne = async (
    targetType:
      | "claim"
      | "contradiction"
      | "timeline_event"
      | "narrative"
      | "audio_transcript"
      | "evidence_observation"
      | "memory_evolution",
    targetId: string,
    decision: "approved" | "rejected"
  ) => {
    try {
      await museumApi.reviewAIOutputs(exhibitionId, {
        decision,
        target_type: targetType,
        target_id: targetId,
      });
      await loadAIState();
      onAfterReview?.();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Item review failed.");
    }
  };

  const curatorPack = results?.curator_pack?.content as
    | {
        title_suggestions?: string[];
        exhibition_description?: string;
        event_summary?: string;
        contradiction_report?: string;
        unanswered_questions?: string[];
      }
    | undefined;

  return (
    <div className="border border-[#22D3EE]/35 bg-[#101827] p-6 space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9]/10 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
            <Sparkles className="h-3.5 w-3.5" />
            AI Analysis Studio
          </div>
          <h3 className="text-xl font-medium text-[#F1F5F9]">
            Contradiction Engine, Timeline & Multimodal Review
          </h3>
          {providerStatus && (
            <div className="font-mono text-[11px] text-[#94A3B8]">
              Provider: <span className="text-[#F1F5F9]">{providerStatus.provider}</span> · Model:{" "}
              <span className="text-[#22D3EE]">{providerStatus.model}</span> ·{" "}
              {providerStatus.configured ? "Configured" : "API key missing in backend/.env"}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {providerStatus?.image_generation_enabled && (
            <label className="inline-flex items-center gap-2 font-mono text-[11px] text-[#94A3B8] mr-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeImages}
                onChange={(e) => setIncludeImages(e.target.checked)}
                className="accent-[#22D3EE]"
              />
              AI Visuals
            </label>
          )}
          <button
            type="button"
            disabled={busy || activeJob?.status === "running"}
            onClick={() => handleAnalyze(false)}
            className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14] hover:bg-[#38E1FA] disabled:opacity-50"
          >
            <Cpu className="h-3.5 w-3.5" />
            {activeJob?.status === "running" ? "Analyzing..." : "Analyze Exhibition"}
          </button>
          <button
            type="button"
            disabled={busy || activeJob?.status === "running"}
            onClick={() => handleAnalyze(true)}
            className="cursor-pointer inline-flex items-center gap-2 border border-[#F1F5F9]/15 bg-[#070B14] px-3.5 py-2 font-mono text-xs uppercase text-[#F1F5F9] hover:border-[#22D3EE] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#22D3EE]" />
            Regenerate
          </button>
        </div>
      </div>

      {/* Invalidated / Error / Notice Banners */}
      {results?.analysis_invalidated && (
        <div className="flex items-center justify-between gap-4 border border-amber-300/40 bg-amber-400/10 p-3.5 font-mono text-xs text-amber-200">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            New or edited sources arrived after analysis v{results.latest_analysis_version}. Re-run to refresh.
          </span>
          <button
            type="button"
            onClick={() => handleAnalyze(true)}
            className="cursor-pointer underline shrink-0"
          >
            Refresh Now
          </button>
        </div>
      )}

      {error && (
        <div className="border border-rose-400/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="border border-[#22D3EE]/40 bg-[#162033] p-3.5 font-mono text-xs text-[#22D3EE]">
          {notice}
        </div>
      )}

      {/* Active Job Progress */}
      {(activeJob || jobs[0]) && (
        <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-2">
          {(() => {
            const job = activeJob || jobs[0];
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#F1F5F9]">
                    Analysis v{job.analysis_version} · Stage:{" "}
                    <span className="text-[#22D3EE]">{job.current_stage}</span>
                  </span>
                  <span className="uppercase text-[#94A3B8]">
                    {job.status} ({job.progress_percent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#162033]">
                  <div
                    className="h-full bg-[#22D3EE] transition-all duration-300"
                    style={{ width: `${job.progress_percent}%` }}
                  />
                </div>
                {job.token_usage && typeof job.token_usage.total_tokens === "number" && (
                  <div className="font-mono text-[10px] text-[#94A3B8]">
                    Tokens used: {job.token_usage.total_tokens} · Model: {job.model_name}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Per-File Multimodal / Audio Processing Controls */}
      {evidence.length > 0 && (
        <div className="space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
            Individual Evidence Processing ({evidence.length})
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {evidence.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between border border-[#F1F5F9]/8 bg-[#070B14] px-3.5 py-2.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="truncate text-xs text-[#F1F5F9]">{ev.title}</div>
                  <div className="font-mono text-[10px] text-[#94A3B8]">
                    {ev.evidence_type} · {ev.status}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={inspectingEvId === ev.id}
                  onClick={() => handleInspectSingle(ev.id)}
                  className="cursor-pointer shrink-0 inline-flex items-center gap-1 border border-[#22D3EE]/35 px-2.5 py-1 font-mono text-[10px] uppercase text-[#22D3EE] hover:border-[#22D3EE] disabled:opacity-50"
                >
                  <FileSearch className="h-3 w-3" />
                  {inspectingEvId === ev.id
                    ? "Running..."
                    : ev.evidence_type === "audio"
                    ? "Transcribe"
                    : "Inspect AI"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Results Review Queue */}
      {results &&
        (results.claims.length > 0 ||
          results.contradictions.length > 0 ||
          results.timeline_events.length > 0 ||
          results.parallel_realities.length > 0 ||
          results.audio_transcripts.length > 0 ||
          results.evidence_observations.length > 0 ||
          results.memory_evolution.length > 0) && (
          <div className="space-y-5 border-t border-[#F1F5F9]/10 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-mono text-xs uppercase tracking-[0.14em] text-[#22D3EE]">
                Curator Approval Gate (v{results.latest_analysis_version})
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleReviewAll("approved")}
                  className="cursor-pointer inline-flex items-center gap-1.5 border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] uppercase text-emerald-200"
                >
                  <Check className="h-3.5 w-3.5" /> Approve All for Visitors
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewAll("rejected")}
                  className="cursor-pointer inline-flex items-center gap-1.5 border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] uppercase text-rose-200"
                >
                  <X className="h-3.5 w-3.5" /> Reject All
                </button>
              </div>
            </div>

            {/* Summary counts */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono text-xs">
              <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-3">
                <div className="text-lg text-[#F1F5F9]">{results.claims.length}</div>
                <div className="text-[10px] uppercase text-[#94A3B8]">Claims</div>
              </div>
              <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-3">
                <div className="text-lg text-[#22D3EE]">{results.contradictions.length}</div>
                <div className="text-[10px] uppercase text-[#94A3B8]">Relationships</div>
              </div>
              <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-3">
                <div className="text-lg text-[#F1F5F9]">{results.timeline_events.length}</div>
                <div className="text-[10px] uppercase text-[#94A3B8]">Timeline Nodes</div>
              </div>
              <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-3">
                <div className="text-lg text-[#F1F5F9]">
                  {results.parallel_realities.length + results.memory_evolution.length}
                </div>
                <div className="text-[10px] uppercase text-[#94A3B8]">Narratives & Diffs</div>
              </div>
            </div>

            {/* Sample Review Lists */}
            {results.claims.length > 0 && (
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#94A3B8]">
                  <GitBranch className="h-3.5 w-3.5 text-[#22D3EE]" />
                  Extracted Claims
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {results.claims.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-3 border border-[#F1F5F9]/8 bg-[#070B14] p-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="text-[#F1F5F9]">{c.claim_text}</div>
                        <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          {c.status} · Review: <span className="text-[#22D3EE]">{c.review_status}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => handleReviewOne("claim", c.id, "approved")}
                          className="cursor-pointer border border-emerald-400/35 px-2 py-1 font-mono text-[10px] text-emerald-200"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewOne("claim", c.id, "rejected")}
                          className="cursor-pointer border border-rose-400/35 px-2 py-1 font-mono text-[10px] text-rose-200"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {curatorPack && (
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#22D3EE]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    AI Curator Report ({results.curator_pack?.review_status})
                  </span>
                </div>
                {curatorPack.contradiction_report && (
                  <p className="text-xs leading-relaxed text-[#94A3B8]">
                    {curatorPack.contradiction_report}
                  </p>
                )}
                {curatorPack.unanswered_questions && curatorPack.unanswered_questions.length > 0 && (
                  <div className="pt-1 font-mono text-[11px] text-[#F1F5F9]/85">
                    Unanswered: {curatorPack.unanswered_questions.join(" · ")}
                  </div>
                )}
              </div>
            )}

            {results.memory_evolution.length > 0 && (
              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#22D3EE]">
                  <History className="h-3.5 w-3.5" />
                  Memory Evolution Reports ({results.memory_evolution.length})
                </div>
                {results.memory_evolution.map((m) => (
                  <p key={m.id} className="text-xs text-[#94A3B8]">
                    v{m.from_version} → v{m.to_version}: {m.summary}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
    </div>
  );
}
