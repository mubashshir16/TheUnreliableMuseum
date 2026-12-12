import type { MetadataRoute } from "next";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://the-unreliable-museum.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/explore", "/collections", "/museum"],
      disallow: [
        "/dashboard",
        "/create",
        "/profile",
        "/contribute",
        "/invite",
        "/auth",
        "/sign-in",
        "/api",
      ],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
