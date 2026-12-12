"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Box } from "lucide-react";
import { EXHIBITIONS } from "@/data/exhibitions";
import { useReducedMotion } from "@/lib/useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

export function FeaturedExhibitions() {
  const sectionRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".case-study-card", {
        y: 26,
        opacity: 0,
        duration: 0.75,
        stagger: 0.14,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 78%",
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      id="featured-exhibitions"
      ref={sectionRef}
      className="relative border-b border-[#F1F5F9]/10 bg-[#070B14] py-20 sm:py-28 scroll-mt-16"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 space-y-12">
        <div className="flex flex-col justify-between gap-6 border-b border-[#F1F5F9]/10 pb-6 md:flex-row md:items-end">
          <div className="space-y-3">
            <div className="font-mono text-[11px] tracking-[0.18em] uppercase text-[#22D3EE]">
              Sample Case Studies · Interactive Outputs
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[#F1F5F9] sm:text-5xl">
              Explore Completed Event Reconstructions
            </h2>
          </div>

          <Link
            href="/collections"
            className="inline-flex items-center gap-2 font-mono text-xs tracking-[0.12em] uppercase text-[#94A3B8] transition-colors hover:text-[#22D3EE]"
          >
            View All Investigations
            <ArrowUpRight className="h-4 w-4 text-[#22D3EE]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {EXHIBITIONS.map((exhibit, idx) => (
            <article
              key={exhibit.slug}
              className="case-study-card group flex flex-col justify-between border border-[#F1F5F9]/12 bg-[#101827] transition-colors hover:border-[#22D3EE]/55"
            >
              <div>
                <Link
                  href={`/exhibitions/${exhibit.slug}`}
                  className="relative block aspect-[16/10] overflow-hidden bg-[#070B14]"
                >
                  <Image
                    src={exhibit.image}
                    alt={exhibit.title}
                    fill
                    priority={idx === 0}
                    sizes="(max-width: 1024px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div className="absolute left-3 top-3 border border-[#F1F5F9]/15 bg-[#070B14]/88 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#22D3EE]">
                    {exhibit.archiveCode} · Sample Case
                  </div>
                </Link>

                <div className="p-6 space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                    <span>{exhibit.category}</span>
                    <span className="text-[#FB7185]">
                      {exhibit.divergenceScore}% Disputed
                    </span>
                  </div>

                  <Link href={`/exhibitions/${exhibit.slug}`} className="block">
                    <h3 className="font-display text-2xl font-medium text-[#F1F5F9] transition-colors group-hover:text-[#22D3EE]">
                      {exhibit.title}
                    </h3>
                  </Link>

                  <p className="text-sm leading-relaxed text-[#94A3B8]">
                    {exhibit.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#F1F5F9]/10 px-6 py-3.5 font-mono text-[11px]">
                <Link
                  href={`/exhibitions/${exhibit.slug}`}
                  className="inline-flex items-center gap-1.5 text-[#F1F5F9] hover:text-[#22D3EE]"
                >
                  Inspect Graph &amp; Timeline
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#22D3EE]" />
                </Link>
                <Link
                  href={`/museum/${exhibit.slug}`}
                  className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#22D3EE]"
                >
                  <Box className="h-3.5 w-3.5" /> 3D Room
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
