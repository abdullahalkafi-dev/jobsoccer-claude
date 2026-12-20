import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://jobsoccer.com").replace(/\/$/, "");

const PUBLIC_PAGES = ["", "/jobs", "/candidates", "/employers", "/about", "/contact", "/faq", "/privacy", "/terms", "/upgrade"];

/** Public pages plus the active jobs. If the job list cannot be read, the sitemap still lists the pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = PUBLIC_PAGES.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/jobs" || path === "" ? "daily" : "monthly",
  }));

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/v1/job?limit=50&page=1`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return pages;
    const jobs: { _id: string; updatedAt?: string }[] = (await res.json())?.data ?? [];
    return [
      ...pages,
      ...jobs.map((job) => ({
        url: `${SITE_URL}/jobs/${job._id}`,
        lastModified: job.updatedAt ? new Date(job.updatedAt) : undefined,
        changeFrequency: "weekly" as const,
      })),
    ];
  } catch {
    return pages;
  }
}
