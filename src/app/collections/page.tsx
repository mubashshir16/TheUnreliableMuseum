"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Box, Search, SlidersHorizontal } from "lucide-react";
import { EXHIBITIONS } from "@/data/exhibitions";
import { ApiExhibitionSummary, museumApi } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/supabase/client";

interface CollectionCardItem {
  slug: string;
  badge: string;
  title: string;
  subtitle: string;
  eventDate: string;
  location: string;
  category: string;
  image: string | null;
  divergenceScore: number;
  witnessCount: number;
  isDemo: boolean;
}

export default function CollectionsPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"divergence" | "witnesses">("divergence");
  const [liveExhibitions, setLiveExhibitions] = useState<ApiExhibitionSummary[]>([]);
  const [loadingLive, setLoadingLive] = useState(() => isSupabaseConfigured());

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }
    let active = true;
    museumApi
      .listPublishedExhibitions()
      .then((rows) => {
        if (active) setLiveExhibitions(rows);
      })
      .catch(() => {
        // Backend unreachable; keep sample case files
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allItems: CollectionCardItem[] = useMemo(() => {
    const liveCards: CollectionCardItem[] = liveExhibitions.map((ex) => ({
      slug: ex.slug,
      badge: `LIVE · ${ex.category}`,
      title: ex.title,
      subtitle: ex.subtitle || ex.description.slice(0, 120),
      eventDate: ex.event_date || "Date recorded",
      location: ex.location || "Shared event",
      category: ex.category,
      image: ex.cover_image_url,
      divergenceScore: ex.divergence_score,
      witnessCount: ex.witness_count,
      isDemo: ex.is_demo,
    }));

    const demoCards: CollectionCardItem[] = EXHIBITIONS.map((ex) => ({
      slug: ex.slug,
      badge: `${ex.archiveCode} · SAMPLE`,
      title: ex.title,
      subtitle: ex.subtitle,
      eventDate: ex.eventDate,
      location: ex.location,
      category: ex.category,
      image: ex.image,
      divergenceScore: ex.divergenceScore,
      witnessCount: ex.witnessCount,
      isDemo: true,
    }));

    const seenSlugs = new Set(liveCards.map((c) => c.slug));
    return [...liveCards, ...demoCards.filter((d) => !seenSlugs.has(d.slug))];
  }, [liveExhibitions]);

  const categories = useMemo(() => {
    const set = new Set(["All", ...allItems.map((i) => i.category)]);
    return Array.from(set);
  }, [allItems]);

  const filtered = useMemo(() => {
    return allItems
      .filter((item) => {
        const matchesCategory = category === "All" || item.category === category;
        const q = query.trim().toLowerCase();
        const matchesQuery =
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q);
        return matchesCategory && matchesQuery;
      })
      .sort((a, b) =>
        sortBy === "divergence"
          ? b.divergenceScore - a.divergenceScore
          : b.witnessCount - a.witnessCount
      );
  }, [allItems, category, query, sortBy]);

  return (
    <div className="min-h-screen bg-[#070B14] text-[#F1F5F9] pt-24 pb-20">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 space-y-10">
        {/* Header */}
        <div className="border-b border-[#F1F5F9]/10 pb-8">
          <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#22D3EE]">
            Investigation Directory · Live &amp; Reference Cases
          </div>
          <div className="mt-3 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <h1 className="font-display text-4xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
                Published Investigations
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                Explore published AI event reconstructions, inspect extracted
                claims and timelines, or step inside their interactive 3D
                exhibition rooms.
              </p>
            </div>
            <div className="font-mono text-xs uppercase tracking-[0.12em] text-[#94A3B8]">
              {loadingLive
                ? "Syncing Live Investigations..."
                : `${filtered.length} of ${allItems.length} Investigations`}
            </div>
          </div>

          {/* Search & Filters */}
          <div className="mt-8 flex flex-col justify-between gap-4 border border-[#F1F5F9]/12 bg-[#101827] p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, location, or index..."
                aria-label="Search investigations"
                className="w-full border border-[#F1F5F9]/14 bg-[#070B14] py-2.5 pl-10 pr-4 font-mono text-xs text-[#F1F5F9] placeholder:text-[#94A3B8] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`cursor-pointer border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
                      category === cat
                        ? "border-[#22D3EE] bg-[#22D3EE] text-[#070B14] font-medium"
                        : "border-[#F1F5F9]/14 bg-[#070B14] text-[#94A3B8] hover:border-[#22D3EE]/50 hover:text-[#F1F5F9]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 border-l border-[#F1F5F9]/12 pl-3 font-mono text-[11px] text-[#94A3B8]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#22D3EE]" />
                <select
                  aria-label="Sort investigations"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "divergence" | "witnesses")
                  }
                  className="cursor-pointer border border-[#F1F5F9]/14 bg-[#070B14] px-2.5 py-1.5 text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                >
                  <option value="divergence">Sort: Most Disputed</option>
                  <option value="witnesses">Sort: Most Witnesses</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="border border-[#F1F5F9]/12 bg-[#101827] p-14 text-center space-y-4">
            <div className="font-mono text-xs uppercase tracking-[0.14em] text-[#22D3EE]">
              No Matching Investigations
            </div>
            <p className="text-sm text-[#94A3B8]">
              Adjust your search keyword or clear the category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("All");
              }}
              className="cursor-pointer bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase text-[#070B14]"
            >
              Show All
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((exhibit) => (
              <div
                key={exhibit.slug}
                className="group flex flex-col justify-between border border-[#F1F5F9]/12 bg-[#101827] transition-colors hover:border-[#22D3EE]/55"
              >
                <div>
                  <Link
                    href={`/exhibitions/${exhibit.slug}`}
                    className="relative block aspect-[16/10] overflow-hidden bg-[#070B14]"
                  >
                    {exhibit.image ? (
                      <Image
                        src={exhibit.image}
                        alt={exhibit.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase text-[#94A3B8]">
                        {exhibit.category}
                      </div>
                    )}
                    <div className="absolute left-3 top-3 border border-[#F1F5F9]/15 bg-[#070B14]/88 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#22D3EE]">
                      {exhibit.badge}
                    </div>
                  </Link>

                  <div className="p-6 space-y-2.5">
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                      <span>{exhibit.eventDate} · {exhibit.location}</span>
                      <span className="text-[#FB7185]">
                        {exhibit.divergenceScore}% Conflict
                      </span>
                    </div>
                    <Link href={`/exhibitions/${exhibit.slug}`} className="block">
                      <h2 className="font-display text-2xl font-medium text-[#F1F5F9] group-hover:text-[#22D3EE]">
                        {exhibit.title}
                      </h2>
                    </Link>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      {exhibit.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#F1F5F9]/10 px-6 py-3.5 font-mono text-[11px]">
                  <Link
                    href={`/exhibitions/${exhibit.slug}`}
                    className="inline-flex items-center gap-1.5 text-[#F1F5F9] hover:text-[#22D3EE]"
                  >
                    Inspect Case ({exhibit.witnessCount} witnesses)
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#22D3EE]" />
                  </Link>
                  <Link
                    href={`/museum/${exhibit.slug}`}
                    className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#22D3EE]"
                  >
                    <Box className="h-3.5 w-3.5" /> 3D
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
