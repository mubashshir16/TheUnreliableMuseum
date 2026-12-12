"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { MuseumExperienceLoader } from "@/components/museum/MuseumExperienceLoader";

function VirtualMuseumRoomInner() {
  const params = useParams<{ slug: string }>();
  return <MuseumExperienceLoader targetSlug={params?.slug} />;
}

export default function VirtualMuseumRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#94A3B8]">
          Loading Exhibition Chamber...
        </div>
      }
    >
      <VirtualMuseumRoomInner />
    </Suspense>
  );
}
