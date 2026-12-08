import { useState } from "react";

/** Page number of a result list; a different search starts again at page 1. */
export function usePageOfSearch(searchKey: string) {
  const [state, setState] = useState({ searchKey, page: 1 });
  const page = state.searchKey === searchKey ? state.page : 1;
  const setPage = (next: number) => setState({ searchKey, page: next });
  return [page, setPage] as const;
}
