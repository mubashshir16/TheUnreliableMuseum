"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Edge,
  Node,
  Position,
} from "@xyflow/react";
import { ClaimStatus, Exhibition, GraphClaimNode } from "@/data/exhibitions";

const STATUS_BORDER: Record<ClaimStatus, string> = {
  agreed: "border-emerald-400/50",
  disputed: "border-[#22D3EE]",
  unknown: "border-amber-300/45",
};

const STATUS_BADGE: Record<ClaimStatus, string> = {
  agreed: "text-emerald-300 bg-emerald-500/10 border-emerald-400/30",
  disputed: "text-[#22D3EE] bg-[#22D3EE]/20 border-[#22D3EE]/40",
  unknown: "text-amber-200 bg-amber-400/10 border-amber-300/30",
};

export function ContradictionGraph({
  exhibition,
}: {
  exhibition: Exhibition;
}) {
  const [selectedNode, setSelectedNode] = useState<GraphClaimNode>(
    exhibition.graph.nodes[3] ?? exhibition.graph.nodes[0]
  );

  const nodes: Node[] = useMemo(
    () =>
      exhibition.graph.nodes.map((node) => ({
        id: node.id,
        position: { x: node.x, y: node.y },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-[#94A3B8]">
                  {node.kind === "source" ? "Source" : "Claim"}
                </span>
                {node.status && (
                  <span
                    className={`border px-1.5 py-0.5 font-mono text-[9px] uppercase ${STATUS_BADGE[node.status]}`}
                  >
                    {node.status}
                  </span>
                )}
              </div>
              <div className="text-xs font-medium leading-snug text-[#F1F5F9]">
                {node.title}
              </div>
              <div className="mt-1 font-mono text-[10px] text-[#94A3B8]">
                {node.subtitle}
              </div>
            </div>
          ),
        },
        style: {
          width: 235,
          background: node.kind === "source" ? "#162033" : "#101827",
          color: "#F1F5F9",
          border:
            selectedNode?.id === node.id
              ? "1px solid #22D3EE"
              : node.status === "disputed"
              ? "1px solid rgba(34, 211, 238, 0.45)"
              : "1px solid rgba(241, 245, 249, 0.14)",
          borderRadius: 2,
          padding: 12,
          boxShadow:
            selectedNode?.id === node.id
              ? "0 0 24px rgba(34, 211, 238, 0.35)"
              : "none",
        },
      })),
    [exhibition.graph.nodes, selectedNode?.id]
  );

  const edges: Edge[] = useMemo(
    () =>
      exhibition.graph.edges.map((edge) => {
        const stroke =
          edge.relation === "contradicts"
            ? "#FB7185"
            : edge.relation === "supports"
            ? "#34D399"
            : "#94A3B8";

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: "smoothstep",
          label: edge.label,
          animated: edge.relation === "contradicts",
          style: {
            stroke,
            strokeWidth: edge.relation === "contradicts" ? 2 : 1.5,
            strokeDasharray: edge.relation === "unresolved" ? "5 4" : undefined,
          },
          labelStyle: {
            fill: "#F1F5F9",
            fontSize: 10,
            fontFamily: "var(--font-ibm-plex-mono)",
          },
          labelBgPadding: [6, 3] as [number, number],
          labelBgBorderRadius: 2,
          labelBgStyle: {
            fill: "#070B14",
            fillOpacity: 0.94,
          },
        };
      }),
    [exhibition.graph.edges]
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="h-[460px] border border-[#F1F5F9]/12 bg-[#070B14] lg:col-span-8">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          onNodeClick={(_, rfNode) => {
            const found = exhibition.graph.nodes.find(
              (n) => n.id === rfNode.id
            );
            if (found) setSelectedNode(found);
          }}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="rgba(34, 211, 238, 0.12)" gap={24} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      <div className="flex flex-col justify-between border border-[#F1F5F9]/12 bg-[#101827] p-6 lg:col-span-4">
        <div className="space-y-4">
          <div className="border-b border-[#F1F5F9]/10 pb-3 font-mono text-[11px] tracking-[0.16em] uppercase text-[#22D3EE]">
            Source Details
          </div>

          {selectedNode && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#94A3B8]">
                  {selectedNode.kind === "source"
                    ? "Primary Source"
                    : "Extracted Claim"}
                </span>
                {selectedNode.status && (
                  <span
                    className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                      STATUS_BORDER[selectedNode.status]
                    } ${STATUS_BADGE[selectedNode.status]}`}
                  >
                    {selectedNode.status}
                  </span>
                )}
              </div>

              <h4 className="text-lg font-medium text-[#F1F5F9]">
                {selectedNode.title}
              </h4>

              <p className="text-sm leading-relaxed text-[#94A3B8]">
                {selectedNode.subtitle}
              </p>

              <div className="border border-[#F1F5F9]/10 bg-[#070B14] p-3 font-mono text-xs text-[#22D3EE]">
                Source: {selectedNode.sourceRef}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-2 border-t border-[#F1F5F9]/10 pt-4 font-mono text-[10px] text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-4 bg-[#22D3EE]" />
            <span>Animated line = Direct contradiction</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-4 bg-[#22D3EE]" />
            <span>Solid line = Supporting source</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 border-t border-dashed border-[#94A3B8]" />
            <span>Dashed line = Unresolved gap</span>
          </div>
        </div>
      </div>
    </div>
  );
}
