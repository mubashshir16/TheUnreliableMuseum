"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Layers } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { InvestigationStudio } from "@/components/studio/InvestigationStudio";

function CreateStudioContent() {
  const searchParams = useSearchParams();
  const initialExhibitId = searchParams.get("exhibit");
  const { user, configured } = useAuth();

  return (
    <div className="min-h-screen bg-[#070B14] pt-24 pb-20">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-8">
        <div className="border-b border-[#F1F5F9]/10 pb-6 space-y-3">
          <div className="inline-flex items-center gap-2 border border-[#22D3EE]/35 bg-[#101827] px-3 py-1 font-mono text-[10px] tracking-[0.16em] uppercase text-[#22D3EE]">
            <Layers className="h-3 w-3" />
            Investigation Studio · 7-Step Reconstruction Workflow
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
            Create &amp; Reconstruct an Investigation
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
            Create an event dossier, invite contributors, collect photographs
            and recordings, run Gemini contradiction analysis, and publish to the
            3D Virtual Museum.
          </p>
        </div>

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-4 border border-[#22D3EE]/35 bg-[#101827] p-5">
            <div className="space-y-1">
              <div className="font-mono text-xs uppercase text-[#22D3EE]">
                {configured ? "Account Sign-In Required to Persist Drafts" : "Configuration Needed"}
              </div>
              <p className="text-sm text-[#94A3B8]">
                Sign in to save investigations to Supabase, upload evidence, and
                run Gemini AI pipelines—or try our{" "}
                <Link href="/#interactive-demo" className="text-[#22D3EE] underline">
                  Interactive Demo
                </Link>{" "}
                without an account.
              </p>
            </div>
            <Link
              href="/sign-in?redirect=/create"
              className="inline-flex items-center gap-2 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14]"
            >
              Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        <InvestigationStudio
          initialExhibitionId={initialExhibitId}
          userSignedIn={Boolean(user)}
        />
      </div>
    </div>
  );
}

export default function CreateExhibitionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-28 flex justify-center font-mono text-xs text-[#94A3B8]">
          Loading Investigation Studio...
        </div>
      }
    >
      <CreateStudioContent />
    </Suspense>
  );
}
