"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  HelpCircle,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  ApiEvidence,
  ApiTestimony,
  ApiTimelineEvent,
} from "@/lib/api";

type ZoomLevel = "compact" | "standard" | "expanded";
type LayoutType = "branches" | "spine";

export function FragmentedTimelineViewer({
  timelineEvents,
  testimonies,
  evidence,
  onSelectSource,
}: {
  timelineEvents: ApiTimelineEvent[];
  testimonies: ApiTestimony[];
  evidence: ApiEvidence[];
  onSelectSource?: (sourceId: string) => void;
}) {
  const [witnessFilter, setWitnessFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [zoom, setZoom] = useState<ZoomLevel>("standard");
  const [layout, setLayout] = useState<LayoutType>("branches");

  const sourceMap = useMemo(() => {
    const map = new Map<string, { label: string; kind: "testimony" | "evidence" }>();
    testimonies.forEach((t) =>
      map.set(t.id, { label: t.witness_name, kind: "testimony" })
    );
    evidence.forEach((e) =>
      map.set(e.id, { label: e.title, kind: "evidence" })
    );
    return map;
  }, [testimonies, evidence]);

  const perspectives = useMemo(() => {
    const set = new Set<string>();
    timelineEvents.forEach((e) => {
      if (e.witness_perspective) set.add(e.witness_perspective);
    });
    return Array.from(set);
  }, [timelineEvents]);

  const sortedEvents = useMemo(() => {
    return [...timelineEvents]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((ev) => {
        if (witnessFilter !== "all" && ev.witness_perspective !== witnessFilter) {
          return false;
        }
        if (statusFilter !== "all" && ev.status !== statusFilter) {
          return false;
        }
        return true;
      });
  }, [timelineEvents, witnessFilter, statusFilter]);

  const branchGroups = useMemo(() => {
    const map = new Map<string, ApiTimelineEvent[]>();
    for (const ev of sortedEvents) {
      const key =
        ev.witness_perspective ||
        ev.branch_group ||
        (ev.status === "agreed" ? "Shared Consensus" : "Unattributed Thread");
      const list = map.get(key) || [];
      list.push(ev);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [sortedEvents]);

  if (timelineEvents.length === 0) {
    return (
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-8 text-sm text-[#94A3B8]">
        No timeline events are published yet for this exhibition.
      </div>
    );
  }

  const paddingClass =
    zoom === "compact" ? "p-3" : zoom === "expanded" ? "p-7" : "p-5";
  const spacingClass =
    zoom === "compact" ? "space-y-2.5" : zoom === "expanded" ? "space-y-6" : "space-y-4";

  const renderEventCard = (ev: ApiTimelineEvent) => {
    const isDisputed = ev.status === "disputed";
    const isUnknown = ev.status === "unknown" || ev.is_missing_period;
    const StatusIcon = isDisputed
      ? AlertCircle
      : isUnknown
      ? HelpCircle
      : CheckCircle2;

    const borderClass = ev.is_missing_period
      ? "border-dashed border-[#94A3B8]/40 bg-[#070B14]/70"
      : isDisputed
      ? "border-[#FB7185]/45 bg-[#101827]"
      : isUnknown
      ? "border-[#FBBF24]/35 bg-[#101827]"
      : "border-[#34D399]/35 bg-[#101827]";

    const badgeClass = ev.is_missing_period
      ? "text-[#94A3B8] border-[#94A3B8]/35"
      : isDisputed
      ? "text-[#FB7185] border-[#FB7185]/45 bg-[#FB7185]/10"
      : isUnknown
      ? "text-[#FBBF24] border-[#FBBF24]/40 bg-[#FBBF24]/10"
      : "text-[#34D399] border-[#34D399]/35 bg-[#34D399]/10";

    return (
      <article
        key={ev.id}
        className={`relative border ${borderClass} ${paddingClass} transition-all duration-200 hover:border-[#22D3EE]/60`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#22D3EE]">
              <Clock className="h-3.5 w-3.5" />
              {ev.event_time_label}
            </span>
            {ev.witness_perspective && (
              <span className="border border-[#F1F5F9]/12 bg-[#070B14] px-2 py-0.5 text-[10px] text-[#94A3B8]">
                {ev.witness_perspective}
              </span>
            )}
            {ev.is_missing_period && (
              <span className="border border-dashed border-[#94A3B8]/40 px-2 py-0.5 text-[10px] uppercase text-[#94A3B8]">
                Missing Time Window
              </span>
            )}
          </div>
          <span
            className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] uppercase ${badgeClass}`}
          >
            <StatusIcon className="h-3 w-3" />
            {ev.status}
          </span>
        </div>

        <h4 className="mt-2.5 text-lg font-medium text-[#F1F5F9]">{ev.title}</h4>
        {ev.description && zoom !== "compact" && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
            {ev.description}
          </p>
        )}

        {ev.source_refs && ev.source_refs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F1F5F9]/8 pt-3">
            {ev.source_refs.map((ref, idx) => {
              const info = sourceMap.get(ref.source_id);
              return (
                <button
                  key={`${ref.source_id}-${idx}`}
                  type="button"
                  onClick={() => onSelectSource?.(ref.source_id)}
                  className="cursor-pointer inline-flex items-center gap-1.5 border border-[#22D3EE]/30 bg-[#070B14] px-2.5 py-1 font-mono text-[10px] text-[#22D3EE] hover:border-[#22D3EE] hover:bg-[#162033]"
                >
                  <ExternalLink className="h-3 w-3" />
                  {info ? info.label : `Source ${idx + 1}`}
                </button>
              );
            })}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Timeline Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F1F5F9]/12 bg-[#101827] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWitnessFilter("all")}
            className={`cursor-pointer border px-3 py-1.5 font-mono text-[11px] uppercase ${
              witnessFilter === "all"
                ? "border-[#22D3EE] bg-[#162033] text-[#F1F5F9]"
                : "border-[#F1F5F9]/12 text-[#94A3B8]"
            }`}
          >
            All Witnesses
          </button>
          {perspectives.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setWitnessFilter(p)}
              className={`cursor-pointer border px-3 py-1.5 font-mono text-[11px] uppercase ${
                witnessFilter === p
                  ? "border-[#22D3EE] bg-[#162033] text-[#F1F5F9]"
                  : "border-[#F1F5F9]/12 text-[#94A3B8]"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter */}
          <select
            aria-label="Filter timeline status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-[#F1F5F9]"
          >
            <option value="all">All Markers ({timelineEvents.length})</option>
            <option value="agreed">Agreed Only</option>
            <option value="disputed">Disputed Only</option>
            <option value="unknown">Unknown / Gaps Only</option>
          </select>

          {/* Branching vs Spine mode */}
          <button
            type="button"
            onClick={() =>
              setLayout((l) => (l === "branches" ? "spine" : "branches"))
            }
            className="cursor-pointer inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#070B14] px-3 py-1.5 font-mono text-[11px] text-[#22D3EE] hover:border-[#22D3EE]"
          >
            <GitBranch className="h-3.5 w-3.5" />
            {layout === "branches" ? "Parallel Branches" : "Chronological Spine"}
          </button>

          {/* Zoom buttons */}
          <div className="flex items-center border border-[#F1F5F9]/15 bg-[#070B14]">
            <button
              type="button"
              aria-label="Zoom out timeline"
              onClick={() =>
                setZoom((z) => (z === "expanded" ? "standard" : "compact"))
              }
              className="cursor-pointer p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono text-[10px] uppercase text-[#22D3EE]">
              {zoom}
            </span>
            <button
              type="button"
              aria-label="Zoom in timeline"
              onClick={() =>
                setZoom((z) => (z === "compact" ? "standard" : "expanded"))
              }
              className="cursor-pointer p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Timeline Visualization */}
      {layout === "branches" && branchGroups.length > 1 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {branchGroups.map(([branchTitle, branchEvents]) => (
            <div
              key={branchTitle}
              className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#22D3EE]">
                  <GitBranch className="h-3.5 w-3.5" />
                  Branch: {branchTitle}
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  {branchEvents.length} markers
                </span>
              </div>
              <div className={`relative border-l border-[#22D3EE]/45 pl-4 ${spacingClass}`}>
                {branchEvents.map((ev) => (
                  <div key={ev.id} className="relative">
                    <span className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border border-[#22D3EE] bg-[#070B14]" />
                    {renderEventCard(ev)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`relative border-l-2 border-[#22D3EE]/50 pl-6 ${spacingClass}`}>
          {sortedEvents.map((ev) => (
            <div key={ev.id} className="relative">
              <span
                className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full border ${
                  ev.status === "disputed"
                    ? "border-[#FB7185] bg-[#FB7185]/30"
                    : ev.is_missing_period
                    ? "border-dashed border-[#94A3B8] bg-[#070B14]"
                    : "border-[#22D3EE] bg-[#22D3EE]"
                }`}
              />
              {renderEventCard(ev)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
