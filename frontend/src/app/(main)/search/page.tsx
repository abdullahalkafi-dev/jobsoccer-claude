"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, SearchX } from "lucide-react";
import { UnifiedSearch } from "@/components/search/UnifiedSearch";
import { JobCard } from "@/components/cards/JobCard";
import CandidateCard from "@/components/cards/CandidateCard";
import { EmployerCard } from "@/components/cards/EmployerCard";
import { CardSkeleton } from "@/components/skeleton/CardSkeleton";
import { useGetJobsWithFiltersQuery } from "@/redux/features/job/jobApi";
import { useGetCandidatesQuery } from "@/redux/features/candidate/candidateApi";
import { useGetEmployersQuery } from "@/redux/features/employer/employerApi";
import { searchHref, searchParamsFor, TSearchType } from "@/utils/searchLinks";
import { TJob } from "@/types/job";
import { ICandidate, IEmployer } from "@/types/user";

// Four across on wide screens, two on tablets: never three plus a lone card
const FOUR = "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4";
const THREE = "grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4";

function Group({
  title,
  total,
  shown,
  href,
  seeAll,
  grid,
  children,
}: {
  title: string;
  total: number;
  shown: number;
  href: string;
  seeAll: string;
  grid: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-gray-900">
          {title} <span className="text-gray-400">({total})</span>
        </h2>
        {total > shown && (
          <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-medium text-green-600 hover:underline">
            {seeAll}
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      <div className={grid}>{children}</div>
    </section>
  );
}

function SearchResults() {
  const t = useTranslations("jobs.results");
  const searchParams = useSearchParams();
  const term = searchParams.get("searchTerm") ?? "";
  const country = searchParams.get("country") ?? "";
  const base = searchParamsFor(term, country);

  const jobs = useGetJobsWithFiltersQuery({ ...base, limit: "4" });
  const candidates = useGetCandidatesQuery({ ...base, limit: "3" });
  const clubs = useGetEmployersQuery({ ...base, limit: "3" });
  const queries = [jobs, candidates, clubs];

  // Only while this search has no results yet: a background refresh keeps the cards on screen
  const loading = queries.some((q) => q.isFetching && !q.currentData);
  const failed = queries.some((q) => q.isError);

  const jobList: TJob[] = jobs.currentData?.data ?? [];
  const candidateList: ICandidate[] = candidates.currentData?.data ?? [];
  const clubList: IEmployer[] = clubs.currentData?.data ?? [];
  const nothing = !jobList.length && !candidateList.length && !clubList.length;

  const group = (type: TSearchType, total: number | undefined, shown: number) => ({
    title: t(type),
    total: total ?? shown,
    shown,
    href: searchHref(type, term, country),
    seeAll: t("seeAll"),
  });

  return (
    <div>
      <div className="bg-[#F7F6F2]">
        <UnifiedSearch key={searchParams.toString()} defaultTerm={term} defaultCountry={country} />
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="mb-6 text-base text-gray-600 break-words">
          {term ? t("for", { value: term }) : t("title")}
        </h1>

        {loading ? (
          <div className={FOUR}>
            {Array.from({ length: 4 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : (
          <>
            {failed && <p className="mb-6 text-center text-red-600">{t("failed")}</p>}

            {jobList.length > 0 && (
              <Group {...group("jobs", jobs.currentData?.meta?.total, jobList.length)} grid={FOUR}>
                {jobList.map((job) => (
                  <JobCard key={job._id} job={job} />
                ))}
              </Group>
            )}

            {candidateList.length > 0 && (
              <Group {...group("candidates", candidates.currentData?.meta?.total, candidateList.length)} grid={THREE}>
                {candidateList.map((candidate) => (
                  <CandidateCard key={candidate._id} candidate={candidate} />
                ))}
              </Group>
            )}

            {clubList.length > 0 && (
              <Group {...group("clubs", clubs.currentData?.meta?.total, clubList.length)} grid={THREE}>
                {clubList.map((employer) => (
                  <EmployerCard key={employer._id} employer={employer} />
                ))}
              </Group>
            )}

            {nothing && !failed && (
              <div className="py-12 text-center">
                <SearchX className="mx-auto mb-3 h-12 w-12 text-gray-300" />
                <h2 className="mb-2 text-lg font-semibold text-gray-700">{t("noneTitle")}</h2>
                <p className="text-gray-500">{t("noneHint")}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  const t = useTranslations("jobs.list");
  return (
    <Suspense fallback={<div>{t("loading")}</div>}>
      <SearchResults />
    </Suspense>
  );
}
