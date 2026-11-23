import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/guide/guide-page";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/home", "/trips", "/map", "/account", "/onboarding", "/share/", "/verify", "/forgot", "/auth/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
