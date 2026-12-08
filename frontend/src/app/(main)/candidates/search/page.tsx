"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { UnifiedSearch } from "@/components/search/UnifiedSearch";
import { Pager } from "@/components/search/Pager";
import { usePageOfSearch } from "@/hooks/usePageOfSearch";
import CandidateCard from "@/components/cards/CandidateCard";
import { useGetCandidatesQuery } from "@/redux/features/candidate/candidateApi";
import { ICandidate } from "@/types/user";
import { CardSkeleton } from "@/components/skeleton/CardSkeleton";
import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOptionLabel } from "@/i18n/options";

function CandidateSearchPageContent() {
  const t = useTranslations("candidates.search");
  const label = useOptionLabel();
  const searchParams = useSearchParams();

  // The filters are the URL, so the first request already has them
  const filters: Record<string, string> = {};
  for (const key of ["searchTerm", "role", "country"]) {
    const value = searchParams.get(key);
    if (value) filters[key] = value;
  }

  const [page, setPage] = usePageOfSearch(searchParams.toString());
  const { currentData: candidatesData, isFetching } = useGetCandidatesQuery({
    ...filters,
    page: String(page),
    limit: "12",
  });
  const isLoading = isFetching && !candidatesData;

  const candidates = candidatesData?.data || [];
  const totalCandidates = candidatesData?.meta?.total ?? candidates.length;
  const totalPages = candidatesData?.meta?.totalPage ?? 1;

  return (
    <div>
      {/* Search Section */}
      <div className="bg-[#F7F6F2]">
        <UnifiedSearch
          key={searchParams.toString()}
          defaultType="candidates"
          defaultTerm={filters.searchTerm}
          defaultCountry={filters.country}
        />
      </div>

      {/* Results Section */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Results Header */}
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-green-500 shrink-0" />
            <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-gray-900">
              {t("results")}
            </h2>
          </div>
          {!isLoading && (
            <div className="text-sm text-gray-600">
              {t.rich("found", {
                count: totalCandidates,
                green: (chunks) => (
                  <span className="font-semibold text-green-500">{chunks}</span>
                ),
              })}
            </div>
          )}
        </div>

        {/* Active Filters Display */}
        {(filters.searchTerm || filters.role || filters.country) && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-gray-700 mb-2 font-medium">
              {t("activeSearch")}
            </p>
            <div className="flex flex-wrap gap-2">
              {filters.searchTerm && (
                <span className="px-3 py-1 bg-white border border-green-300 text-green-700 rounded-full text-sm">
                  {t.rich("searchFilter", {
                    value: filters.searchTerm,
                    strong: (chunks) => <strong>{chunks}</strong>,
                  })}
                </span>
              )}
              {filters.role && (
                <span className="px-3 py-1 bg-white border border-green-300 text-green-700 rounded-full text-sm">
                  {t.rich("roleFilter", {
                    value: label("role", filters.role),
                    strong: (chunks) => <strong>{chunks}</strong>,
                  })}
                </span>
              )}
              {filters.country && (
                <span className="px-3 py-1 bg-white border border-green-300 text-green-700 rounded-full text-sm">
                  {t.rich("locationFilter", {
                    value: label("country", filters.country),
                    strong: (chunks) => <strong>{chunks}</strong>,
                  })}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Candidates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          {isLoading ? (
            <>
              {Array.from({ length: 8 }).map((_, index) => (
                <CardSkeleton key={index} />
              ))}
            </>
          ) : candidates.length > 0 ? (
            candidates.map((candidate: ICandidate) => (
              <CandidateCard key={candidate._id} candidate={candidate} />
            ))
          ) : (
            <div className="col-span-full py-12 sm:py-16">
              <div className="text-center">
                <Users className="w-12 h-12 sm:w-16 sm:h-16 text-gray-300 mx-auto mb-3 sm:mb-4" />
                <h3 className="text-lg sm:text-xl font-semibold text-gray-700 mb-2">
                  {t("noneTitle")}
                </h3>
                <p className="text-gray-500">
                  {t("noneHint")}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <Pager
            page={page}
            totalPages={totalPages}
            onChange={setPage}
            labels={{ previous: t("previous"), next: t("next"), pageOf: t("pageOf", { page, total: totalPages }) }}
          />
        )}
      </div>
    </div>
  );
}

export default function CandidateSearchPage() {
  const t = useTranslations("candidates.search");
  return (
    <Suspense fallback={<div>{t("loading")}</div>}>
      <CandidateSearchPageContent />
    </Suspense>
  );
}
