"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { MuseumLogo } from "@/components/ui/MuseumLogo";

export function Footer() {
  const pathname = usePathname();
  const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL;
  const socialXUrl = process.env.NEXT_PUBLIC_SOCIAL_X_URL;
  const socialIgUrl = process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL;

  if (pathname.startsWith("/museum")) {
    return null;
  }

  return (
    <footer className="border-t border-[#F1F5F9]/10 bg-[#070B14] text-[#F1F5F9]">
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <MuseumLogo />
            <p className="max-w-md text-sm leading-relaxed text-[#94A3B8]">
              An AI-powered memory investigation and event reconstruction
              platform. Upload testimonies, photos, documents, and recordings to
              surface claims, detect contradictions, and publish interactive 3D
              exhibitions.
            </p>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#22D3EE]">
              Every claim traces to an authorized source excerpt.
            </p>
          </div>

          <div className="md:col-span-3 space-y-4">
            <h3 className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#94A3B8]">
              Platform
            </h3>
            <ul className="space-y-2.5 font-mono text-xs uppercase tracking-[0.1em]">
              <li>
                <Link
                  href="/#interactive-demo"
                  className="text-[#F1F5F9]/85 transition-colors hover:text-[#22D3EE]"
                >
                  Interactive Demo
                </Link>
              </li>
              <li>
                <Link
                  href="/create"
                  className="text-[#F1F5F9]/85 transition-colors hover:text-[#22D3EE]"
                >
                  Investigation Studio
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="text-[#F1F5F9]/85 transition-colors hover:text-[#22D3EE]"
                >
                  Workspace Dashboard
                </Link>
              </li>
              <li>
                <Link
                  href="/collections"
                  className="text-[#F1F5F9]/85 transition-colors hover:text-[#22D3EE]"
                >
                  Published Investigations
                </Link>
              </li>
              <li>
                <Link
                  href="/museum"
                  className="text-[#F1F5F9]/85 transition-colors hover:text-[#22D3EE]"
                >
                  3D Virtual Museum
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-4">
            <h3 className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#94A3B8]">
              Reference Case Files
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href="/exhibitions/the-last-encore"
                  className="group inline-flex items-center gap-2 text-[#F1F5F9]/90 transition-colors hover:text-[#22D3EE]"
                >
                  <span className="font-mono text-[11px] text-[#94A3B8]">01</span>
                  <span>The Last Encore</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#22D3EE]" />
                </Link>
              </li>
              <li>
                <Link
                  href="/exhibitions/platform-at-midnight"
                  className="group inline-flex items-center gap-2 text-[#F1F5F9]/90 transition-colors hover:text-[#22D3EE]"
                >
                  <span className="font-mono text-[11px] text-[#94A3B8]">02</span>
                  <span>Platform at Midnight</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#22D3EE]" />
                </Link>
              </li>
              <li>
                <Link
                  href="/exhibitions/the-missing-finish-line"
                  className="group inline-flex items-center gap-2 text-[#F1F5F9]/90 transition-colors hover:text-[#22D3EE]"
                >
                  <span className="font-mono text-[11px] text-[#94A3B8]">03</span>
                  <span>The Missing Finish Line</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8] group-hover:text-[#22D3EE]" />
                </Link>
              </li>
            </ul>

            {(githubUrl || socialXUrl || socialIgUrl) && (
              <div className="pt-3 flex flex-wrap items-center gap-2.5">
                {githubUrl && (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 px-3 py-1.5 font-mono text-[11px] uppercase text-[#94A3B8] hover:border-[#22D3EE] hover:text-[#F1F5F9]"
                  >
                    GitHub <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
                {socialXUrl && (
                  <a
                    href={socialXUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 px-3 py-1.5 font-mono text-[11px] uppercase text-[#94A3B8] hover:border-[#22D3EE] hover:text-[#F1F5F9]"
                  >
                    X <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
                {socialIgUrl && (
                  <a
                    href={socialIgUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#F1F5F9]/15 px-3 py-1.5 font-mono text-[11px] uppercase text-[#94A3B8] hover:border-[#22D3EE] hover:text-[#F1F5F9]"
                  >
                    Instagram <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#F1F5F9]/10 pt-6 font-mono text-[11px] text-[#94A3B8] sm:flex-row sm:items-center">
          <span>© 2026 The Unreliable Museum</span>
          <span>Live Gemini AI pipelines &amp; sample demonstrations preserve uncertainty.</span>
        </div>
      </div>
    </footer>
  );
}
