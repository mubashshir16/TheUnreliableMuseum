"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Box, Compass, GitBranch, Layers } from "lucide-react";
import { EXHIBITIONS } from "@/data/exhibitions";
import { ApiExhibitionSummary, museumApi } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/supabase/client";

interface ExploreCardItem {
  slug: string;
  badge: string;
  title: string;
  description: string;
  image: string | null;
  divergenceScore: number;
  conflictSummary: string;
  isDemo: boolean;
}

export default function ExplorePage() {
  const [liveExhibitions, setLiveExhibitions] = useState<ApiExhibitionSummary[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    museumApi
      .listPublishedExhibitions()
      .then((rows) => {
        if (active) setLiveExhibitions(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const cards: ExploreCardItem[] = useMemo(() => {
    const liveCards: ExploreCardItem[] = liveExhibitions.map((ex) => ({
      slug: ex.slug,
      badge: `LIVE · ${ex.category}`,
      title: ex.title,
      description: ex.description,
      image: ex.cover_image_url,
      divergenceScore: ex.divergence_score,
      conflictSummary: `${ex.witness_count} approved accounts · ${ex.evidence_count} evidence files`,
      isDemo: ex.is_demo,
    }));

    const sampleCards: ExploreCardItem[] = EXHIBITIONS.map((item) => ({
      slug: item.slug,
      badge: `${item.archiveCode} · SAMPLE`,
      title: item.title,
      description: item.description,
      image: item.image,
      divergenceScore: item.divergenceScore,
      conflictSummary: `${item.perspectives[0].witnessName} vs. ${item.perspectives[1].witnessName}`,
      isDemo: true,
    }));

    const seen = new Set(liveCards.map((c) => c.slug));
    return [...liveCards, ...sampleCards.filter((s) => !seen.has(s.slug))];
  }, [liveExhibitions]);

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F5F9] pt-24 pb-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 space-y-12">
        <div className="border-b border-[#F1F5F9]/10 pb-8 space-y-3">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] uppercase text-[#22D3EE]">
            <Compass className="h-3.5 w-3.5" />
            Explore Case Files ({cards.length})
          </div>
          <h1 className="font-display max-w-3xl text-4xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
            Inspect Contradictions Across Witness Accounts
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            Open any live or sample investigation room to compare conflicting
            testimonies, inspect uploaded evidence, trace branching timelines,
            and walk the 3D exhibition chamber.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {cards.map((item) => (
            <div
              key={item.slug}
              className="flex flex-col justify-between border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#22D3EE]">{item.badge}</span>
                  <span className="text-[#FB7185]">
                    {item.divergenceScore}% Contradiction
                  </span>
                </div>

                <div className="relative aspect-[16/10] overflow-hidden bg-[#070B14] flex items-center justify-center">
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover"
                    />
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                      Live Investigation Dossier
                    </span>
                  )}
                </div>

                <h2 className="font-display text-2xl font-medium text-[#F1F5F9]">
                  {item.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  {item.description}
                </p>

                <div className="border-l-2 border-[#FB7185] bg-[#070B14] p-3.5 font-mono text-xs text-[#F1F5F9]">
                  <span className="text-[#FB7185]">
                    {item.isDemo ? "KEY CONFLICT: " : "CASE EVIDENCE: "}
                  </span>
                  {item.conflictSummary}
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  href={`/exhibitions/${item.slug}`}
                  className="flex-1 inline-flex items-center justify-between bg-[#22D3EE] px-4 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14] hover:bg-[#38E1FA]"
                >
                  <span>Inspect Case</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link
                  href={`/museum/${item.slug}`}
                  className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/20 bg-[#070B14] px-3.5 py-2.5 font-mono text-xs uppercase text-[#F1F5F9] hover:border-[#22D3EE]"
                >
                  <Box className="h-3.5 w-3.5 text-[#22D3EE]" /> 3D
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Virtual Museum Banner */}
        <div className="grid grid-cols-1 items-center gap-8 border border-[#F1F5F9]/12 bg-[#101827] p-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] uppercase text-[#22D3EE]">
              <Layers className="h-3.5 w-3.5" />
              Final Reconstruction Output · 3D Virtual Museum
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#F1F5F9] sm:text-3xl">
              Walk Inside the Architectural 3D Gallery
            </h3>
            <p className="text-sm leading-relaxed text-[#94A3B8]">
              Explore analyzed evidence photographs, witness monoliths, audio
              recordings, and contradiction nodes inside a navigable spatial
              environment—complete with minimap waypoints and 2D mode.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Link
              href="/museum"
              className="inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-3 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] hover:bg-[#38E1FA]"
            >
              <ArrowUpRight className="h-4 w-4" />
              Enter 3D Museum
            </Link>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 border border-[#F1F5F9]/20 bg-[#070B14] px-5 py-3 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9] hover:border-[#22D3EE]"
            >
              <GitBranch className="h-4 w-4 text-[#22D3EE]" />
              New Investigation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
