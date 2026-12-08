"use client";

import type React from "react";
import { useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { CountrySelect } from "./CountrySelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { useGetPopularSearchQuery } from "@/redux/features/job/jobApi";
import { searchHref, searchTypes, TSearchType } from "@/utils/searchLinks";

const MAX_POPULAR = 5;

/** The most searched words of the three lists, taking turns, without repeats. */
const mergePopular = (lists: string[][]): string[] => {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const turns = Array.from({ length: longest }, (_, i) => lists.map((list) => list[i])).flat();
  return [...new Set(turns.filter(Boolean))].slice(0, MAX_POPULAR);
};

type UnifiedSearchProps = {
  defaultTerm?: string;
  defaultType?: TSearchType;
  defaultCountry?: string;
};

/** One search bar for jobs, candidates and clubs. */
export function UnifiedSearch({
  defaultTerm = "",
  defaultType = "all",
  defaultCountry = "",
}: UnifiedSearchProps) {
  const t = useTranslations("jobs.search");
  const [searchTerm, setSearchTerm] = useState(defaultTerm);
  const [type, setType] = useState<TSearchType>(defaultType);
  const [country, setCountry] = useState(defaultCountry);
  const router = useRouter();

  const { data: popularSearchData } = useGetPopularSearchQuery(undefined);
  const popularSearches = mergePopular([
    popularSearchData?.data?.candidates || [],
    popularSearchData?.data?.employers || [],
    popularSearchData?.data?.jobs || [],
  ]);

  const handleSearch = () => router.push(searchHref(type, searchTerm, country));

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  // A popular word is searched everywhere, since it may come from any of the three lists
  const handlePopularSearch = (search: string) => {
    setSearchTerm(search);
    setType("all");
    router.push(searchHref("all", search));
  };

  return (
    <div className="bg-[#F7F6F2] px-4 py-8">
      {/* Main Search Container */}
      <div className="container mx-auto pb-4 flex items-center justify-center">
        <div className="w-full xl:w-auto max-w-3xl lg:max-w-5xl xl:max-w-none flex flex-col p-2 md:flex-row md:flex-wrap lg:flex-nowrap gap-2 items-center justify-center rounded-2xl border border-gray-100 bg-white">
          {/* Search Input */}
          <div className="relative w-full md:basis-full lg:flex-[2] lg:min-w-0 xl:flex-none xl:w-80 border md:border-none rounded-lg">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder={t("everything")}
              aria-label={t("everything")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyPress={handleKeyPress}
              className="pl-12 h-12 border-none shadow-none bg-transparent text-gray-700 placeholder:text-gray-400 focus-visible:ring-0"
            />
          </div>

          {/* What to search */}
          <Select value={type} onValueChange={(value) => setType(value as TSearchType)}>
            <SelectTrigger className="w-full md:flex-1 md:min-w-40 lg:flex-none lg:w-40 lg:min-w-0 xl:w-48 border py-6 md:py-0  md:border-none shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {searchTypes.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`type.${value}`)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          {/* Location */}
          <div className="w-full md:flex-1 md:min-w-52 lg:min-w-0 xl:flex-none xl:w-64 [&>div]:w-full">
            <CountrySelect value={country} onChange={setCountry} />
          </div>

          {/* Search Button */}
          <Button
            onClick={handleSearch}
            className="h-12 w-full md:w-52 lg:w-36 xl:w-52 whitespace-normal bg-yellow-300 hover:scale-105 transition-transform duration-200 rounded-xl font-medium"
          >
            <Search className="w-4 h-4 mr-1" />
            {t("search")}
          </Button>
        </div>
      </div>

      {/* Popular Searches */}
      {popularSearches.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-4 w-full">
          <span className="text-gray-600 font-medium">{t("popular")}</span>
          <div className="flex flex-wrap gap-2">
            {popularSearches.map((search) => (
              <button
                key={search}
                onClick={() => handlePopularSearch(search)}
                className={`px-4 py-1 border rounded-full text-sm transition-colors capitalize ${
                  defaultTerm.toLowerCase() === search
                    ? "bg-[#5D4E37] text-white hover:bg-[#6B5B3A]"
                    : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                }`}
              >
                {search}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
