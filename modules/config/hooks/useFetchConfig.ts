import { useQuery } from "@tanstack/react-query";
import { getConfig } from "../utils/api";

export const CONFIG_QUERY_KEY = { PUBLIC: "public-config" } as const;

export const useFetchConfig = () =>
  useQuery({
    queryKey: [CONFIG_QUERY_KEY.PUBLIC],
    queryFn: ({ signal }) => getConfig(signal),
    select: (res) => res.data,
    staleTime: 5 * 60_000,
  });
