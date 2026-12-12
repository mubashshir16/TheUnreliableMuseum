"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "@/lib/useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Create Event",
    detail:
      "Define the incident date, location, category, and investigation brief in the Studio.",
  },
  {
    step: "02",
    title: "Add Contributors",
    detail:
      "Generate role-scoped invitation links for witnesses, photographers, and archivists.",
  },
  {
    step: "03",
    title: "Upload Evidence",
    detail:
      "Collect written testimonies (with revision tracking), photographs, PDFs, and audio clips.",
  },
  {
    step: "04",
    title: "Run AI Analysis",
    detail:
      "Gemini extracts claims, OCR details, transcripts, and semantic vector embeddings.",
  },
  {
    step: "05",
    title: "Review Contradictions",
    detail:
      "Inspect agreements (#34D399) and conflicts (#FB7185) linked verbatim to source excerpts.",
  },
  {
    step: "06",
    title: "Generate Virtual Exhibit",
    detail:
      "Compile parallel realities, branching timelines, and an interactive 3D exhibition room.",
  },
  {
    step: "07",
    title: "Publish & Share",
    detail:
      "Open the investigation workspace, RAG AI Guide, and 3D Virtual Museum to visitors.",
  },
];

export function HowItWorks() {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      if (progressRef.current) {
        gsap.fromTo(
          progressRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top 68%",
              end: "bottom 78%",
              scrub: 0.55,
            },
          }
        );
      }

      gsap.from(".pipeline-card", {
        y: 22,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".pipeline-grid",
          start: "top 82%",
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative border-b border-[#F1F5F9]/10 bg-[#101827] py-20 sm:py-28 scroll-mt-16"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-3">
            <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#22D3EE]">
              7-Step Investigation Pipeline
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
              From Fragmented Evidence to Interactive Exhibition
            </h2>
          </div>
          <Link
            href="/create"
            className="inline-flex items-center gap-2 border border-[#22D3EE]/50 bg-[#070B14] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.12em] text-[#22D3EE] transition-colors hover:bg-[#22D3EE] hover:text-[#070B14]"
          >
            Start Step 01 in Studio
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative mb-10 h-[1px] w-full bg-[#F1F5F9]/10">
          <div
            ref={progressRef}
            className="h-[2px] w-full origin-left bg-[#22D3EE]"
          />
        </div>

        <div className="pipeline-grid grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {PIPELINE_STEPS.map((stage) => (
            <div
              key={stage.step}
              className="pipeline-card flex flex-col justify-between border border-[#F1F5F9]/10 bg-[#070B14] p-4 space-y-3"
            >
              <div className="space-y-2">
                <span className="font-mono text-lg font-medium text-[#22D3EE]">
                  {stage.step}
                </span>
                <h3 className="text-sm font-medium text-[#F1F5F9]">
                  {stage.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  {stage.detail}
                </p>
              </div>
              <div className="h-[1px] w-6 bg-[#F1F5F9]/15" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
