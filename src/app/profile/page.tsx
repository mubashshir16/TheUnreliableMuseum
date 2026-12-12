"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, Save, User } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ApiClientError, museumApi } from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, configured, refreshProfile, signOut } = useAuth();
  const [draftDisplayName, setDraftDisplayName] = useState<string | null>(null);
  const [draftFullName, setDraftFullName] = useState<string | null>(null);
  const [draftBio, setDraftBio] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const displayName =
    draftDisplayName ??
    profile?.display_name ??
    (user?.user_metadata?.full_name as string | undefined) ??
    user?.email?.split("@")[0] ??
    "";
  const fullName = draftFullName ?? profile?.full_name ?? "";
  const bio = draftBio ?? profile?.bio ?? "";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await museumApi.updateMe({
        display_name: displayName.trim() || undefined,
        full_name: fullName.trim() || undefined,
        bio: bio.trim() || undefined,
      });
      await refreshProfile();
      setSavedMsg("Profile updated.");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save profile changes."
      );
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 px-5 flex justify-center font-mono text-xs text-[#94A3B8]">
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#070B14] pt-32 px-5 flex justify-center">
        <div className="max-w-md w-full border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-5 h-fit">
          <h1 className="text-2xl font-medium text-[#F1F5F9]">Sign In Required</h1>
          <p className="text-sm text-[#94A3B8]">
            {configured
              ? "Sign in to view and edit your profile."
              : "Configure Supabase credentials in .env.local and sign in to access your profile."}
          </p>
          <Link
            href="/sign-in?redirect=/profile"
            className="inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#070B14]"
          >
            Go to Sign In
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070B14] pt-28 pb-24">
      <div className="mx-auto max-w-[780px] px-5 sm:px-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F1F5F9]/10 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#22D3EE]">
              <User className="h-3.5 w-3.5" />
              Account Profile
            </div>
            <h1 className="mt-2 text-3xl font-medium text-[#F1F5F9] sm:text-4xl">
              {displayName || user.email}
            </h1>
            <p className="mt-1 font-mono text-xs text-[#94A3B8]">{user.email}</p>
          </div>

          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            className="cursor-pointer inline-flex items-center gap-2 border border-[#F1F5F9]/15 bg-[#101827] px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-[#F1F5F9] hover:border-[#22D3EE]/55"
          >
            <LogOut className="h-3.5 w-3.5 text-[#22D3EE]" />
            Sign Out
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="border border-[#F1F5F9]/10 bg-[#101827] p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="display-name"
                className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
              >
                Display Name
              </label>
              <input
                id="display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDraftDisplayName(e.target.value)}
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="full-name"
                className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
              >
                Full Name
              </label>
              <input
                id="full-name"
                type="text"
                value={fullName}
                onChange={(e) => setDraftFullName(e.target.value)}
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-2.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bio"
              className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
            >
              Curator / Witness Bio
            </label>
            <textarea
              id="bio"
              rows={3}
              value={bio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="Optional background or perspective context..."
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] p-3.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          {error && (
            <div className="border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="border border-[#22D3EE]/40 bg-[#162033] p-3 font-mono text-xs text-[#22D3EE]">
              {savedMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer inline-flex items-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Profile"}
            </button>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-[#22D3EE] hover:text-[#F1F5F9]"
            >
              Open Curator Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
