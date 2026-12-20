import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

/** The tab and search-engine title of a job is its title; if the job cannot be read, the general jobs title is used. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("pages");
  const fallback = { title: t("jobsPage.metaTitle") };
  try {
    const { id } = await params;
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/v1/job/${encodeURIComponent(id)}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return fallback;
    const job = (await res.json())?.data;
    return job?.jobTitle ? { title: `${job.jobTitle} | Jobsoccer` } : fallback;
  } catch {
    return fallback;
  }
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
