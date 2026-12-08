export const searchTypes = ["all", "jobs", "candidates", "clubs"] as const;
export type TSearchType = (typeof searchTypes)[number];

const PATHS: Record<TSearchType, string> = {
  all: "/search",
  jobs: "/jobs",
  candidates: "/candidates/search",
  clubs: "/employers/search",
};

/** The query the search pages share; empty values are left out. */
export const searchParamsFor = (term?: string | null, country?: string | null): Record<string, string> => ({
  ...(term?.trim() ? { searchTerm: term.trim() } : {}),
  ...(country ? { country } : {}),
});

export const searchHref = (type: TSearchType, term?: string | null, country?: string | null): string => {
  const query = new URLSearchParams(searchParamsFor(term, country)).toString();
  return query ? `${PATHS[type]}?${query}` : PATHS[type];
};
