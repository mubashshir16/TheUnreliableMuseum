"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Play, Upload, Cpu, GitCompare, Box } from "lucide-react";
import { MagneticButton } from "@/components/ui/MagneticButton";
import {
  NETWORK_NODES,
  type NetworkNodeInfo,
} from "@/components/three/MemorySculpture";

const MemorySculpture = dynamic(
  () =>
    import("@/components/three/MemorySculpture").then(
      (mod) => mod.MemorySculpture
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#94A3B8]">
          Initializing 3D Evidence Graph...
        </div>
      </div>
    ),
  }
);

export function HeroSection() {
  const [selectedNode, setSelectedNode] = useState<NetworkNodeInfo>(
    NETWORK_NODES.find((n) => n.id === "conflict-hub") || NETWORK_NODES[0]
  );

  return (
    <section className="relative flex min-h-screen flex-col justify-between overflow-hidden border-b border-[#F1F5F9]/10 bg-[#070B14] pt-24 pb-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 forensic-grid-bg opacity-75"
      />

      <div className="relative mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
        {/* Left: Clear Product Communication */}
        <div className="z-10 space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2.5 border border-[#22D3EE]/35 bg-[#101827] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
            <span className="h-1.5 w-1.5 bg-[#22D3EE]" />
            <span>AI Event Reconstruction Platform</span>
          </div>

          <motion.h1
            initial={{ opacity: 0.92, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-4xl font-semibold leading-[1.04] tracking-[-0.03em] text-[#F1F5F9] sm:text-6xl xl:text-[4.15rem]"
          >
            <span className="block">One Event.</span>
            <span className="block">Multiple Memories.</span>
            <span className="block text-[#22D3EE]">
              Discover the Contradictions.
            </span>
          </motion.h1>

          <p className="max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
            Upload testimonies, photographs and recordings. Let AI uncover
            conflicting accounts, reconstruct timelines and transform your
            evidence into an interactive digital museum.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <MagneticButton href="/create" variant="primary">
              Create an Investigation
              <ArrowRight className="h-4 w-4" />
            </MagneticButton>

            <MagneticButton href="#interactive-demo" variant="secondary">
              <Play className="h-3.5 w-3.5 text-[#22D3EE]" />
              Try Interactive Demo
            </MagneticButton>
          </div>

          {/* 5-Second Clarity Strip */}
          <div className="grid grid-cols-2 gap-3 border-t border-[#F1F5F9]/10 pt-5 sm:grid-cols-4 font-mono text-[11px]">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#22D3EE]">
                <Upload className="h-3.5 w-3.5" />
                <span>01 Upload</span>
              </div>
              <p className="text-[#94A3B8] leading-snug">
                Notes, photos, PDFs &amp; audio
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#34D399]">
                <Cpu className="h-3.5 w-3.5" />
                <span>02 Analyze</span>
              </div>
              <p className="text-[#94A3B8] leading-snug">
                AI claims &amp; OCR extraction
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#FB7185]">
                <GitCompare className="h-3.5 w-3.5" />
                <span>03 Detect</span>
              </div>
              <p className="text-[#94A3B8] leading-snug">
                Agreements &amp; conflicts
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[#F1F5F9]">
                <Box className="h-3.5 w-3.5 text-[#22D3EE]" />
                <span>04 Explore</span>
              </div>
              <p className="text-[#94A3B8] leading-snug">
                Timelines &amp; 3D gallery
              </p>
            </div>
          </div>
        </div>

        {/* Right: Interactive 3D Evidence Network */}
        <div className="flex flex-col border border-[#F1F5F9]/12 bg-[#101827]/75 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9]/10 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em]">
            <span className="text-[#F1F5F9]">
              3D Evidence Network · Sample Investigation
            </span>
            <div className="flex items-center gap-3 text-[#94A3B8]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 bg-[#34D399]" /> Agreement
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 bg-[#FB7185]" /> Contradiction
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 bg-[#22D3EE]" /> Evidence
              </span>
            </div>
          </div>

          <div className="relative h-[340px] w-full sm:h-[420px]">
            <MemorySculpture
              selectedNode={selectedNode}
              onSelectNode={setSelectedNode}
            />
          </div>

          {/* Clickable Node Readout Bar */}
          <div className="border-t border-[#F1F5F9]/10 bg-[#070B14]/85 px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="font-mono text-[11px] uppercase tracking-[0.12em]"
                style={{ color: selectedNode.color }}
              >
                {selectedNode.label}
              </span>
              <div className="flex flex-wrap gap-1">
                {NETWORK_NODES.slice(0, 5).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNode(n)}
                    className={`cursor-pointer border px-2 py-0.5 font-mono text-[9px] uppercase transition-colors ${
                      selectedNode.id === n.id
                        ? "border-[#22D3EE] bg-[#22D3EE]/15 text-[#F1F5F9]"
                        : "border-[#F1F5F9]/12 text-[#94A3B8] hover:text-[#F1F5F9]"
                    }`}
                  >
                    {n.kind}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              {selectedNode.detail}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
