"use client";

import { useState } from "react";
import {
  Columns2,
  Download,
  Eye,
  FileText,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  ApiClaim,
  ApiClaimSource,
  ApiEvidence,
  ApiEvidenceObservation,
  ApiTestimony,
} from "@/lib/api";

export function EvidenceInspectorModal({
  evidenceItem,
  allEvidence,
  signedUrls,
  observationsByEv,
  claimSources,
  claims,
  testimonies,
  onClose,
  onRequestSignedUrl,
}: {
  evidenceItem: ApiEvidence;
  allEvidence: ApiEvidence[];
  signedUrls: Record<string, string>;
  observationsByEv: Map<string, ApiEvidenceObservation>;
  claimSources: ApiClaimSource[];
  claims: ApiClaim[];
  testimonies: ApiTestimony[];
  onClose: () => void;
  onRequestSignedUrl: (ev: ApiEvidence) => Promise<void> | void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [compareId, setCompareId] = useState<string>("");

  const compareItem = allEvidence.find((e) => e.id === compareId) || null;
  const claimById = new Map(claims.map((c) => [c.id, c]));
  const testimonyById = new Map(testimonies.map((t) => [t.id, t]));

  const renderPreview = (ev: ApiEvidence, interactiveZoom = false) => {
    const url = signedUrls[ev.id];
    if (!url) {
      return (
        <div className="flex h-72 flex-col items-center justify-center border border-[#F1F5F9]/10 bg-[#070B14] p-6 text-center">
          <FileText className="h-8 w-8 text-[#22D3EE]/60" />
          <p className="mt-2 font-mono text-xs text-[#94A3B8]">
            Signed artifact URL not yet loaded.
          </p>
          <button
            type="button"
            onClick={() => onRequestSignedUrl(ev)}
            className="cursor-pointer mt-3 border border-[#22D3EE]/45 bg-[#22D3EE]/20 px-3 py-1.5 font-mono text-xs text-[#F1F5F9]"
          >
            Authorize &amp; Load Preview
          </button>
        </div>
      );
    }

    if (ev.mime_type.startsWith("image/")) {
      return (
        <div className="space-y-2">
          {interactiveZoom && (
            <div className="flex items-center justify-between border border-[#F1F5F9]/12 bg-[#070B14] px-3 py-1.5 font-mono text-[10px]">
              <span className="text-[#94A3B8]">
                Zoom: {zoom.toFixed(1)}x · Drag image to pan
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                  aria-label="Zoom out image"
                  className="cursor-pointer border border-[#F1F5F9]/15 p-1 text-[#F1F5F9]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
                  aria-label="Zoom in image"
                  className="cursor-pointer border border-[#F1F5F9]/15 p-1 text-[#F1F5F9]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Reset zoom"
                  className="cursor-pointer border border-[#F1F5F9]/15 p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          <div
            className={`relative flex h-80 items-center justify-center overflow-hidden border border-[#F1F5F9]/20 bg-[#101827] p-2 ${
              zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            onPointerDown={(e) => {
              if (!interactiveZoom || zoom <= 1) return;
              setDragging(true);
              setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }}
            onPointerMove={(e) => {
              if (!dragging) return;
              setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
            }}
            onPointerUp={() => setDragging(false)}
            onPointerLeave={() => setDragging(false)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={ev.title}
              draggable={false}
              className="h-full w-full object-contain transition-transform duration-100"
              style={
                interactiveZoom
                  ? {
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    }
                  : undefined
              }
            />
          </div>
        </div>
      );
    }

    if (ev.mime_type === "application/pdf") {
      return (
        <div className="space-y-2">
          <iframe
            title={`PDF Preview: ${ev.title}`}
            src={url}
            className="h-80 w-full border border-[#F1F5F9]/15 bg-[#070B14]"
          />
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#22D3EE] underline"
          >
            <Download className="h-3.5 w-3.5" /> Open Full PDF in New Tab
          </a>
        </div>
      );
    }

    if (ev.mime_type.startsWith("audio/")) {
      return (
        <div className="border border-[#F1F5F9]/15 bg-[#070B14] p-5 space-y-3">
          <div className="font-mono text-xs text-[#22D3EE]">Audio Artifact Playback</div>
          <audio controls src={url} className="w-full" />
        </div>
      );
    }

    return (
      <div className="border border-[#F1F5F9]/15 bg-[#070B14] p-6 space-y-3">
        <div className="font-mono text-xs text-[#22D3EE]">Document / File Artifact</div>
        <p className="text-xs text-[#94A3B8]">{ev.description || ev.original_filename}</p>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 border border-[#22D3EE]/40 px-3 py-1.5 font-mono text-xs text-[#F1F5F9]"
        >
          <Download className="h-3.5 w-3.5" /> Download / Open File
        </a>
      </div>
    );
  };

  const renderAnalysisColumn = (ev: ApiEvidence) => {
    const obs = observationsByEv.get(ev.id);
    const linkedSources = claimSources.filter((cs) => cs.evidence_id === ev.id);

    return (
      <div className="space-y-4">
        {/* Source Metadata */}
        <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-3.5 font-mono text-[11px] space-y-1 text-[#94A3B8]">
          <div className="text-[10px] uppercase tracking-wider text-[#22D3EE]">
            Source Metadata
          </div>
          <div>Filename: {ev.original_filename}</div>
          <div>
            Type: {ev.evidence_type} ({ev.mime_type}) ·{" "}
            {(ev.file_size_bytes / 1024).toFixed(1)} KB
          </div>
          {ev.checksum_sha256 && (
            <div className="truncate">SHA-256: {ev.checksum_sha256}</div>
          )}
        </div>

        {/* Visible Observations & OCR */}
        {obs && (
          <div className="space-y-3 border border-[#F1F5F9]/10 bg-[#070B14] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#34D399]">
              <Eye className="h-3.5 w-3.5" />
              Observable Visual &amp; Textual Facts
            </div>
            {obs.visible_observations.length > 0 && (
              <ul className="space-y-1 text-[#F1F5F9]/88">
                {obs.visible_observations.map((o, i) => (
                  <li key={i}>• {o}</li>
                ))}
              </ul>
            )}
            {obs.extracted_text && (
              <div className="border-t border-[#F1F5F9]/8 pt-2">
                <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  OCR / Extracted Text:
                </span>
                <p className="mt-1 font-mono text-[11px] text-[#F1F5F9]/80 whitespace-pre-wrap">
                  {obs.extracted_text}
                </p>
              </div>
            )}
            {(obs.detected_dates.length > 0 || obs.detected_locations.length > 0) && (
              <div className="font-mono text-[10px] text-[#94A3B8]">
                Dates: {obs.detected_dates.join(", ") || "None"} · Locations:{" "}
                {obs.detected_locations.join(", ") || "None"}
              </div>
            )}
            {obs.ai_interpretations.length > 0 && (
              <div className="border-t border-[#F1F5F9]/8 pt-2">
                <div className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#22D3EE]">
                  <Sparkles className="h-3 w-3" />
                  AI Contextual Interpretation (Uncertain)
                </div>
                <ul className="mt-1 space-y-1 text-[#94A3B8]">
                  {obs.ai_interpretations.map((aiNote, idx) => (
                    <li key={idx}>• {aiNote}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Linked Witness Statements / Claims */}
        {linkedSources.length > 0 && (
          <div className="space-y-2 border border-[#F1F5F9]/10 bg-[#070B14] p-3.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
              Linked Claims &amp; Statements ({linkedSources.length})
            </div>
            {linkedSources.map((cs) => {
              const claim = claimById.get(cs.claim_id);
              const t = cs.testimony_id ? testimonyById.get(cs.testimony_id) : undefined;
              return (
                <div key={cs.id} className="border-l-2 border-[#22D3EE] pl-2.5 text-xs">
                  <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
                    {cs.stance} {t ? `· ${t.witness_name}` : ""}
                  </div>
                  <div className="text-[#F1F5F9]">
                    {claim?.claim_text || cs.excerpt}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={evidenceItem.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B14]/90 p-3 backdrop-blur-md sm:p-6"
    >
      <div
        className={`flex flex-col border border-[#22D3EE]/35 bg-[#101827] shadow-2xl ${
          fullscreen
            ? "h-full w-full"
            : "max-h-[92vh] w-full max-w-6xl"
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9]/10 px-6 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
              Advanced Evidence Inspector · {evidenceItem.evidence_type}
            </div>
            <h3 className="mt-0.5 text-lg font-medium text-[#F1F5F9]">
              {evidenceItem.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allEvidence.length > 1 && (
              <div className="flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5">
                <Columns2 className="h-3.5 w-3.5 text-[#22D3EE]" />
                <select
                  aria-label="Compare side-by-side with another artifact"
                  value={compareId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCompareId(nextId);
                    const nextEv = allEvidence.find((x) => x.id === nextId);
                    if (nextEv && !signedUrls[nextEv.id]) {
                      onRequestSignedUrl(nextEv);
                    }
                  }}
                  className="cursor-pointer bg-transparent font-mono text-[11px] text-[#F1F5F9] outline-none"
                >
                  <option value="" className="bg-[#070B14]">
                    Compare Side-by-Side...
                  </option>
                  {allEvidence
                    .filter((e) => e.id !== evidenceItem.id)
                    .map((e) => (
                      <option key={e.id} value={e.id} className="bg-[#070B14]">
                        {e.title}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              aria-label="Toggle fullscreen inspector"
              className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] p-2 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              {fullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Evidence Inspector"
              className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] p-2 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          <div
            className={`grid grid-cols-1 gap-6 ${
              compareItem ? "lg:grid-cols-2" : "lg:grid-cols-12"
            }`}
          >
            {compareItem ? (
              <>
                <div className="space-y-4">
                  <div className="font-mono text-xs text-[#22D3EE]">
                    Primary Artifact: {evidenceItem.title}
                  </div>
                  {renderPreview(evidenceItem, true)}
                  {renderAnalysisColumn(evidenceItem)}
                </div>
                <div className="space-y-4">
                  <div className="font-mono text-xs text-[#FBBF24]">
                    Comparison Artifact: {compareItem.title}
                  </div>
                  {renderPreview(compareItem, false)}
                  {renderAnalysisColumn(compareItem)}
                </div>
              </>
            ) : (
              <>
                <div className="lg:col-span-7">{renderPreview(evidenceItem, true)}</div>
                <div className="lg:col-span-5">{renderAnalysisColumn(evidenceItem)}</div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
