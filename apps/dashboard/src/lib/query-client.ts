import { QueryClient } from "@tanstack/react-query";

type WithKey = { queryKey: readonly unknown[] };

/**
 * For queries keyed [name, environmentId, …filters]: a new filter keeps the old result up while
 * the next one loads, but another game must never show the last game's players or numbers.
 */
export const keepWithin =
  (environmentId: string | null) =>
  <T>(previous: T | undefined, query: WithKey | undefined): T | undefined =>
    query?.queryKey[1] === environmentId ? previous : undefined;

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});
