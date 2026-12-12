"use client";

import Link from "next/link";
import { RefreshCcw, ArrowLeft } from "lucide-react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#070B14] px-6 pt-20 pb-16">
      <div className="w-full max-w-xl border border-[#F1F5F9]/12 bg-[#101827] p-10 space-y-6">
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#FB7185]">
          Exhibition Interrupted
        </div>
        <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#F1F5F9]">
          A gallery component failed to render.
        </h1>
        <p className="text-sm leading-relaxed text-[#94A3B8]">
          {error.message ||
            "An unexpected client error occurred while loading this perspective."}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14]"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            Retry View
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 border border-[#F1F5F9]/15 bg-[#162033] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
