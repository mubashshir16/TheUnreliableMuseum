import { Suspense } from "react";
import { MuseumExperienceLoader } from "@/components/museum/MuseumExperienceLoader";

export default function VirtualMuseumPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#070B14] font-mono text-xs text-[#94A3B8]">
          Initializing Virtual Museum...
        </div>
      }
    >
      <MuseumExperienceLoader />
    </Suspense>
  );
}
