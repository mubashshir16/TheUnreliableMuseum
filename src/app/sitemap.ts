import type { MetadataRoute } from "next";
import { EXHIBITIONS } from "@/data/exhibitions";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://the-unreliable-museum.vercel.app";
const STATIC_LAST_MODIFIED = "2026-12-12T00:00:00.000Z";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/explore`,
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/collections`,
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/museum`,
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  const sampleExhibitRoutes: MetadataRoute.Sitemap = EXHIBITIONS.map((ex) => ({
    url: `${BASE_URL}/exhibitions/${ex.slug}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...sampleExhibitRoutes];
}
