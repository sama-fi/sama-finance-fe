import { useQuery } from "@tanstack/react-query";
import { toLiveAsset } from "../types/asset";
import { getListAsset } from "../utils/api";
import { ASSETS_QUERY_KEY } from "../utils/constant";

export const useFetchListAsset = (enabled = true) =>
  useQuery({
    queryKey: [ASSETS_QUERY_KEY.LIST],
    queryFn: ({ signal }) => getListAsset(signal),
    select: (res) => ({ assets: res.data.map(toLiveAsset), meta: res.meta }),
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
