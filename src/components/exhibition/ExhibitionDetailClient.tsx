"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Clock,
  Eye,
  FileText,
  GitBranch,
  Headphones,
  Pause,
  Play,
  SplitSquareHorizontal,
  Vote,
  X,
} from "lucide-react";
import { ClaimStatus, EvidenceArtifact, Exhibition } from "@/data/exhibitions";
import { ContradictionGraph } from "@/components/exhibition/ContradictionGraph";

type DetailTab = "parallel" | "graph" | "timeline" | "evidence";

const STATUS_STYLE: Record<ClaimStatus, string> = {
  agreed: "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
  disputed: "border-[#22D3EE]/45 bg-[#22D3EE]/20 text-[#22D3EE]",
  unknown: "border-amber-300/35 bg-amber-400/10 text-amber-200",
};

export function ExhibitionDetailClient({
  exhibition,
}: {
  exhibition: Exhibition;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>("parallel");
  const [focusedBranch, setFocusedBranch] = useState<"both" | "a" | "b">("both");
  const [playingEchoId, setPlayingEchoId] = useState<string | null>(null);
  const [activeEchoTime, setActiveEchoTime] = useState<number>(8);
  const [zoomedEvidence, setZoomedEvidence] = useState<EvidenceArtifact | null>(
    null
  );
  const [selectedVerdict, setSelectedVerdict] = useState<string>(
    exhibition.visitorInterpretations[0].id
  );
  const [customNote, setCustomNote] = useState("");
  const [submittedDemoVerdict, setSubmittedDemoVerdict] = useState(false);

  const pA = exhibition.perspectives[0];
  const pB = exhibition.perspectives[1];

  const tabs: { id: DetailTab; label: string; icon: typeof GitBranch }[] = [
    { id: "parallel", label: "Parallel Realities", icon: SplitSquareHorizontal },
    { id: "graph", label: "Contradiction Graph", icon: GitBranch },
    { id: "timeline", label: "Fragmented Timeline", icon: Clock },
    { id: "evidence", label: "Evidence, Echoes & Verdict", icon: Headphones },
  ];

  return (
    <div className="min-h-screen bg-[#070B14] pt-20">
      {/* Exhibition Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#F1F5F9]/10">
        <div className="absolute inset-0">
          <Image
            src={exhibition.image}
            alt={exhibition.title}
            fill
            priority
            className="object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/80 to-[#070B14]/70" />
        </div>

        <div className="relative mx-auto max-w-[1400px] px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.14em] uppercase text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#22D3EE]" />
              Back to Collections
            </Link>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/museum/${exhibition.slug}`}
                className="inline-flex items-center gap-1.5 border border-[#22D3EE]/45 bg-[#22D3EE] px-3.5 py-1.5 font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-[#070B14] transition-colors hover:bg-[#38E1FA]"
              >
                <Box className="h-3.5 w-3.5" />
                Enter 3D Room
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <span className="border border-[#22D3EE]/40 bg-[#162033]/85 px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] uppercase text-[#22D3EE]">
                Room {exhibition.archiveCode} · Sample Story
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs tracking-[0.14em] uppercase text-[#94A3B8]">
                <span>{exhibition.eventDate}</span>
                <span>·</span>
                <span>{exhibition.location}</span>
                <span>·</span>
                <span className="text-[#22D3EE]">{exhibition.category}</span>
              </div>

              <h1 className="font-display text-5xl font-bold uppercase leading-[0.9] tracking-[-0.02em] text-[#F1F5F9] sm:text-7xl">
                {exhibition.title}
              </h1>

              <p className="max-w-2xl font-display text-xl leading-snug text-[#F1F5F9]/85 sm:text-2xl">
                {exhibition.description}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 border border-[#F1F5F9]/12 bg-[#101827]/90 p-5 lg:col-span-4">
              <div>
                <div className="font-mono text-2xl font-medium text-[#22D3EE]">
                  {exhibition.divergenceScore}%
                </div>
                <div className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#94A3B8]">
                  Divergence
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-medium text-[#F1F5F9]">
                  {exhibition.witnessCount}
                </div>
                <div className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#94A3B8]">
                  Witnesses
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-medium text-[#F1F5F9]">
                  {exhibition.evidenceCount}
                </div>
                <div className="mt-1 font-mono text-[10px] tracking-[0.14em] uppercase text-[#94A3B8]">
                  Artifacts
                </div>
              </div>
            </div>
          </div>

          <p className="mt-8 border-l-2 border-[#22D3EE] pl-4 font-mono text-xs leading-relaxed text-[#94A3B8]">
            NOTE: {exhibition.curatorialNote}
          </p>
        </div>
      </section>

      {/* Interactive Lens Selector */}
      <div className="border-b border-[#F1F5F9]/10 bg-[#101827]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-5 py-3 sm:px-8 lg:px-12">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 font-mono text-xs tracking-[0.1em] uppercase transition-colors ${
                  active
                    ? "text-[#F1F5F9]"
                    : "text-[#94A3B8] hover:text-[#F1F5F9]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="exhibit-lens-tab"
                    className="absolute inset-0 border border-[#22D3EE]/45 bg-[#162033]"
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 text-[#22D3EE]" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lens Content */}
      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
        <AnimatePresence mode="wait">
          {activeTab === "parallel" && (
            <motion.div
              key="parallel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-medium text-[#F1F5F9]">
                    Parallel Realities Split View
                  </h2>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Compare incompatible eyewitness reconstructions side by side.
                    AI interpretations remain clearly marked and source-linked.
                  </p>
                </div>

                <div className="flex border border-[#F1F5F9]/12 bg-[#101827] p-1 font-mono text-[11px] uppercase">
                  {[
                    { id: "both", label: "Split Screen" },
                    { id: "a", label: "Account A" },
                    { id: "b", label: "Account B" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setFocusedBranch(opt.id as "both" | "a" | "b")
                      }
                      className={`cursor-pointer px-3 py-1.5 transition-colors ${
                        focusedBranch === opt.id
                          ? "bg-[#22D3EE] text-[#070B14] font-medium"
                          : "text-[#94A3B8] hover:text-[#F1F5F9]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`grid gap-6 ${
                  focusedBranch === "both"
                    ? "grid-cols-1 lg:grid-cols-2"
                    : "grid-cols-1"
                }`}
              >
                {(focusedBranch === "both" || focusedBranch === "a") && (
                  <div className="border border-[#22D3EE]/40 bg-[#101827] p-7 space-y-5">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                      <span className="text-[#22D3EE]">
                        Perspective A · {pA.reliabilityTag}
                      </span>
                      <span className="border border-[#22D3EE]/40 bg-[#22D3EE]/15 px-2 py-0.5 text-[#22D3EE]">
                        {pA.sourceRef}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-2xl font-medium text-[#F1F5F9]">
                        {pA.witnessName}
                      </h3>
                      <p className="font-mono text-xs text-[#94A3B8]">
                        {pA.witnessRole}
                      </p>
                    </div>
                    <blockquote className="border-l-2 border-[#22D3EE] pl-4 text-lg leading-relaxed text-[#F1F5F9]">
                      &ldquo;{pA.excerpt}&rdquo;
                    </blockquote>
                    <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-4 font-mono text-xs leading-relaxed text-[#94A3B8]">
                      {pA.fullTranscript}
                    </div>
                  </div>
                )}

                {(focusedBranch === "both" || focusedBranch === "b") && (
                  <div className="border border-[#22D3EE]/35 bg-[#101827] p-7 space-y-5">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase">
                      <span className="text-[#22D3EE]">
                        Perspective B · {pB.reliabilityTag}
                      </span>
                      <span className="border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-2 py-0.5 text-[#F1F5F9]">
                        {pB.sourceRef}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-2xl font-medium text-[#F1F5F9]">
                        {pB.witnessName}
                      </h3>
                      <p className="font-mono text-xs text-[#94A3B8]">
                        {pB.witnessRole}
                      </p>
                    </div>
                    <blockquote className="border-l-2 border-[#22D3EE] pl-4 text-lg leading-relaxed text-[#F1F5F9]">
                      &ldquo;{pB.excerpt}&rdquo;
                    </blockquote>
                    <div className="border border-[#F1F5F9]/8 bg-[#070B14] p-4 font-mono text-xs leading-relaxed text-[#94A3B8]">
                      {pB.fullTranscript}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === "graph" && (
            <motion.div
              key="graph"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
                <div>
                  <h2 className="text-2xl font-medium text-[#F1F5F9]">
                    Contradiction Map
                  </h2>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Click any node to trace a claim back to the original
                    witness note or photograph.
                  </p>
                </div>
              <ContradictionGraph exhibition={exhibition} />
            </motion.div>
          )}

          {activeTab === "timeline" && (
            <motion.div
              key="timeline"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-2xl font-medium text-[#F1F5F9]">
                  Fragmented Chronological Timeline
                </h2>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Agreed anchor moments diverge into competing branches wherever
                  witness recollections fracture.
                </p>
              </div>

              <div className="relative space-y-6 border-l border-[#F1F5F9]/15 pl-6 sm:pl-8">
                {exhibition.timeline.map((node) => (
                  <div
                    key={node.id}
                    className="relative border border-[#F1F5F9]/10 bg-[#101827] p-6"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[31px] sm:-left-[39px] top-7 h-3 w-3 border ${
                        node.status === "disputed"
                          ? "border-[#22D3EE] bg-[#22D3EE]"
                          : node.status === "agreed"
                          ? "border-emerald-300 bg-emerald-500/40"
                          : "border-amber-200 bg-amber-400/30"
                      }`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs tracking-[0.16em] text-[#22D3EE]">
                        {node.timestamp}
                      </span>
                      <span
                        className={`border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                          STATUS_STYLE[node.status]
                        }`}
                      >
                        {node.status}
                      </span>
                    </div>

                    <h3 className="mt-3 text-xl font-medium text-[#F1F5F9]">
                      {node.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#94A3B8]">
                      {node.consensusNote}
                    </p>

                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                      {node.branches.map((branch, idx) => (
                        <div
                          key={`${node.id}-${idx}`}
                          className="border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-[#F1F5F9]">{branch.label}</span>
                            <span className="text-[#94A3B8]">
                              {branch.sourceRef}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-[#94A3B8]">
                            {branch.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === "evidence" && (
            <motion.div
              key="evidence"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="grid grid-cols-1 gap-8 lg:grid-cols-12"
            >
              {/* Evidence Inspector */}
              <div className="space-y-6 lg:col-span-7">
                <div>
                  <h2 className="text-2xl font-medium text-[#F1F5F9]">
                    Evidence Inspector
                  </h2>
                  <p className="mt-1 text-sm text-[#94A3B8]">
                    Inspect archival photographs, telemetry logs, and annotated
                    documents linked to claims.
                  </p>
                </div>

                <div className="space-y-4">
                  {exhibition.evidence.map((item) => (
                    <div
                      key={item.id}
                      className="border border-[#F1F5F9]/10 bg-[#101827] p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-mono text-[11px] uppercase text-[#22D3EE]">
                          <FileText className="h-3.5 w-3.5" />
                          <span>{item.type}</span>
                          <span className="text-[#94A3B8]">·</span>
                          <span>{item.sourceRef}</span>
                        </div>
                        <span
                          className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                            STATUS_STYLE[item.linkedClaimStatus]
                          }`}
                        >
                          {item.linkedClaimStatus}
                        </span>
                      </div>

                      <h3 className="text-lg font-medium text-[#F1F5F9]">
                        {item.title}
                      </h3>

                      <p className="text-sm leading-relaxed text-[#94A3B8]">
                        {item.observation}
                      </p>

                      <div className="flex items-center justify-between border border-[#F1F5F9]/8 bg-[#070B14] p-3 font-mono text-xs text-[#F1F5F9]/80">
                        <span className="truncate pr-4">{item.previewText}</span>
                        {item.image && (
                          <button
                            type="button"
                            onClick={() => setZoomedEvidence(item)}
                            className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 border border-[#22D3EE]/40 bg-[#162033] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-[#22D3EE] hover:text-[#F1F5F9]"
                          >
                            <Eye className="h-3 w-3" />
                            Zoom Plate
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Memory Echoes Waveform Player */}
                <div className="border border-[#F1F5F9]/10 bg-[#101827] p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#22D3EE]">
                        Memory Echoes · Timestamped Audio Excerpts
                      </div>
                      <h3 className="mt-1 text-lg font-medium text-[#F1F5F9]">
                        {exhibition.echoes[0].speaker} —{" "}
                        {exhibition.echoes[0].role}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setPlayingEchoId((prev) =>
                          prev === exhibition.echoes[0].id
                            ? null
                            : exhibition.echoes[0].id
                        )
                      }
                      className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-4 py-2 font-mono text-xs font-medium uppercase text-[#070B14]"
                    >
                      {playingEchoId === exhibition.echoes[0].id ? (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" /> Preview
                        </>
                      )}
                    </button>
                  </div>

                  {/* Interactive Waveform Bars */}
                  <div className="flex h-16 items-end gap-1 border border-[#F1F5F9]/8 bg-[#070B14] px-3 py-2">
                    {exhibition.echoes[0].waveform.map((height, idx) => {
                      const sec = Math.round(
                        (idx / exhibition.echoes[0].waveform.length) *
                          exhibition.echoes[0].durationSec
                      );
                      const isActive = sec <= activeEchoTime;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveEchoTime(sec)}
                          aria-label={`Jump to ${sec} seconds`}
                          className="cursor-pointer flex-1 transition-all hover:opacity-100"
                          style={{
                            height: `${height}%`,
                            backgroundColor: isActive ? "#22D3EE" : "#1E293B",
                          }}
                        />
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    {exhibition.echoes[0].markers.map((marker) => (
                      <button
                        key={marker.timeSec}
                        type="button"
                        onClick={() => setActiveEchoTime(marker.timeSec)}
                        className={`cursor-pointer flex w-full items-start justify-between gap-4 border p-3 text-left transition-colors ${
                          Math.abs(activeEchoTime - marker.timeSec) <= 4
                            ? "border-[#22D3EE]/55 bg-[#162033]"
                            : "border-[#F1F5F9]/8 bg-[#070B14] hover:border-[#F1F5F9]/20"
                        }`}
                      >
                        <div>
                          <div className="font-mono text-[11px] text-[#22D3EE]">
                            00:{String(marker.timeSec).padStart(2, "0")} ·{" "}
                            {marker.label}
                          </div>
                          <div className="mt-1 text-xs text-[#F1F5F9]/85">
                            &ldquo;{marker.quote}&rdquo;
                          </div>
                        </div>
                        <span
                          className={`shrink-0 border px-2 py-0.5 font-mono text-[9px] uppercase ${
                            STATUS_STYLE[marker.status]
                          }`}
                        >
                          {marker.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visitor Verdict (Non-Authoritative) */}
              <div className="space-y-6 lg:col-span-5">
                <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#F1F5F9]/10 pb-3">
                    <span className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#22D3EE]">
                      Visitor Verdict · Interpretive Archive
                    </span>
                    <Vote className="h-4 w-4 text-[#22D3EE]" />
                  </div>

                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      Responses reflect how visitors read the contradictions
                      after inspecting the evidence.{" "}
                      <strong className="font-medium text-[#F1F5F9]">
                        Voting never settles what factually happened.
                      </strong>
                    </p>

                  <div className="space-y-3">
                    {exhibition.visitorInterpretations.map((interp) => {
                      const active = selectedVerdict === interp.id;
                      return (
                        <button
                          key={interp.id}
                          type="button"
                          onClick={() => setSelectedVerdict(interp.id)}
                          className={`cursor-pointer w-full border p-4 text-left transition-colors ${
                            active
                              ? "border-[#22D3EE]/60 bg-[#162033]"
                              : "border-[#F1F5F9]/10 bg-[#070B14] hover:border-[#F1F5F9]/25"
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-xs">
                            <span className="text-[#F1F5F9] font-medium">
                              {interp.label}
                            </span>
                            <span className="text-[#22D3EE]">
                              {interp.sharePercent}%
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-[#94A3B8]">
                            {interp.summary}
                          </p>
                          <div className="mt-3 h-1 w-full bg-[#162033]">
                            <div
                              className="h-full bg-[#22D3EE]"
                              style={{ width: `${interp.sharePercent}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-3 border-t border-[#F1F5F9]/10 pt-4">
                    <label
                      htmlFor="visitor-note"
                      className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
                    >
                      Leave a Personal Reading (Local Preview)
                    </label>
                    <textarea
                      id="visitor-note"
                      rows={3}
                      value={customNote}
                      onChange={(e) => {
                        setCustomNote(e.target.value);
                        setSubmittedDemoVerdict(false);
                      }}
                      placeholder="Which discrepancy stood out most in this exhibition?"
                      className="w-full border border-[#F1F5F9]/12 bg-[#070B14] p-3 text-xs text-[#F1F5F9] placeholder:text-[#94A3B8]/60 focus:border-[#22D3EE] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSubmittedDemoVerdict(true)}
                      className="cursor-pointer w-full border border-[#22D3EE]/45 bg-[#22D3EE] py-2.5 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium transition-colors hover:bg-[#38E1FA]"
                    >
                      Save Note (Preview)
                    </button>
                    {submittedDemoVerdict && (
                      <p className="font-mono text-[11px] text-[#22D3EE]">
                        Saved locally for this session. Live visitor storage
                        will connect once the backend is enabled.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Photographic Evidence Zoom Modal */}
      <AnimatePresence>
        {zoomedEvidence && zoomedEvidence.image && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B14]/90 p-5 backdrop-blur-sm"
            onClick={() => setZoomedEvidence(null)}
          >
            <div
              className="relative max-w-4xl w-full border border-[#F1F5F9]/15 bg-[#101827] p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="font-mono text-xs uppercase text-[#22D3EE]">
                  {zoomedEvidence.sourceRef} · {zoomedEvidence.title}
                </div>
                <button
                  type="button"
                  onClick={() => setZoomedEvidence(null)}
                  aria-label="Close evidence plate"
                  className="cursor-pointer border border-[#F1F5F9]/15 p-1.5 text-[#F1F5F9] hover:border-[#22D3EE]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#070B14]">
                <Image
                  src={zoomedEvidence.image}
                  alt={zoomedEvidence.title}
                  fill
                  className="object-cover"
                />
              </div>
              <p className="mt-4 text-xs leading-relaxed text-[#94A3B8]">
                {zoomedEvidence.observation}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
