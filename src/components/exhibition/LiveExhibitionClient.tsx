"use client";

import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Box,
  Clock,
  Eye,
  FileAudio,
  FileText,
  GitBranch,
  History,
  Image as ImageIcon,
  Lock,
  Sparkles,
  SplitSquareHorizontal,
} from "lucide-react";
import {
  ApiAIResultsResponse,
  ApiClientError,
  ApiEvidence,
  ApiExhibitionDetailResponse,
  ApiInterpretationsSummary,
  museumApi,
} from "@/lib/api";
import { LiveContradictionGraph } from "@/components/exhibition/LiveContradictionGraph";
import { ParallelRealityViewer } from "@/components/exhibition/ParallelRealityViewer";
import { FragmentedTimelineViewer } from "@/components/exhibition/FragmentedTimelineViewer";
import { MemoryEchoesPlayer } from "@/components/exhibition/MemoryEchoesPlayer";
import { EvidenceInspectorModal } from "@/components/exhibition/EvidenceInspectorModal";
import { VisitorInterpretationStudio } from "@/components/exhibition/VisitorInterpretationStudio";
import { MemoryEvolutionViewer } from "@/components/exhibition/MemoryEvolutionViewer";
import { MuseumAIGuide } from "@/components/exhibition/MuseumAIGuide";
import type { GallerySpot } from "@/components/exhibition/ExhibitionGallery3D";

const ExhibitionGallery3D = dynamic(
  () =>
    import("@/components/exhibition/ExhibitionGallery3D").then(
      (mod) => mod.ExhibitionGallery3D
    ),
  { ssr: false }
);

type LiveTab =
  | "accounts"
  | "parallel"
  | "graph"
  | "timeline"
  | "evolution"
  | "gallery3d";

export function LiveExhibitionClient({ slug }: { slug: string }) {
  const [detail, setDetail] = useState<ApiExhibitionDetailResponse | null>(null);
  const [aiResults, setAiResults] = useState<ApiAIResultsResponse | null>(null);
  const [interpretations, setInterpretations] =
    useState<ApiInterpretationsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<LiveTab>("accounts");
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [inspectedEvidence, setInspectedEvidence] =
    useState<ApiEvidence | null>(null);

  useEffect(() => {
    let active = true;
    museumApi
      .getExhibitionDetail(slug)
      .then(async (d) => {
        if (!active) return;
        setDetail(d);
        const [interp, aiRes] = await Promise.all([
          museumApi.listInterpretations(d.exhibition.id),
          museumApi.getAIResults(d.exhibition.id).catch(() => null),
        ]);
        if (!active) return;
        setInterpretations(interp);
        if (aiRes) {
          setAiResults(aiRes);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "This exhibition could not be loaded or is currently a private draft."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const ensureSignedUrl = async (ev: ApiEvidence) => {
    if (signedUrls[ev.id]) return;
    try {
      const signed = await museumApi.getEvidenceSignedUrl(ev.id);
      setSignedUrls((prev) => ({ ...prev, [ev.id]: signed.signed_url }));
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not authorize file."
      );
    }
  };

  const handleInspectEvidence = async (ev: ApiEvidence) => {
    setInspectedEvidence(ev);
    await ensureSignedUrl(ev);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 px-8 flex justify-center font-mono text-xs text-[#94A3B8]">
        Loading exhibition...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 px-5 flex justify-center">
        <div className="max-w-lg w-full border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-5 h-fit">
          <div className="inline-flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]">
            <Lock className="h-4 w-4" />
            Private or Unavailable
          </div>
          <h1 className="text-2xl font-medium text-[#F1F5F9]">
            Exhibition Unavailable
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {error || "This exhibition does not exist or is still a draft."}
          </p>
          <Link
            href="/collections"
            className="inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs uppercase text-[#070B14] font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Collections
          </Link>
        </div>
      </div>
    );
  }

  const { exhibition, testimonies, evidence } = detail;
  const obsByEv = new Map(
    (aiResults?.evidence_observations || []).map((o) => [o.evidence_id, o])
  );
  const audioEvidence = evidence.filter((e) => e.evidence_type === "audio");

  const gallerySpots =
    ((aiResults?.gallery_3d_manifest?.content as { spots?: GallerySpot[] })
      ?.spots as GallerySpot[] | undefined) || [];

  const curatorPack = aiResults?.curator_pack?.content as
    | {
        event_summary?: string;
        contradiction_report?: string;
        unanswered_questions?: string[];
      }
    | undefined;

  const handleJumpToSource = (sourceId: string) => {
    const matchedEv = evidence.find((e) => e.id === sourceId);
    if (matchedEv) {
      handleInspectEvidence(matchedEv);
      return;
    }
    setActiveTab("accounts");
    setTimeout(() => {
      document
        .getElementById(`source-${sourceId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const availableTabs: {
    id: LiveTab;
    label: string;
    icon: typeof FileText;
    show: boolean;
  }[] = [
    { id: "accounts", label: "Accounts & Evidence", icon: FileText, show: true },
    {
      id: "parallel",
      label: "Parallel Realities",
      icon: SplitSquareHorizontal,
      show:
        (aiResults?.parallel_realities.length || 0) > 0 || testimonies.length >= 2,
    },
    {
      id: "graph",
      label: "Contradiction Map",
      icon: GitBranch,
      show: (aiResults?.claims.length || 0) > 0,
    },
    {
      id: "timeline",
      label: "Fragmented Timeline",
      icon: Clock,
      show: (aiResults?.timeline_events.length || 0) > 0,
    },
    {
      id: "evolution",
      label: "Memory Evolution",
      icon: History,
      show: (aiResults?.memory_evolution.length || 0) > 0,
    },
    {
      id: "gallery3d",
      label: "3D Museum",
      icon: Box,
      show: true,
    },
  ];

  return (
    <div className="min-h-screen bg-[#070B14] pt-20 pb-24">
      <section className="relative overflow-hidden border-b border-[#F1F5F9]/10">
        {exhibition.cover_image_url && (
          <div className="absolute inset-0">
            <Image
              src={exhibition.cover_image_url}
              alt={exhibition.title}
              fill
              className="object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/80 to-[#070B14]/70" />
          </div>
        )}

        <div className="relative mx-auto max-w-[1400px] px-5 py-16 sm:px-8 lg:px-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 font-mono text-xs uppercase text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#22D3EE]" />
              Collections
            </Link>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/museum/${exhibition.slug}`}
                className="inline-flex items-center gap-1.5 border border-[#22D3EE]/45 bg-[#22D3EE] px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#070B14] transition-colors hover:bg-[#38E1FA]"
              >
                <Box className="h-3.5 w-3.5" />
                Enter 3D Room
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <span className="border border-[#22D3EE]/40 bg-[#162033]/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                {exhibition.status === "published"
                  ? "Live Exhibition"
                  : "Private Draft"}{" "}
                · {exhibition.category}
              </span>
            </div>
          </div>

          <div className="space-y-3 max-w-3xl">
            <div className="font-mono text-xs uppercase text-[#94A3B8]">
              {[exhibition.event_date, exhibition.location]
                .filter(Boolean)
                .join(" · ")}
            </div>
            <h1 className="font-display text-5xl font-bold uppercase leading-[0.9] tracking-[-0.02em] text-[#F1F5F9] sm:text-7xl">
              {exhibition.title}
            </h1>
            <p className="font-display text-xl leading-snug text-[#F1F5F9]/85 sm:text-2xl">
              {exhibition.description}
            </p>
          </div>

          {exhibition.curatorial_note && (
            <p className="border-l-2 border-[#22D3EE] pl-4 font-mono text-xs text-[#94A3B8]">
              NOTE: {exhibition.curatorial_note}
            </p>
          )}
        </div>
      </section>

      {/* Lens Navigation Bar */}
      <div className="border-b border-[#F1F5F9]/10 bg-[#101827]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-5 py-3 sm:px-8 lg:px-12">
          {availableTabs
            .filter((t) => t.show)
            .map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2 font-mono text-xs uppercase tracking-[0.1em] transition-colors ${
                    activeTab === tab.id
                      ? "border border-[#22D3EE]/45 bg-[#162033] text-[#F1F5F9]"
                      : "text-[#94A3B8] hover:text-[#F1F5F9]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[#22D3EE]" />
                  {tab.label}
                </button>
              );
            })}
        </div>
      </div>

      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 lg:px-12 space-y-12">
        {activeTab === "accounts" && (
          <div className="space-y-12">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              {/* Left Column: Curatorial Overview + Witness Accounts + Evidence */}
              <div className="space-y-10 lg:col-span-7">
                {curatorPack?.event_summary && (
                  <div className="border border-[#22D3EE]/40 bg-[#101827] p-6 space-y-2">
                    <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                      <Sparkles className="h-3 w-3" />
                      Curator-Approved AI Overview
                    </div>
                    <p className="text-sm leading-relaxed text-[#F1F5F9]/90">
                      {curatorPack.event_summary}
                    </p>
                    {curatorPack.unanswered_questions &&
                      curatorPack.unanswered_questions.length > 0 && (
                        <div className="pt-2 font-mono text-xs text-[#94A3B8]">
                          Open questions:{" "}
                          {curatorPack.unanswered_questions.join(" · ")}
                        </div>
                      )}
                  </div>
                )}

                <div className="space-y-4">
                  <h2 className="text-2xl font-medium text-[#F1F5F9]">
                    Witness Accounts ({testimonies.length})
                  </h2>
                  {testimonies.length === 0 ? (
                    <div className="border border-[#F1F5F9]/10 bg-[#101827] p-6 text-sm text-[#94A3B8]">
                      No approved witness accounts yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {testimonies.map((t) => (
                        <article
                          key={t.id}
                          id={`source-${t.id}`}
                          className="border border-[#F1F5F9]/10 bg-[#101827] p-6 space-y-3"
                        >
                          <div className="flex items-center justify-between font-mono text-[11px] text-[#22D3EE]">
                            <span>{t.witness_role || "Witness"}</span>
                            <span className="text-[#94A3B8]">
                              v{t.current_version}
                            </span>
                          </div>
                          <h3 className="text-xl font-medium text-[#F1F5F9]">
                            {t.witness_name}
                          </h3>
                          {t.summary && (
                            <p className="text-sm text-[#22D3EE]/90">
                              {t.summary}
                            </p>
                          )}
                          <p className="text-sm leading-relaxed text-[#94A3B8] whitespace-pre-wrap">
                            {t.content}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                {/* Audio Memory Echoes Lab */}
                {audioEvidence.length > 0 && (
                  <MemoryEchoesPlayer
                    audioEvidence={audioEvidence}
                    transcripts={aiResults?.audio_transcripts || []}
                    claims={aiResults?.claims || []}
                    claimSources={aiResults?.claim_sources || []}
                    audioUrls={signedUrls}
                    onLoadAudioUrl={ensureSignedUrl}
                    onInspectClaimSource={() => setActiveTab("graph")}
                  />
                )}

                {/* Visual / Document Evidence Shelf */}
                <div className="space-y-4">
                  <h2 className="text-2xl font-medium text-[#F1F5F9]">
                    Material Evidence Artifacts ({evidence.length})
                  </h2>
                  {evidence.length === 0 ? (
                    <div className="border border-[#F1F5F9]/10 bg-[#101827] p-6 text-sm text-[#94A3B8]">
                      No approved files attached yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {evidence.map((ev) => {
                        const obs = obsByEv.get(ev.id);
                        return (
                          <div
                            key={ev.id}
                            id={`source-${ev.id}`}
                            className="border border-[#F1F5F9]/10 bg-[#101827] p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0 pr-4">
                                {ev.evidence_type === "photograph" ? (
                                  <ImageIcon className="h-4 w-4 text-[#22D3EE]" />
                                ) : ev.evidence_type === "audio" ? (
                                  <FileAudio className="h-4 w-4 text-[#22D3EE]" />
                                ) : (
                                  <FileText className="h-4 w-4 text-[#22D3EE]" />
                                )}
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-medium text-[#F1F5F9]">
                                    {ev.title}
                                  </div>
                                  <div className="font-mono text-[11px] text-[#94A3B8]">
                                    {ev.evidence_type} · {ev.original_filename}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleInspectEvidence(ev)}
                                className="cursor-pointer inline-flex items-center gap-1.5 border border-[#22D3EE]/40 bg-[#162033] px-3 py-1.5 font-mono text-[11px] uppercase text-[#22D3EE] hover:border-[#22D3EE]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Open Inspector
                              </button>
                            </div>

                            {obs && obs.visible_observations.length > 0 && (
                              <div className="border-t border-[#F1F5F9]/8 pt-3 text-xs text-[#F1F5F9]/85">
                                <span className="font-mono uppercase text-[10px] text-[#22D3EE]">
                                  Observable Details:{" "}
                                </span>
                                {obs.visible_observations.slice(0, 3).join("; ")}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Contextual Museum AI Guide */}
              <div className="space-y-8 lg:col-span-5">
                <MuseumAIGuide
                  exhibitionId={exhibition.id}
                  exhibitionTitle={exhibition.title}
                  testimonies={testimonies}
                  claims={aiResults?.claims || []}
                  hasAudio={audioEvidence.length > 0}
                  onJumpToCitation={handleJumpToSource}
                />
              </div>
            </div>

            {/* Full-Width Visitor Interpretation Studio */}
            <VisitorInterpretationStudio
              exhibitionId={exhibition.id}
              claims={aiResults?.claims || []}
              evidence={evidence}
              testimonies={testimonies}
              interpretations={interpretations}
              onInterpretationsUpdated={setInterpretations}
            />
          </div>
        )}

        {activeTab === "parallel" && (
          <ParallelRealityViewer
            parallelRealities={aiResults?.parallel_realities || []}
            testimonies={testimonies}
            evidence={evidence}
            contradictions={aiResults?.contradictions || []}
            onInspectEvidence={handleInspectEvidence}
          />
        )}

        {activeTab === "graph" && aiResults && (
          <LiveContradictionGraph
            claims={aiResults.claims}
            claimSources={aiResults.claim_sources}
            contradictions={aiResults.contradictions}
            testimonies={testimonies}
            evidence={evidence}
            onInspectEvidence={handleInspectEvidence}
          />
        )}

        {activeTab === "timeline" && aiResults && (
          <FragmentedTimelineViewer
            timelineEvents={aiResults.timeline_events}
            testimonies={testimonies}
            evidence={evidence}
            onSelectSource={handleJumpToSource}
          />
        )}

        {activeTab === "evolution" && aiResults && (
          <MemoryEvolutionViewer
            reports={aiResults.memory_evolution}
            testimonies={testimonies}
          />
        )}

        {activeTab === "gallery3d" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border border-[#F1F5F9]/12 bg-[#101827] p-6">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                  Full-Screen Architectural Navigation
                </div>
                <h3 className="mt-1 text-xl font-medium text-[#F1F5F9]">
                  Step Into the Walkable 3D Chamber
                </h3>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Navigate via WASD, click-to-move floor targets, minimap waypoints, or switch to accessible 2D mode.
                </p>
              </div>
              <Link
                href={`/museum/${exhibition.slug}`}
                className="inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-3 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] hover:bg-[#38E1FA]"
              >
                <Box className="h-4 w-4" />
                Launch Fullscreen 3D Museum
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            {gallerySpots.length > 0 && (
              <ExhibitionGallery3D
                roomTitle={exhibition.title}
                spots={gallerySpots}
              />
            )}
          </div>
        )}
      </div>

      {/* Advanced Evidence Inspector Modal */}
      {inspectedEvidence && (
        <EvidenceInspectorModal
          evidenceItem={inspectedEvidence}
          allEvidence={evidence}
          signedUrls={signedUrls}
          observationsByEv={obsByEv}
          claimSources={aiResults?.claim_sources || []}
          claims={aiResults?.claims || []}
          testimonies={testimonies}
          onClose={() => setInspectedEvidence(null)}
          onRequestSignedUrl={ensureSignedUrl}
        />
      )}
    </div>
  );
}
