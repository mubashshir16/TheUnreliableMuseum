import { Suspense } from "react";
import { Metadata } from "next";
import { EXHIBITIONS, getExhibitionBySlug } from "@/data/exhibitions";
import { ExhibitionDetailClient } from "@/components/exhibition/ExhibitionDetailClient";
import { LiveExhibitionClient } from "@/components/exhibition/LiveExhibitionClient";

export function generateStaticParams() {
  return EXHIBITIONS.map((exhibit) => ({
    slug: exhibit.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const exhibit = getExhibitionBySlug(slug);
  if (!exhibit) {
    return {
      title: "Exhibition",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: exhibit.title,
    description: exhibit.description,
    openGraph: {
      title: `${exhibit.title} — The Unreliable Museum`,
      description: exhibit.description,
      images: [exhibit.image],
    },
  };
}

async function ExhibitionLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;
  const demoExhibit = getExhibitionBySlug(slug);

  if (demoExhibit) {
    return <ExhibitionDetailClient exhibition={demoExhibit} />;
  }

  return <LiveExhibitionClient slug={slug} />;
}

export default function ExhibitionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070B14] pt-28 px-8">
          <div className="mx-auto max-w-[1400px] border border-[#F1F5F9]/10 bg-[#101827] p-10 font-mono text-xs uppercase tracking-[0.16em] text-[#94A3B8]">
            Loading Exhibition...
          </div>
        </div>
      }
    >
      <ExhibitionLoader paramsPromise={params} />
    </Suspense>
  );
}
