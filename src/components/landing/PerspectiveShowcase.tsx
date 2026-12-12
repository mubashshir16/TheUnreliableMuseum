"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Box, Eye } from "lucide-react";
import type { SightlineAngle } from "@/components/three/PerspectiveObject3D";

const PerspectiveObject3D = dynamic(
  () =>
    import("@/components/three/PerspectiveObject3D").then(
      (mod) => mod.PerspectiveObject3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center">
        <div className="h-40 w-40 border border-[#22D3EE]/30 bg-[#101827]" />
      </div>
    ),
  }
);

const ANGLES: {
  id: SightlineAngle;
  label: string;
  vantage: string;
  observation: string;
}[] = [
  {
    id: "stage-left",
    label: "Stage Left",
    vantage: "Wing technician view",
    observation:
      "From the side wing, the opaque barrier occludes the inner object completely—creating a contradictory witness report.",
  },
  {
    id: "front-row",
    label: "Front Row",
    vantage: "Center auditorium view",
    observation:
      "Head-on, translucent glass transmits the inner focal core—leading front-row witnesses to swear it remained visible.",
  },
  {
    id: "balcony",
    label: "Upper Balcony",
    vantage: "Elevated oblique view",
    observation:
      "From elevated 3D reconstruction, both occlusion geometry and light source align—explaining why witnesses disagreed cleanly.",
  },
];

export function PerspectiveShowcase() {
  const [angle, setAngle] = useState<SightlineAngle>("front-row");
  const current = ANGLES.find((a) => a.id === angle) ?? ANGLES[1];

  return (
    <section className="relative overflow-hidden bg-[#101827] py-20 sm:py-28">
      <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
        <div className="relative h-[360px] w-full border border-[#F1F5F9]/12 bg-[#070B14] sm:h-[430px] lg:col-span-6">
          <PerspectiveObject3D angle={angle} />
          <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-center justify-between font-mono text-[10px] tracking-[0.14em] uppercase text-[#94A3B8]">
            <span>3D Virtual Museum Output Preview</span>
            <span className="text-[#22D3EE]">Switch camera vantage</span>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] uppercase text-[#22D3EE]">
            <Eye className="h-3.5 w-3.5" />
            <span>Final Output · Architectural 3D Museum</span>
          </div>

          <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
            Step Inside the Reconstructed Event Gallery
          </h2>

          <p className="text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            Every completed investigation compiles approved testimonies, framed
            evidence photographs, audio recordings, and contradiction nodes into
            a navigable 3D virtual exhibition room—plus an accessible 2D mode.
          </p>

          <div className="flex flex-wrap gap-2">
            {ANGLES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAngle(item.id)}
                className={`cursor-pointer border px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] transition-colors ${
                  angle === item.id
                    ? "border-[#22D3EE] bg-[#22D3EE] text-[#070B14] font-medium"
                    : "border-[#F1F5F9]/15 bg-[#070B14] text-[#94A3B8] hover:border-[#22D3EE]/50 hover:text-[#F1F5F9]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="border-l-2 border-[#22D3EE] bg-[#070B14] p-4 space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#94A3B8]">
              Vantage: <span className="text-[#F1F5F9]">{current.vantage}</span>
            </div>
            <p className="text-sm leading-relaxed text-[#F1F5F9]/90">
              {current.observation}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/museum"
              className="inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-3 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] hover:bg-[#38E1FA]"
            >
              <Box className="h-4 w-4" />
              Launch 3D Virtual Museum
            </Link>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 border border-[#F1F5F9]/20 bg-[#070B14] px-5 py-3 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9] hover:border-[#22D3EE]"
            >
              Start Your Own Investigation
              <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE]" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
