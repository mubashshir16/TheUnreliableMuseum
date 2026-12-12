"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, MailOpen } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  ApiClientError,
  ApiInvitationPreview,
  museumApi,
} from "@/lib/api";

function InviteAcceptContent() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;
  const { user, loading: authLoading } = useAuth();

  const [preview, setPreview] = useState<ApiInvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    museumApi
      .previewInvitation(token)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Invitation link is invalid or unavailable."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async () => {
    setAccepting(true);
    setError(null);
    try {
      const res = await museumApi.acceptInvitation(token);
      if (res.role === "curator") {
        router.push(`/dashboard?exhibit=${res.exhibition_id}`);
      } else {
        router.push(`/contribute/${res.exhibition_id}`);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not accept invitation."
      );
      setAccepting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] pt-32 pb-24 px-5 flex items-center justify-center">
      <div className="w-full max-w-lg border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-6">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#22D3EE]">
          <MailOpen className="h-3.5 w-3.5" />
          Exhibition Invitation
        </div>

        {loading ? (
          <p className="font-mono text-xs text-[#94A3B8]">
            Checking invitation...
          </p>
        ) : error ? (
          <div className="space-y-4">
            <div className="border border-rose-400/40 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 font-mono text-xs uppercase text-[#22D3EE]"
            >
              Browse Public Exhibitions
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : preview ? (
          <>
            <div className="space-y-2">
              <div className="font-mono text-xs uppercase text-[#94A3B8]">
                Role: <span className="text-[#22D3EE]">{preview.role}</span>
              </div>
              <h1 className="text-3xl font-medium text-[#F1F5F9]">
                {preview.exhibition_title}
              </h1>
              {preview.exhibition_subtitle && (
                <p className="text-sm text-[#94A3B8]">
                  {preview.exhibition_subtitle}
                </p>
              )}
              {(preview.exhibition_date || preview.exhibition_location) && (
                <p className="font-mono text-xs text-[#94A3B8]">
                  {[preview.exhibition_date, preview.exhibition_location]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>

            {preview.expired || preview.exhausted ? (
              <div className="border border-amber-300/35 bg-amber-400/10 p-4 text-xs text-amber-200">
                This invitation has expired or reached its usage limit. Ask the
                exhibition curator for a fresh link.
              </div>
            ) : !authLoading && !user ? (
              <div className="space-y-4 border-t border-[#F1F5F9]/10 pt-5">
                <p className="text-sm text-[#94A3B8]">
                  Sign in or create an account to accept this invitation and
                  share your memory.
                </p>
                <Link
                  href={`/sign-in?redirect=${encodeURIComponent(
                    `/invite/${token}`
                  )}`}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium"
                >
                  Sign In to Accept
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <button
                type="button"
                disabled={accepting}
                onClick={handleAccept}
                className="cursor-pointer inline-flex w-full items-center justify-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {accepting
                  ? "Joining Exhibition..."
                  : `Accept & Join as ${preview.role}`}
              </button>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function InviteAcceptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-32 flex justify-center font-mono text-xs text-[#94A3B8]">
          Loading Invitation...
        </div>
      }
    >
      <InviteAcceptContent />
    </Suspense>
  );
}
