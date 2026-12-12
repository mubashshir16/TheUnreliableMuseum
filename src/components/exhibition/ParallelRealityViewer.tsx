"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type {
  ApiContradiction,
  ApiEvidence,
  ApiGeneratedNarrative,
  ApiTestimony,
} from "@/lib/api";

interface ParsedParallelData {
  id: string;
  title: string;
  perspectiveLabel: string;
  narrative: string;
  eventSequence: string[];
  contradictoryDetails: string[];
  explicitUncertainty: string;
  supportingEvidenceIds: string[];
  imageUrl: string | null;
  isAiReconstruction: boolean;
}

function normalizeReality(
  r: ApiGeneratedNarrative,
  fallbackTestimony?: ApiTestimony
): ParsedParallelData {
  const content = r.content || {};
  return {
    id: r.id,
    title: r.title,
    perspectiveLabel:
      r.perspective_label || fallbackTestimony?.witness_name || "Perspective",
    narrative:
      (typeof content.narrative === "string" && content.narrative) ||
      fallbackTestimony?.content ||
      "",
    eventSequence: Array.isArray(content.event_sequence)
      ? content.event_sequence.map(String)
      : [],
    contradictoryDetails: Array.isArray(content.contradictory_details)
      ? content.contradictory_details.map(String)
      : [],
    explicitUncertainty:
      typeof content.explicit_uncertainty === "string"
        ? content.explicit_uncertainty
        : "Multiple unresolved witness variations exist around timing and sequence.",
    supportingEvidenceIds: Array.isArray(content.supporting_evidence_ids)
      ? content.supporting_evidence_ids.map(String)
      : [],
    imageUrl: r.image_url,
    isAiReconstruction: r.is_ai_reconstruction,
  };
}

export function ParallelRealityViewer({
  parallelRealities,
  testimonies,
  evidence,
  contradictions,
  onInspectEvidence,
}: {
  parallelRealities: ApiGeneratedNarrative[];
  testimonies: ApiTestimony[];
  evidence: ApiEvidence[];
  contradictions: ApiContradiction[];
  onInspectEvidence?: (ev: ApiEvidence) => void;
}) {
  const items = useMemo(() => {
    if (parallelRealities.length > 0) {
      return parallelRealities.map((r) =>
        normalizeReality(
          r,
          testimonies.find((t) => t.id === r.testimony_id)
        )
      );
    }
    // Graceful witness-derived fallback if narratives haven't been approved yet
    return testimonies.map((t) => ({
      id: t.id,
      title: `${t.witness_name} — Witness Account`,
      perspectiveLabel: t.perspective_label || t.witness_role || t.witness_name,
      narrative: t.content,
      eventSequence: t.summary ? [t.summary] : [],
      contradictoryDetails: [],
      explicitUncertainty: t.reliability_note || "Submitted account pending AI comparison.",
      supportingEvidenceIds: evidence
        .filter((e) => e.testimony_id === t.id)
        .map((e) => e.id),
      imageUrl: null,
      isAiReconstruction: false,
    }));
  }, [parallelRealities, testimonies, evidence]);

  const [leftId, setLeftId] = useState<string>(items[0]?.id || "");
  const [rightId, setRightId] = useState<string>(
    items[1]?.id || items[0]?.id || ""
  );
  const [viewMode, setViewMode] = useState<"split" | "slider">("split");
  const [sliderPercent, setSliderPercent] = useState<number>(50);
  const [seqStep, setSeqStep] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const leftItem = items.find((i) => i.id === leftId) || items[0];
  const rightItem = items.find((i) => i.id === rightId) || items[1] || items[0];

  const evidenceById = useMemo(
    () => new Map(evidence.map((e) => [e.id, e])),
    [evidence]
  );

  const maxSteps = Math.max(
    1,
    leftItem?.eventSequence.length || 0,
    rightItem?.eventSequence.length || 0
  );
  const clampedStep = Math.min(seqStep, maxSteps - 1);

  if (!leftItem) {
    return (
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-8 text-sm text-[#94A3B8]">
        No parallel witness perspectives are currently approved for this exhibition.
      </div>
    );
  }

  const renderPanel = (
    item: ParsedParallelData,
    sideLabel: string,
    accentHex: string
  ) => {
    const linkedEvidence = item.supportingEvidenceIds
      .map((eid) => evidenceById.get(eid))
      .filter((e): e is ApiEvidence => Boolean(e));

    return (
      <div className="flex flex-col space-y-5 border border-[#F1F5F9]/12 bg-[#101827] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 pb-3">
          <div>
            <span
              className="font-mono text-[10px] uppercase tracking-[0.16em]"
              style={{ color: accentHex }}
            >
              {sideLabel} · {item.perspectiveLabel}
            </span>
            <h3 className="mt-1 text-xl font-medium text-[#F1F5F9]">
              {item.title}
            </h3>
          </div>
        </div>

        {/* Visual AI reconstruction if present */}
        {item.imageUrl ? (
          <div className="space-y-1.5 border border-[#22D3EE]/30 bg-[#070B14] p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageUrl}
              alt={`AI interpretation for ${item.title}`}
              className="max-h-56 w-full object-cover"
            />
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
              AI-Generated Visual Reconstruction (Interpretive — Not Photographic Proof)
            </div>
          </div>
        ) : (
          <div className="border border-[#F1F5F9]/8 bg-[#070B14]/70 px-3 py-2 font-mono text-[10px] text-[#94A3B8]">
            Narrative Perspective Mode (AI visual generation not attached to this account)
          </div>
        )}

        {/* Synchronized event step callout */}
        {item.eventSequence.length > 0 && (
          <div className="border border-[#22D3EE]/35 bg-[#162033]/70 p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
              Synchronized Moment {clampedStep + 1} of {item.eventSequence.length}
            </div>
            <p className="mt-1.5 text-sm text-[#F1F5F9]">
              {item.eventSequence[clampedStep] ||
                "No additional step recorded for this beat."}
            </p>
          </div>
        )}

        {/* Main narrative */}
        <p className="text-sm leading-relaxed text-[#F1F5F9]/88 whitespace-pre-wrap">
          {item.narrative}
        </p>

        {/* Highlighted contradictory details */}
        {item.contradictoryDetails.length > 0 && (
          <div className="space-y-2 border-t border-[#F1F5F9]/10 pt-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#FB7185]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Disputed Points in This Reality
            </div>
            <ul className="space-y-1.5 text-xs text-[#F1F5F9]/85">
              {item.contradictoryDetails.map((d, i) => (
                <li
                  key={i}
                  className="border-l-2 border-[#FB7185]/60 bg-[#FB7185]/6 px-2.5 py-1.5"
                >
                  {d}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Uncertainty + Supporting Evidence */}
        <div className="space-y-2 border-t border-[#F1F5F9]/10 pt-3 font-mono text-[11px]">
          <div className="text-[#94A3B8]">
            <span className="text-[#22D3EE]">Explicit Uncertainty: </span>
            {item.explicitUncertainty}
          </div>
          {linkedEvidence.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {linkedEvidence.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onInspectEvidence?.(ev)}
                  className="cursor-pointer inline-flex items-center gap-1 border border-[#22D3EE]/40 bg-[#070B14] px-2.5 py-1 text-[10px] text-[#22D3EE] hover:bg-[#162033]"
                >
                  <Eye className="h-3 w-3" /> {ev.title}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const containerClass = isFullscreen
    ? "fixed inset-0 z-50 overflow-y-auto bg-[#070B14] p-6 sm:p-10 space-y-6"
    : "space-y-6";

  return (
    <div className={containerClass}>
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F1F5F9]/12 bg-[#101827] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="parallel-left"
              className="block font-mono text-[9px] uppercase tracking-wider text-[#22D3EE]"
            >
              Perspective A
            </label>
            <select
              id="parallel-left"
              value={leftItem.id}
              onChange={(e) => setLeftId(e.target.value)}
              className="cursor-pointer mt-1 border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.perspectiveLabel}
                </option>
              ))}
            </select>
          </div>

          <span className="mt-4 font-mono text-xs text-[#94A3B8]">vs.</span>

          <div>
            <label
              htmlFor="parallel-right"
              className="block font-mono text-[9px] uppercase tracking-wider text-[#FBBF24]"
            >
              Perspective B
            </label>
            <select
              id="parallel-right"
              value={rightItem.id}
              onChange={(e) => setRightId(e.target.value)}
              className="cursor-pointer mt-1 border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.perspectiveLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* View Mode + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`cursor-pointer inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] uppercase ${
              viewMode === "split"
                ? "border-[#22D3EE] bg-[#22D3EE]/25 text-[#F1F5F9]"
                : "border-[#F1F5F9]/15 bg-[#070B14] text-[#94A3B8]"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Split Screen
          </button>
          <button
            type="button"
            onClick={() => setViewMode("slider")}
            className={`cursor-pointer inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] uppercase ${
              viewMode === "slider"
                ? "border-[#22D3EE] bg-[#22D3EE]/25 text-[#F1F5F9]"
                : "border-[#F1F5F9]/15 bg-[#070B14] text-[#94A3B8]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Comparison Slider
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] p-2 text-[#94A3B8] hover:border-[#22D3EE] hover:text-[#F1F5F9]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Synchronized Event Sequence Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F1F5F9]/10 bg-[#070B14] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#22D3EE]">
          <Sparkles className="h-3.5 w-3.5" />
          Synchronized Sequence Navigation ({clampedStep + 1} / {maxSteps})
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={clampedStep <= 0}
            onClick={() => setSeqStep((s) => Math.max(0, s - 1))}
            className="cursor-pointer border border-[#F1F5F9]/15 px-2 py-1 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {Array.from({ length: maxSteps }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSeqStep(idx)}
              className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] ${
                clampedStep === idx
                  ? "border-[#22D3EE] bg-[#22D3EE]/30 text-[#F1F5F9]"
                  : "border-[#F1F5F9]/12 text-[#94A3B8]"
              }`}
            >
              {idx + 1}
            </button>
          ))}
          <button
            type="button"
            disabled={clampedStep >= maxSteps - 1}
            onClick={() => setSeqStep((s) => Math.min(maxSteps - 1, s + 1))}
            className="cursor-pointer border border-[#F1F5F9]/15 px-2 py-1 text-xs disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Comparison Body */}
      {viewMode === "split" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {renderPanel(leftItem, "Perspective A", "#22D3EE")}
          {renderPanel(rightItem, "Perspective B", "#FBBF24")}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 border border-[#F1F5F9]/12 bg-[#101827] px-4 py-3">
            <span className="font-mono text-[11px] text-[#22D3EE]">
              {leftItem.perspectiveLabel} ({sliderPercent}%)
            </span>
            <input
              type="range"
              aria-label="Comparison wipe percentage"
              min={5}
              max={95}
              value={sliderPercent}
              onChange={(e) => setSliderPercent(Number(e.target.value))}
              className="w-full max-w-md accent-[#22D3EE] cursor-ew-resize"
            />
            <span className="font-mono text-[11px] text-[#FBBF24]">
              {rightItem.perspectiveLabel} ({100 - sliderPercent}%)
            </span>
          </div>

          <div className="relative min-h-[460px] overflow-hidden border border-[#F1F5F9]/15 bg-[#070B14]">
            {/* Base layer: Right perspective */}
            <div className="w-full">
              {renderPanel(rightItem, "Perspective B (Overlay Base)", "#FBBF24")}
            </div>
            {/* Clipped top layer: Left perspective */}
            <div
              className="absolute inset-0 overflow-hidden bg-[#070B14]"
              style={{ clipPath: `inset(0 ${100 - sliderPercent}% 0 0)` }}
            >
              {renderPanel(leftItem, "Perspective A (Swept View)", "#22D3EE")}
            </div>
            {/* Divider line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#22D3EE] shadow-[0_0_16px_rgba(184,167,255,0.9)]"
              style={{ left: `${sliderPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Cross-Exhibition Conflict Context */}
      {contradictions.length > 0 && (
        <div className="border border-[#F1F5F9]/10 bg-[#101827] p-5 space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
            Confirmed Account Friction ({contradictions.length} recorded links)
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {contradictions.slice(0, 4).map((c) => (
              <div
                key={c.id}
                className="border border-[#F1F5F9]/10 bg-[#070B14] p-3 text-xs text-[#94A3B8]"
              >
                <span className="mr-1.5 font-mono text-[10px] uppercase text-[#FB7185]">
                  [{c.relationship_class.replace("_", " ")}]
                </span>
                {c.explanation}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
