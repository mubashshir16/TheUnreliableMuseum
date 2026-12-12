"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Edge,
  MiniMap,
  Node,
  Position,
} from "@xyflow/react";
import {
  Eye,
  Filter,
  Layers,
  Network,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  ApiClaim,
  ApiClaimSource,
  ApiContradiction,
  ApiEvidence,
  ApiTestimony,
} from "@/lib/api";

type LayoutMode = "layered" | "radial" | "matrix";
type RelationFilter =
  | "all"
  | "contradiction"
  | "agreement"
  | "partial_agreement"
  | "unrelated"
  | "insufficient_evidence";

const REL_STYLE: Record<
  string,
  { color: string; bg: string; label: string; animated: boolean }
> = {
  contradiction: {
    color: "#FB7185",
    bg: "rgba(251, 113, 133, 0.14)",
    label: "Contradiction",
    animated: true,
  },
  agreement: {
    color: "#34D399",
    bg: "rgba(52, 211, 153, 0.12)",
    label: "Agreement",
    animated: false,
  },
  partial_agreement: {
    color: "#FBBF24",
    bg: "rgba(251, 191, 36, 0.12)",
    label: "Partial Agreement",
    animated: true,
  },
  unrelated: {
    color: "#94A3B8",
    bg: "rgba(137, 132, 124, 0.1)",
    label: "Unrelated",
    animated: false,
  },
  insufficient_evidence: {
    color: "#F1F5F9",
    bg: "rgba(241, 245, 249, 0.1)",
    label: "Insufficient Evidence",
    animated: false,
  },
};

interface InspectorSelection {
  kind: "source" | "claim" | "contradiction";
  id: string;
  title: string;
  status?: string;
  subtitle: string;
  missingInfo?: string | null;
  entities?: ApiClaim["entities"];
  excerpts: {
    label: string;
    text: string;
    stance: string;
    evidenceId?: string | null;
  }[];
  relatedNotes: string[];
}

export function LiveContradictionGraph({
  claims,
  claimSources,
  contradictions,
  testimonies,
  evidence,
  onInspectEvidence,
}: {
  claims: ApiClaim[];
  claimSources: ApiClaimSource[];
  contradictions: ApiContradiction[];
  testimonies: ApiTestimony[];
  evidence: ApiEvidence[];
  onInspectEvidence?: (ev: ApiEvidence) => void;
}) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("layered");
  const [searchQuery, setSearchQuery] = useState("");
  const [witnessFilter, setWitnessFilter] = useState<string>("all");
  const [relFilter, setRelFilter] = useState<RelationFilter>("all");
  const [expandEvidenceNodes, setExpandEvidenceNodes] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(
    claims[0] ? `c-${claims[0].id}` : null
  );

  const testimonyById = useMemo(
    () => new Map(testimonies.map((t) => [t.id, t])),
    [testimonies]
  );
  const evidenceById = useMemo(
    () => new Map(evidence.map((e) => [e.id, e])),
    [evidence]
  );
  const claimById = useMemo(
    () => new Map(claims.map((c) => [c.id, c])),
    [claims]
  );

  const witnessOptions = useMemo(() => {
    return testimonies.map((t) => ({ id: t.id, name: t.witness_name }));
  }, [testimonies]);

  const filteredContradictions = useMemo(() => {
    return contradictions.filter((c) => {
      if (relFilter !== "all" && c.relationship_class !== relFilter) {
        return false;
      }
      return true;
    });
  }, [contradictions, relFilter]);

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return claims.filter((c) => {
      if (witnessFilter !== "all") {
        const linkedToWitness = claimSources.some(
          (s) => s.claim_id === c.id && s.testimony_id === witnessFilter
        );
        if (!linkedToWitness) return false;
      }
      if (relFilter !== "all") {
        const hasRel = filteredContradictions.some(
          (ctr) => ctr.claim_a_id === c.id || ctr.claim_b_id === c.id
        );
        if (!hasRel) return false;
      }
      if (q) {
        const inClaim =
          c.claim_text.toLowerCase().includes(q) ||
          (c.topic || "").toLowerCase().includes(q);
        const inExcerpt = claimSources.some(
          (s) => s.claim_id === c.id && s.excerpt.toLowerCase().includes(q)
        );
        if (!inClaim && !inExcerpt) return false;
      }
      return true;
    });
  }, [claims, claimSources, filteredContradictions, witnessFilter, relFilter, searchQuery]);

  // Connected neighbor highlighting when a node is selected
  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedId) return set;
    set.add(selectedId);

    if (selectedId.startsWith("c-")) {
      const cid = selectedId.slice(2);
      claimSources
        .filter((cs) => cs.claim_id === cid)
        .forEach((cs) => {
          if (cs.testimony_id) set.add(`t-${cs.testimony_id}`);
          if (cs.evidence_id) set.add(`e-${cs.evidence_id}`);
        });
      filteredContradictions.forEach((ctr) => {
        if (ctr.claim_a_id === cid) {
          set.add(`c-${ctr.claim_b_id}`);
          set.add(`x-${ctr.id}`);
        }
        if (ctr.claim_b_id === cid) {
          set.add(`c-${ctr.claim_a_id}`);
          set.add(`x-${ctr.id}`);
        }
      });
    } else if (selectedId.startsWith("t-") || selectedId.startsWith("e-")) {
      const rawId = selectedId.slice(2);
      const isTestimony = selectedId.startsWith("t-");
      claimSources
        .filter((cs) =>
          isTestimony ? cs.testimony_id === rawId : cs.evidence_id === rawId
        )
        .forEach((cs) => set.add(`c-${cs.claim_id}`));
    } else if (selectedId.startsWith("x-")) {
      const xid = selectedId.slice(2);
      const ctr = filteredContradictions.find((c) => c.id === xid);
      if (ctr) {
        set.add(`c-${ctr.claim_a_id}`);
        set.add(`c-${ctr.claim_b_id}`);
      }
    }
    return set;
  }, [selectedId, claimSources, filteredContradictions]);

  const { nodes, edges } = useMemo(() => {
    const rfNodes: Node[] = [];
    const rfEdges: Edge[] = [];
    const allowedClaimIds = new Set(filteredClaims.map((c) => c.id));
    const addedSources = new Set<string>();

    const relevantSources = claimSources.filter((cs) => {
      if (!allowedClaimIds.has(cs.claim_id)) return false;
      if (cs.evidence_id && !expandEvidenceNodes) return false;
      return true;
    });

    const uniqueSourceKeys: {
      nodeId: string;
      isTestimony: boolean;
      label: string;
      sub: string;
    }[] = [];

    for (const cs of relevantSources) {
      const sid = cs.testimony_id
        ? `t-${cs.testimony_id}`
        : cs.evidence_id
        ? `e-${cs.evidence_id}`
        : "";
      if (!sid || addedSources.has(sid)) continue;
      addedSources.add(sid);
      const t = cs.testimony_id ? testimonyById.get(cs.testimony_id) : undefined;
      const e = cs.evidence_id ? evidenceById.get(cs.evidence_id) : undefined;
      uniqueSourceKeys.push({
        nodeId: sid,
        isTestimony: Boolean(t),
        label: t?.witness_name || e?.title || "Source",
        sub: t ? t.witness_role || "Witness" : e?.evidence_type || "Evidence",
      });
    }

    const totalSources = uniqueSourceKeys.length;
    const totalClaims = filteredClaims.length;
    const hasHighlight = Boolean(selectedId && connectedIds.size > 0);

    // Position helper
    const sourcePos = (idx: number): { x: number; y: number } => {
      if (layoutMode === "radial") {
        const angle = (idx / Math.max(1, totalSources)) * Math.PI * 2;
        return {
          x: 450 + Math.cos(angle) * 340,
          y: 310 + Math.sin(angle) * 260,
        };
      }
      if (layoutMode === "matrix") {
        return { x: 20 + (idx % 2) * 240, y: 20 + Math.floor(idx / 2) * 125 };
      }
      return { x: 20, y: 20 + idx * 135 };
    };

    const claimPos = (idx: number): { x: number; y: number } => {
      if (layoutMode === "radial") {
        const angle = (idx / Math.max(1, totalClaims)) * Math.PI * 2 + 0.3;
        return {
          x: 430 + Math.cos(angle) * 165,
          y: 295 + Math.sin(angle) * 145,
        };
      }
      if (layoutMode === "matrix") {
        return {
          x: 540 + (idx % 2) * 290,
          y: 20 + Math.floor(idx / 2) * 140,
        };
      }
      return { x: 390, y: 15 + idx * 142 };
    };

    const contraPos = (idx: number): { x: number; y: number } => {
      if (layoutMode === "radial") {
        const angle = (idx / Math.max(1, filteredContradictions.length)) * Math.PI * 2;
        return {
          x: 440 + Math.cos(angle) * 52,
          y: 300 + Math.sin(angle) * 52,
        };
      }
      if (layoutMode === "matrix") {
        return { x: 1150, y: 20 + idx * 150 };
      }
      return { x: 800, y: 40 + idx * 155 };
    };

    // Add Source nodes
    uniqueSourceKeys.forEach((src, idx) => {
      const dimmed = hasHighlight && !connectedIds.has(src.nodeId);
      const isSelected = selectedId === src.nodeId;
      rfNodes.push({
        id: src.nodeId,
        position: sourcePos(idx),
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#22D3EE]">
                <span>{src.isTestimony ? "Witness" : "Evidence"}</span>
                {!src.isTestimony && <span className="text-[#94A3B8]">Artifact</span>}
              </div>
              <div className="mt-1 text-xs font-medium text-[#F1F5F9]">
                {src.label}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
                {src.sub}
              </div>
            </div>
          ),
        },
        style: {
          width: 225,
          background: src.isTestimony ? "#162033" : "#131C2E",
          color: "#F1F5F9",
          border: isSelected
            ? "1.5px solid #22D3EE"
            : src.isTestimony
            ? "1px solid rgba(241, 245, 249, 0.16)"
            : "1px solid rgba(34, 211, 238, 0.45)",
          borderRadius: 2,
          padding: 11,
          opacity: dimmed ? 0.3 : 1,
          transition: "opacity 180ms ease, border-color 180ms ease",
        },
      });
    });

    // Add Claim nodes
    filteredClaims.forEach((c, idx) => {
      const nodeId = `c-${c.id}`;
      const dimmed = hasHighlight && !connectedIds.has(nodeId);
      const isSelected = selectedId === nodeId;
      rfNodes.push({
        id: nodeId,
        position: claimPos(idx),
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[9px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  {c.topic || "Claim"}
                </span>
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                    c.status === "disputed"
                      ? "border-[#FB7185]/50 bg-[#FB7185]/15 text-[#FB7185]"
                      : c.status === "agreed"
                      ? "border-[#34D399]/40 bg-[#34D399]/10 text-[#34D399]"
                      : "border-[#22D3EE]/40 bg-[#22D3EE]/20 text-[#22D3EE]"
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <div className="text-xs font-medium leading-snug text-[#F1F5F9]">
                {c.claim_text}
              </div>
              {c.entities?.estimated_time && (
                <div className="mt-1.5 font-mono text-[9px] text-[#22D3EE]/80">
                  Time cue: {c.entities.estimated_time}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 270,
          background: "#101827",
          color: "#F1F5F9",
          border: isSelected
            ? "1.5px solid #22D3EE"
            : c.status === "disputed"
            ? "1px solid rgba(251, 113, 133, 0.5)"
            : "1px solid rgba(241, 245, 249, 0.14)",
          borderRadius: 2,
          padding: 11,
          opacity: dimmed ? 0.3 : 1,
          transition: "opacity 180ms ease",
        },
      });
    });

    // Source -> Claim edges
    relevantSources.forEach((cs) => {
      const sid = cs.testimony_id
        ? `t-${cs.testimony_id}`
        : cs.evidence_id
        ? `e-${cs.evidence_id}`
        : "";
      if (!sid) return;
      const targetId = `c-${cs.claim_id}`;
      const isActive =
        !hasHighlight || (connectedIds.has(sid) && connectedIds.has(targetId));
      const stroke =
        cs.stance === "contradicts"
          ? "#FB7185"
          : cs.stance === "supports"
          ? "#22D3EE"
          : "#94A3B8";
      rfEdges.push({
        id: `sc-${cs.id}`,
        source: sid,
        target: targetId,
        label: cs.stance,
        animated: cs.stance === "contradicts",
        style: {
          stroke,
          strokeWidth: isActive ? 1.7 : 1,
          opacity: isActive ? 0.9 : 0.18,
        },
        labelStyle: { fill: "#94A3B8", fontSize: 10 },
        labelBgStyle: { fill: "#070B14", fillOpacity: 0.88 },
      });
    });

    // Add Contradiction / Relationship nodes & links
    filteredContradictions.forEach((ctr, idx) => {
      if (!allowedClaimIds.has(ctr.claim_a_id) && !allowedClaimIds.has(ctr.claim_b_id)) {
        return;
      }
      const xid = `x-${ctr.id}`;
      const meta = REL_STYLE[ctr.relationship_class] || REL_STYLE.contradiction;
      const dimmed = hasHighlight && !connectedIds.has(xid);
      const isSelected = selectedId === xid;

      rfNodes.push({
        id: xid,
        position: contraPos(idx),
        sourcePosition: Position.Left,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div
                className="font-mono text-[9px] uppercase tracking-[0.14em]"
                style={{ color: meta.color }}
              >
                {meta.label} · {ctr.contradiction_type}
              </div>
              <div className="mt-1 text-xs leading-snug text-[#F1F5F9]">
                {ctr.explanation.slice(0, 115)}
                {ctr.explanation.length > 115 ? "..." : ""}
              </div>
            </div>
          ),
        },
        style: {
          width: 260,
          background: "#162033",
          border: isSelected ? `1.5px solid ${meta.color}` : `1px solid ${meta.color}88`,
          borderRadius: 2,
          padding: 11,
          opacity: dimmed ? 0.3 : 1,
        },
      });

      [ctr.claim_a_id, ctr.claim_b_id].forEach((cid, leg) => {
        if (!allowedClaimIds.has(cid)) return;
        const cNodeId = `c-${cid}`;
        const activeEdge =
          !hasHighlight || (connectedIds.has(xid) && connectedIds.has(cNodeId));
        rfEdges.push({
          id: `rel-${ctr.id}-${leg}`,
          source: cNodeId,
          target: xid,
          animated: meta.animated,
          style: {
            stroke: meta.color,
            strokeWidth: activeEdge ? 1.8 : 1,
            strokeDasharray:
              ctr.relationship_class === "contradiction" ? "5 4" : undefined,
            opacity: activeEdge ? 0.92 : 0.18,
          },
        });
      });
    });

    return { nodes: rfNodes, edges: rfEdges };
  }, [
    filteredClaims,
    filteredContradictions,
    claimSources,
    testimonyById,
    evidenceById,
    expandEvidenceNodes,
    layoutMode,
    selectedId,
    connectedIds,
  ]);

  const selectedInspector: InspectorSelection | null = useMemo(() => {
    if (!selectedId) return null;

    if (selectedId.startsWith("c-")) {
      const claim = claimById.get(selectedId.slice(2));
      if (!claim) return null;
      const relatedCtrs = filteredContradictions.filter(
        (c) => c.claim_a_id === claim.id || c.claim_b_id === claim.id
      );
      return {
        kind: "claim",
        id: claim.id,
        title: claim.claim_text,
        status: claim.status,
        subtitle: claim.topic || "Extracted Claim",
        missingInfo: claim.missing_info,
        entities: claim.entities,
        excerpts: claimSources
          .filter((s) => s.claim_id === claim.id)
          .map((s) => ({
            label:
              (s.testimony_id && testimonyById.get(s.testimony_id)?.witness_name) ||
              (s.evidence_id && evidenceById.get(s.evidence_id)?.title) ||
              "Source",
            text: s.excerpt,
            stance: s.stance,
            evidenceId: s.evidence_id,
          })),
        relatedNotes: relatedCtrs.map(
          (r) => `${(REL_STYLE[r.relationship_class]?.label || r.relationship_class)}: ${r.explanation}`
        ),
      };
    }

    if (selectedId.startsWith("t-")) {
      const t = testimonyById.get(selectedId.slice(2));
      if (!t) return null;
      return {
        kind: "source",
        id: t.id,
        title: t.witness_name,
        subtitle: t.perspective_label || t.witness_role || "Witness Testimony",
        excerpts: claimSources
          .filter((s) => s.testimony_id === t.id)
          .map((s) => ({
            label: claimById.get(s.claim_id)?.topic || "Linked Claim",
            text: s.excerpt,
            stance: s.stance,
          })),
        relatedNotes: [t.content],
      };
    }

    if (selectedId.startsWith("e-")) {
      const ev = evidenceById.get(selectedId.slice(2));
      if (!ev) return null;
      return {
        kind: "source",
        id: ev.id,
        title: ev.title,
        subtitle: `${ev.evidence_type.toUpperCase()} · ${ev.original_filename}`,
        excerpts: claimSources
          .filter((s) => s.evidence_id === ev.id)
          .map((s) => ({
            label: claimById.get(s.claim_id)?.topic || "Linked Claim",
            text: s.excerpt,
            stance: s.stance,
            evidenceId: ev.id,
          })),
        relatedNotes: ev.description ? [ev.description] : [],
      };
    }

    if (selectedId.startsWith("x-")) {
      const ctr = filteredContradictions.find((c) => c.id === selectedId.slice(2));
      if (!ctr) return null;
      const claimA = claimById.get(ctr.claim_a_id);
      const claimB = claimById.get(ctr.claim_b_id);
      return {
        kind: "contradiction",
        id: ctr.id,
        title: `${REL_STYLE[ctr.relationship_class]?.label || ctr.relationship_class} (${ctr.contradiction_type})`,
        status: `Severity ${ctr.severity}/5`,
        subtitle: "Claim Relationship Node",
        excerpts: [claimA, claimB]
          .filter((x): x is ApiClaim => Boolean(x))
          .map((c) => ({
            label: c.topic || "Claim",
            text: c.claim_text,
            stance: c.status,
          })),
        relatedNotes: [ctr.explanation],
      };
    }

    return null;
  }, [
    selectedId,
    claimById,
    claimSources,
    filteredContradictions,
    testimonyById,
    evidenceById,
  ]);

  if (claims.length === 0) {
    return (
      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-8 text-sm text-[#94A3B8]">
        No curator-approved AI claims are visible yet for this exhibition.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Interactive Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#F1F5F9]/12 bg-[#101827] p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search claims or excerpts..."
              className="w-52 border border-[#F1F5F9]/15 bg-[#070B14] py-1.5 pl-8 pr-7 font-mono text-[11px] text-[#F1F5F9] outline-none focus:border-[#22D3EE]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#070B14] px-2.5 py-1.5">
            <Filter className="h-3 w-3 text-[#22D3EE]" />
            <select
              aria-label="Filter by witness"
              value={witnessFilter}
              onChange={(e) => setWitnessFilter(e.target.value)}
              className="cursor-pointer bg-transparent font-mono text-[11px] text-[#F1F5F9] outline-none"
            >
              <option value="all" className="bg-[#070B14]">
                All Witnesses ({witnessOptions.length})
              </option>
              {witnessOptions.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#070B14]">
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setExpandEvidenceNodes((v) => !v)}
            className={`cursor-pointer inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] ${
              expandEvidenceNodes
                ? "border-[#22D3EE]/55 bg-[#162033] text-[#22D3EE]"
                : "border-[#F1F5F9]/15 bg-[#070B14] text-[#94A3B8]"
            }`}
          >
            <Layers className="h-3 w-3" />
            {expandEvidenceNodes ? "Evidence Nodes: Shown" : "Evidence Nodes: Hidden"}
          </button>
        </div>

        {/* Layout Selector */}
        <div className="flex items-center gap-1 border border-[#F1F5F9]/15 bg-[#070B14] p-1">
          {(["layered", "radial", "matrix"] as LayoutMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayoutMode(mode)}
              className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                layoutMode === mode
                  ? "bg-[#22D3EE] text-[#070B14] font-medium"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Relationship Legend & Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setRelFilter("all")}
          className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${
            relFilter === "all"
              ? "border-[#22D3EE] bg-[#162033] text-[#F1F5F9]"
              : "border-[#F1F5F9]/12 bg-[#101827] text-[#94A3B8]"
          }`}
        >
          All Relations ({contradictions.length})
        </button>
        {Object.entries(REL_STYLE).map(([key, meta]) => {
          const count = contradictions.filter(
            (c) => c.relationship_class === key
          ).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setRelFilter(key as RelationFilter)}
              className={`cursor-pointer inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${
                relFilter === key
                  ? "border-[#F1F5F9]/50 bg-[#162033] text-[#F1F5F9]"
                  : "border-[#F1F5F9]/10 bg-[#101827] text-[#94A3B8]"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              {meta.label} ({count})
            </button>
          );
        })}
        {selectedId && (
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="cursor-pointer ml-auto font-mono text-[10px] uppercase text-[#22D3EE] underline"
          >
            Clear Focus Highlight
          </button>
        )}
      </div>

      {/* Graph Canvas + Source Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-[580px] border border-[#F1F5F9]/12 bg-[#070B14] lg:col-span-8">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
          >
            <Background color="#1E293B" gap={26} />
            <Controls />
            <MiniMap
              style={{ background: "#101827", border: "1px solid rgba(242,240,247,0.12)" }}
              nodeColor="#22D3EE"
              maskColor="rgba(7, 11, 20, 0.72)"
            />
          </ReactFlow>
        </div>

        <aside className="flex flex-col border border-[#F1F5F9]/12 bg-[#101827] p-6 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-3">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
              <Network className="h-3.5 w-3.5" />
              Node Inspector
            </span>
            {selectedInspector?.status && (
              <span className="border border-[#22D3EE]/40 bg-[#162033] px-2 py-0.5 font-mono text-[10px] uppercase text-[#22D3EE]">
                {selectedInspector.status}
              </span>
            )}
          </div>

          {selectedInspector ? (
            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1 max-h-[490px]">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  {selectedInspector.kind} · {selectedInspector.subtitle}
                </div>
                <h4 className="mt-1.5 text-base font-medium leading-snug text-[#F1F5F9]">
                  {selectedInspector.title}
                </h4>
              </div>

              {selectedInspector.entities && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedInspector.entities.people?.map((p) => (
                    <span
                      key={p}
                      className="border border-[#F1F5F9]/10 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-[#22D3EE]"
                    >
                      Person: {p}
                    </span>
                  ))}
                  {selectedInspector.entities.locations?.map((l) => (
                    <span
                      key={l}
                      className="border border-[#F1F5F9]/10 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]"
                    >
                      Place: {l}
                    </span>
                  ))}
                </div>
              )}

              {selectedInspector.missingInfo && (
                <div className="border border-[#FBBF24]/30 bg-[#FBBF24]/8 p-2.5 font-mono text-[11px] text-[#FBBF24]">
                  Missing Detail: {selectedInspector.missingInfo}
                </div>
              )}

              {selectedInspector.excerpts.length > 0 && (
                <div className="space-y-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Original Source Excerpts ({selectedInspector.excerpts.length})
                  </div>
                  {selectedInspector.excerpts.map((ex, i) => {
                    const matchedEv = ex.evidenceId
                      ? evidenceById.get(ex.evidenceId)
                      : undefined;
                    return (
                      <div
                        key={i}
                        className="border border-[#F1F5F9]/10 bg-[#070B14] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-[#22D3EE]">
                          <span>{ex.label}</span>
                          <span className="text-[#94A3B8]">{ex.stance}</span>
                        </div>
                        <p className="text-xs italic leading-relaxed text-[#F1F5F9]/85">
                          &ldquo;{ex.text}&rdquo;
                        </p>
                        {matchedEv && onInspectEvidence && (
                          <button
                            type="button"
                            onClick={() => onInspectEvidence(matchedEv)}
                            className="cursor-pointer mt-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#22D3EE] hover:underline"
                          >
                            <Eye className="h-3 w-3" /> Open Evidence Artifact
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedInspector.relatedNotes.length > 0 && (
                <div className="space-y-2 border-t border-[#F1F5F9]/10 pt-3">
                  <div className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
                    <Sparkles className="h-3 w-3" /> Analysis &amp; Source Context
                  </div>
                  {selectedInspector.relatedNotes.map((note, i) => (
                    <p
                      key={i}
                      className="text-xs leading-relaxed text-[#94A3B8] whitespace-pre-wrap"
                    >
                      {note}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-8 text-xs leading-relaxed text-[#94A3B8]">
              Select any witness, evidence artifact, extracted claim, or
              relationship node on the canvas to highlight connected sources and
              inspect verbatim excerpts.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
