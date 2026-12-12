import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070B14] px-6 pt-20 pb-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 forensic-grid-bg opacity-50"
      />

      <div className="relative w-full max-w-xl border border-[#F1F5F9]/16 bg-[#101827] p-10 space-y-6">
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[#22D3EE]">
          <span className="h-[1px] w-6 bg-[#22D3EE]" />
          <span>404 · Uncataloged Coordinate</span>
        </div>

        <h1 className="font-display text-4xl font-bold uppercase leading-[0.95] tracking-[-0.015em] text-[#F1F5F9] sm:text-5xl">
          This memory has not been recorded here.
        </h1>

        <p className="text-sm leading-relaxed text-[#94A3B8]">
          The exhibition URL you followed does not correspond to an open room
          or published collection—or it remains a private draft withheld by its
          curator.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14] transition-colors hover:bg-[#38E1FA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Entrance
          </Link>
          <Link
            href="/collections"
            className="inline-flex items-center gap-2 border border-[#F1F5F9]/15 bg-[#162033] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9] hover:border-[#22D3EE]/55"
          >
            <Compass className="h-3.5 w-3.5 text-[#22D3EE]" />
            Browse Collections
          </Link>
        </div>
      </div>
    </div>
  );
}
