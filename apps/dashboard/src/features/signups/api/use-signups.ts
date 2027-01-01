import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../../../lib/api.ts";
import { apiError } from "../../../lib/api-error.ts";
import { keepWithin } from "../../../lib/query-client.ts";

/** `ready` is confirmed but not invited yet. */
export type SignupState = "all" | "confirmed" | "unconfirmed" | "ready" | "invited";
export type PhoneFilter = "all" | "iphone" | "android" | "none";
export type SignupFilters = { q: string; state: SignupState; phone: PhoneFilter };

export const NO_FILTERS: SignupFilters = { q: "", state: "all", phone: "all" };

const toQuery = ({ q, state, phone }: SignupFilters) => ({ state, phone, ...(q.trim() ? { q: q.trim() } : {}) });

type Cursor = { at: string; id: string } | null;

/** Newest first, 100 at a time, with how many match in all. */
export function useSignups(environmentId: string, filters: SignupFilters) {
  return useInfiniteQuery({
    queryKey: ["signups", environmentId, filters],
    enabled: Boolean(environmentId),
    initialPageParam: null as Cursor,
    placeholderData: keepWithin(environmentId),
    queryFn: async ({ pageParam }) => {
      const res = await adminApi.environments[":environmentId"].signups.$get({
        param: { environmentId },
        query: { ...toQuery(filters), ...(pageParam ? { afterAt: pageParam.at, afterId: pageParam.id } : {}) },
      });
      if (!res.ok) throw await apiError(res);
      return res.json();
    },
    getNextPageParam: (last) => last.next,
  });
}

export type Signup = NonNullable<ReturnType<typeof useSignups>["data"]>["pages"][number]["signups"][number];

export function useSetInvited(environmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (json: { ids: string[]; invited: boolean }) => {
      const res = await adminApi.environments[":environmentId"].signups.invited.$post({ param: { environmentId }, json });
      if (!res.ok) throw await apiError(res);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["signups", environmentId] }),
  });
}

export function useRemoveSignups(environmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await adminApi.environments[":environmentId"].signups.remove.$post({ param: { environmentId }, json: { ids } });
      if (!res.ok) throw await apiError(res);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["signups", environmentId] }),
  });
}

/** Saves everyone who matches as a spreadsheet file. Fetched rather than linked to, so a failure shows on the page. */
export function useDownloadSignups(environmentId: string, fileName: string) {
  return useMutation({
    mutationFn: async (filters: SignupFilters) => {
      const res = await adminApi.environments[":environmentId"].signups.export.$get({ param: { environmentId }, query: toQuery(filters) });
      if (!res.ok) throw await apiError(res);
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
}
