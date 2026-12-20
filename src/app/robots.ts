import type { MetadataRoute } from "next";

const SITE_URL = "https://pointku.my.id";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo", "/leaderboard", "/panduan", "/kebijakan"],
        disallow: [
          "/api/",
          "/juri",
          "/events/",
          "/dashboard/",
          "/rekap/",
          "/tiket/",
          "/login",
          "/register",
          "/onboarding/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
