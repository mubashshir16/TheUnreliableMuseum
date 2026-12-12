"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { EXHIBITIONS, type Exhibition } from "@/data/exhibitions";
import { museumApi } from "@/lib/api";
import {
  buildMuseumRoomFromLive,
  type MuseumExhibitItem,
  type MuseumRoomData,
} from "./VirtualMuseum3D";

const DynamicVirtualMuseum3D = dynamic(
  () => import("./VirtualMuseum3D").then((m) => m.VirtualMuseum3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#070B14] text-[#F1F5F9]">
        <Loader2 className="h-6 w-6 animate-spin text-[#22D3EE]" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-[#94A3B8]">
          Streaming 3D Museum Architecture...
        </p>
      </div>
    ),
  }
);

function buildRoomFromSample(ex: Exhibition): MuseumRoomData {
  const items: MuseumExhibitItem[] = [];

  ex.evidence.slice(0, 5).forEach((ev, idx) => {
    items.push({
      id: `sample-ev-${ev.id}`,
      kind: "evidence",
      title: ev.title,
      subtitle: `${ev.type} · ${ev.sourceRef}`,
      body: `${ev.observation}\n\n${ev.previewText}`,
      zone: "West Evidence Wall",
      position: [-6.8, 2.2, -8 + idx * 3.8],
      rotationY: Math.PI / 2,
      mediaUrl: ev.image || ex.image,
      mimeType: ev.image ? "image/jpeg" : "text/plain",
    });
  });

  ex.perspectives.slice(0, 5).forEach((p, idx) => {
    items.push({
      id: `sample-persp-${p.id}`,
      kind: "testimony",
      title: p.witnessName,
      subtitle: `${p.witnessRole} · ${p.reliabilityTag}`,
      body: `${p.highlightedClaim}\n\n${p.fullTranscript}`,
      zone: "East Witness Wing",
      position: [6.8, 1.5, -8 + idx * 3.8],
      rotationY: -Math.PI / 2,
      perspectiveGroup: p.witnessRole,
    });
  });

  ex.echoes.slice(0, 3).forEach((echo, idx) => {
    const angle = -Math.PI / 4 + idx * (Math.PI / 4);
    const x = Math.sin(angle) * 4.0;
    const z = 4.5 + Math.cos(angle) * 2.0;
    items.push({
      id: `sample-echo-${echo.id}`,
      kind: "audio",
      title: `${echo.speaker} — ${echo.role}`,
      subtitle: `Sample Echo · ${echo.durationSec}s · ${echo.sourceRef}`,
      body: echo.markers.map((m) => `[${m.timeSec}s] ${m.quote}`).join("\n\n"),
      zone: "Acoustic Rotunda",
      position: [x, 1.3, z],
      rotationY: Math.atan2(-x, -z),
      transcriptSegments: echo.markers.map((m) => ({
        start_sec: m.timeSec,
        end_sec: m.timeSec + 10,
        text: `${m.label}: ${m.quote}`,
      })),
    });
  });

  ex.timeline
    .filter((t) => t.status === "disputed" || t.status === "unknown")
    .slice(0, 4)
    .forEach((t, idx) => {
      items.push({
        id: `sample-tl-${t.id}`,
        kind: "contradiction",
        title: `${t.timestamp} — ${t.title}`,
        subtitle: `Sample Dispute · ${t.status.toUpperCase()}`,
        body: t.consensusNote,
        zone: "North Contradiction Apse",
        position: [-4.2 + idx * 2.8, 1.9, -11.4],
        rotationY: 0,
      });
    });

  return {
    slug: ex.slug,
    id: ex.slug,
    title: ex.title,
    subtitle: `${ex.subtitle} (Sample Demonstration)`,
    location: ex.location,
    eventDate: ex.eventDate,
    isDemo: true,
    items,
  };
}

export function MuseumExperienceLoader({
  targetSlug,
}: {
  targetSlug?: string;
}) {
  const [rooms, setRooms] = useState<MuseumRoomData[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMuseum() {
      try {
        const published = await museumApi.listPublishedExhibitions().catch(() => []);
        const orderedSummaries = targetSlug
          ? [
              ...published.filter((p) => p.slug === targetSlug || p.id === targetSlug),
              ...published.filter((p) => p.slug !== targetSlug && p.id !== targetSlug),
            ]
          : published;

        const liveRooms: MuseumRoomData[] = [];

        // Fetch full gallery data for up to 5 published live exhibitions
        for (const summary of orderedSummaries.slice(0, 5)) {
          try {
            const [detail, aiResults] = await Promise.all([
              museumApi.getExhibitionDetail(summary.slug),
              museumApi.getAIResults(summary.id).catch(() => null),
            ]);

            const signedUrls: Record<string, string> = {};
            const mediaEvidence = detail.evidence
              .filter(
                (e) =>
                  e.evidence_type === "photograph" || e.evidence_type === "audio"
              )
              .slice(0, 8);
            await Promise.all(
              mediaEvidence.map(async (ev) => {
                try {
                  const res = await museumApi.getEvidenceSignedUrl(ev.id);
                  signedUrls[ev.id] = res.signed_url;
                } catch {
                  // Evidence remains clickable in drawer with on-demand signed lookup
                }
              })
            );

            const spots =
              (aiResults?.gallery_3d_manifest?.content?.spots as
                | {
                    spot_id: string;
                    title: string;
                    room_zone: string;
                    position: number[];
                    rotation: number[];
                    item_kind: string;
                    item_id: string;
                    plaque_text: string;
                    perspective_group?: string | null;
                  }[]
                | undefined) || [];

            liveRooms.push(
              buildMuseumRoomFromLive({
                exhibition: detail.exhibition,
                testimonies: detail.testimonies,
                evidence: detail.evidence,
                contradictions: aiResults?.contradictions || [],
                audioTranscripts: aiResults?.audio_transcripts || [],
                spots,
                signedUrls,
              })
            );
          } catch {
            // Skip inaccessible exhibition room
          }
        }

        // If targetSlug wasn't found in published live list, try direct fetch in case user is curator previewing draft
        if (
          targetSlug &&
          !liveRooms.some((r) => r.slug === targetSlug || r.id === targetSlug) &&
          !EXHIBITIONS.some((s) => s.slug === targetSlug)
        ) {
          try {
            const detail = await museumApi.getExhibitionDetail(targetSlug);
            const aiResults = await museumApi
              .getAIResults(detail.exhibition.id)
              .catch(() => null);
            liveRooms.unshift(
              buildMuseumRoomFromLive({
                exhibition: detail.exhibition,
                testimonies: detail.testimonies,
                evidence: detail.evidence,
                contradictions: aiResults?.contradictions || [],
                audioTranscripts: aiResults?.audio_transcripts || [],
              })
            );
          } catch {
            // Not accessible or not found
          }
        }

        const sampleRooms = EXHIBITIONS.map(buildRoomFromSample);
        const combined = [...liveRooms, ...sampleRooms];

        if (active) {
          setRooms(combined);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Failed to initialize virtual museum."
          );
          setRooms(EXHIBITIONS.map(buildRoomFromSample));
        }
      }
    }

    loadMuseum();
    return () => {
      active = false;
    };
  }, [targetSlug]);

  if (!rooms) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#070B14] text-[#F1F5F9]">
        <Loader2 className="h-6 w-6 animate-spin text-[#22D3EE]" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-[#94A3B8]">
          Loading Approved Exhibitions &amp; Spatial Manifests...
        </p>
      </div>
    );
  }

  if (rooms.length === 0) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#070B14] px-6 text-center text-[#F1F5F9]">
        <p className="text-sm text-[#94A3B8]">{errorMsg || "No rooms available."}</p>
        <Link href="/explore" className="mt-4 underline">
          Return to Explore
        </Link>
      </div>
    );
  }

  return (
    <DynamicVirtualMuseum3D
      rooms={rooms}
      initialSlug={targetSlug}
      exitHref={targetSlug ? `/exhibitions/${targetSlug}` : "/explore"}
    />
  );
}
