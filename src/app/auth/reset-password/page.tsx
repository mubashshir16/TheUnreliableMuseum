"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase environment variables are not configured.");
      return;
    }

    setLoading(true);
    const { error: updateErr } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    setDone(true);
    setTimeout(() => router.push("/dashboard"), 1200);
  };

  return (
    <div className="min-h-screen bg-[#070B14] pt-32 pb-24 flex items-center justify-center px-5">
      <div className="w-full max-w-md border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-6">
        <div className="space-y-2">
          <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#22D3EE]">
            Account Recovery
          </div>
          <h1 className="text-3xl font-medium tracking-[-0.02em] text-[#F1F5F9]">
            Set New Password
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="new-password"
              className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="confirm-password"
              className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
            >
              Confirm Password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          {error && (
            <div className="border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {done && (
            <div className="border border-emerald-400/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              Password updated. Redirecting to your workspace...
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer inline-flex w-full items-center justify-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>

        <div className="border-t border-[#F1F5F9]/10 pt-4 text-center font-mono text-xs">
          <Link href="/sign-in" className="text-[#94A3B8] hover:text-[#F1F5F9]">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
