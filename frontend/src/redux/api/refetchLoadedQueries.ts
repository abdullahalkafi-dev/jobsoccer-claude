import { store } from "@/redux/store";
import { baseApi } from "./baseApi";

type TCachedQuery = { endpointName?: string; originalArgs?: unknown; status?: string };
type TEndpoint = { initiate?: (args: unknown, options: { subscribe: boolean; forceRefetch: boolean }) => unknown };

/**
 * Asks the API again for every query already in the cache, with the current sign-in and language.
 * Used when the saved login is restored after a page load (the first requests went out as a visitor
 * and got the visitor view), after signing in, and after a language change (texts the API translates).
 * Requests still running are awaited first: RTK Query ignores a refetch while the same request runs.
 */
export const refetchLoadedQueries = async () => {
  const running = store.dispatch(baseApi.util.getRunningQueriesThunk()) as unknown as Promise<unknown>[];
  await Promise.allSettled(running);

  const queries = store.getState()[baseApi.reducerPath].queries as Record<string, TCachedQuery | undefined>;
  const endpoints = baseApi.endpoints as unknown as Record<string, TEndpoint>;
  for (const query of Object.values(queries)) {
    if (!query?.endpointName || query.status === "uninitialized") continue;
    const initiate = endpoints[query.endpointName]?.initiate;
    if (!initiate) continue;
    store.dispatch(initiate(query.originalArgs, { subscribe: false, forceRefetch: true }) as never);
  }
};
