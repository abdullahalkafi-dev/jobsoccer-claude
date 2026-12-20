import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://jobsoccer.com").replace(/\/$/, "");

/** Public pages may be indexed; account pages, messages and sign-in flows may not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/profile", "/messages", "/notification", "/my-network", "/signin", "/signup", "/create-profile", "/forgot-password", "/create-new-password", "/email-verification", "/success-message", "/api"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
