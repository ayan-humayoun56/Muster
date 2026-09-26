import type { MetadataRoute } from "next";

/**
 * Crawl policy for the public site.
 *
 * The marketing site is indexable. Any future authenticated application area
 * must be added here as `disallow` when it exists, so private routes are never
 * indexed by accident.
 */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${base}/sitemap.xml`,
  };
}
