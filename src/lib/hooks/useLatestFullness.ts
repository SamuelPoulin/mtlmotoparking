import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { isFresh } from "@/src/lib/fullness";

export type SpotFullness = {
  location_id: number;
  fullness: number;
  createdAt: string;
};

export const LATEST_FULLNESS_QUERY_KEY = ["latest-fullness"];

export function useLatestFullness(): Map<number, SpotFullness> {
  const { data } = useQuery<{ latest: SpotFullness[] }>({
    queryKey: LATEST_FULLNESS_QUERY_KEY,
    queryFn: async () => {
      const res = await fetch("/api/contributions/latest");
      if (!res.ok) throw new Error("Failed to fetch latest fullness");
      return res.json();
    },
    refetchInterval: 2 * 60 * 1000,
  });

  return useMemo(
    () =>
      new Map(
        (data?.latest ?? [])
          .filter((spot) => isFresh(spot.createdAt))
          .map((spot) => [spot.location_id, spot]),
      ),
    [data],
  );
}
