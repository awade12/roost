import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../../../lib/api.ts";
import { apiError } from "../../../lib/api-error.ts";

const playerDataKey = (gameId: string) => ["player-data", gameId] as const;

/** How long the game keeps what players send. */
export function usePlayerData(gameId: string) {
  return useQuery({
    queryKey: playerDataKey(gameId),
    queryFn: async () => {
      const res = await adminApi.games[":gameId"]["player-data"].$get({ param: { gameId } });
      if (!res.ok) throw await apiError(res);
      return res.json();
    },
  });
}

/** What would be deleted right away with this setting. Asked fresh every time: people decide on these numbers. */
export function useRemovalPreview(gameId: string, days: number | null) {
  return useQuery({
    queryKey: [...playerDataKey(gameId), "preview", days],
    enabled: days !== null,
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const res = await adminApi.games[":gameId"]["player-data"].preview.$get({ param: { gameId }, query: { days: String(days) } });
      if (!res.ok) throw await apiError(res);
      return res.json();
    },
  });
}

export type RemovalPreview = NonNullable<ReturnType<typeof useRemovalPreview>["data"]>;

export function useSavePlayerData(gameId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (days: number | null) => {
      const res = await adminApi.games[":gameId"]["player-data"].$put({ param: { gameId }, json: { days } });
      if (!res.ok) throw await apiError(res);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playerDataKey(gameId) }),
  });
}
