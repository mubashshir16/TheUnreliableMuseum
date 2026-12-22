"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, Mail, Shield, UserPlus } from "lucide-react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

type AuthMode = "signin" | "signup" | "reset";

function sanitizeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirect(searchParams.get("redirect"));
  const callbackError = searchParams.get("error");
  const callbackDescription = searchParams.get("error_description");

  const configured = isSupabaseConfigured();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError
      ? callbackDescription ||
          "Authentication callback failed. Please try signing in again."
      : null
  );
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Supabase credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push(redirectTo);
        router.refresh();
      } else if (mode === "signup") {
        const origin = window.location.origin;
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
              redirectTo
            )}`,
            data: {
              full_name: fullName.trim() || undefined,
              display_name: fullName.trim() || email.split("@")[0],
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push(redirectTo);
          router.refresh();
        } else {
          setNotice(
            `Verification link sent to ${email}. Confirm your email address to activate your account.`
          );
        }
      } else {
        const origin = window.location.origin;
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: `${origin}/auth/reset-password` }
        );
        if (resetErr) throw resetErr;
        setNotice(`Password reset instructions sent to ${email}.`);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Authentication request failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to use Google Sign-In."
      );
      return;
    }

    setLoading(true);
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
      const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && supabaseAnon) {
        try {
          const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
            headers: { apikey: supabaseAnon },
          });
          if (res.ok) {
            const authSettings = (await res.json()) as {
              external?: Record<string, boolean>;
            };
            if (authSettings.external && authSettings.external.google === false) {
              setError(
                "Google Sign-In is not yet enabled on Supabase. Enable Google under Supabase Authentication → Providers → Google, then retry."
              );
              setLoading(false);
              return;
            }
          }
        } catch {
          // Continue to standard OAuth flow if settings pre-check cannot reach Supabase
        }
      }

      const origin = window.location.origin;
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
            redirectTo
          )}`,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setLoading(false);
        return;
      }
      if (!data?.url) {
        setError("Could not initialize Google OAuth redirect URL.");
        setLoading(false);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Google Sign-In failed unexpectedly."
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] pt-32 pb-24 flex items-center justify-center px-5">
      <div className="w-full max-w-md border border-[#F1F5F9]/12 bg-[#101827] p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] uppercase text-[#22D3EE]">
            <Shield className="h-3.5 w-3.5" />
            Museum Account
          </div>
          <h1 className="font-display text-4xl font-bold uppercase tracking-[-0.01em] text-[#F1F5F9]">
            {mode === "signin"
              ? "Sign In"
              : mode === "signup"
              ? "Create Account"
              : "Reset Password"}
          </h1>
          <p className="text-sm text-[#94A3B8]">
            {mode === "signin"
              ? "Access your Exhibition Studio, contributor invites, and saved profile."
              : mode === "signup"
              ? "Create an account to curate exhibitions or contribute memories."
              : "Receive a secure link to update your password."}
          </p>
        </div>

        {!configured && (
          <div className="border border-amber-300/35 bg-amber-400/10 p-3.5 font-mono text-[11px] leading-relaxed text-amber-200">
            Supabase URL / Anon Key are not set in <code>.env.local</code> yet.
            Add them to enable live sign-in and Google OAuth.
          </div>
        )}

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 border border-[#F1F5F9]/10 bg-[#070B14] p-1 font-mono text-[11px] uppercase">
          {(
            [
              { id: "signin", label: "Sign In" },
              { id: "signup", label: "Sign Up" },
              { id: "reset", label: "Reset" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id);
                setError(null);
                setNotice(null);
              }}
              className={`cursor-pointer py-2 transition-colors ${
                mode === t.id
                  ? "bg-[#22D3EE] text-[#070B14] font-medium"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label
                htmlFor="full-name"
                className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
              >
                Display Name
              </label>
              <input
                id="full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Clara Lindqvist"
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-3 text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/50 focus:border-[#22D3EE] focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-email"
              className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-3 text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/50 focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          {mode !== "reset" && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#F1F5F9]/12 bg-[#070B14] px-4 py-3 text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/50 focus:border-[#22D3EE] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="border border-rose-400/40 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-200">
              {error}
            </div>
          )}

          {notice && (
            <div className="border border-[#22D3EE]/45 bg-[#162033] p-3 text-xs leading-relaxed text-[#22D3EE]">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer inline-flex w-full items-center justify-center gap-2 border border-[#22D3EE]/45 bg-[#22D3EE] py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#070B14] font-medium hover:bg-[#38E1FA] disabled:opacity-50"
          >
            {mode === "signin" && <KeyRound className="h-3.5 w-3.5" />}
            {mode === "signup" && <UserPlus className="h-3.5 w-3.5" />}
            {mode === "reset" && <Mail className="h-3.5 w-3.5" />}
            {loading
              ? "Working..."
              : mode === "signin"
              ? "Sign In"
              : mode === "signup"
              ? "Create Account"
              : "Send Reset Link"}
          </button>
        </form>

        {mode !== "reset" && (
          <>
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#F1F5F9]/10" />
              <span className="mx-3 font-mono text-[10px] uppercase text-[#94A3B8]">
                Or
              </span>
              <div className="flex-grow border-t border-[#F1F5F9]/10" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleSignIn}
              className="cursor-pointer inline-flex w-full items-center justify-center gap-2.5 border border-[#F1F5F9]/15 bg-[#070B14] py-2.5 text-sm text-[#F1F5F9] transition-colors hover:border-[#22D3EE]/55 disabled:opacity-50"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#F1F5F9"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              Continue with Google
            </button>
          </>
        )}

        <div className="border-t border-[#F1F5F9]/10 pt-4 flex items-center justify-between font-mono text-xs text-[#94A3B8]">
          <span>Just browsing?</span>
          <Link
            href="/collections"
            className="inline-flex items-center gap-1 text-[#F1F5F9] hover:text-[#22D3EE]"
          >
            Browse Exhibitions
            <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE]" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-32 flex items-center justify-center font-mono text-xs text-[#94A3B8]">
          Loading Sign In...
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
