import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthDescription = searchParams.get("error_description");
  const safeNext = sanitizeNextPath(searchParams.get("next"));

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  const isLocalHost =
    !forwardedHost ||
    forwardedHost.startsWith("localhost") ||
    forwardedHost.startsWith("127.0.0.1");
  const redirectBase = isLocalHost
    ? origin
    : `${forwardedProto}://${forwardedHost}`;

  if (oauthError) {
    const errUrl = new URL("/sign-in", redirectBase);
    errUrl.searchParams.set("error", oauthError);
    if (oauthDescription) {
      errUrl.searchParams.set("error_description", oauthDescription);
    }
    return NextResponse.redirect(errUrl);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${redirectBase}${safeNext}`);
      }
      const failUrl = new URL("/sign-in", redirectBase);
      failUrl.searchParams.set("error", "auth_callback_failed");
      failUrl.searchParams.set("error_description", error.message);
      return NextResponse.redirect(failUrl);
    }
  }

  return NextResponse.redirect(`${redirectBase}/sign-in?error=auth_callback_failed`);
}
