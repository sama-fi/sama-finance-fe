import { useQuery } from "@tanstack/react-query";
import { toThing } from "../types/template";
import { getDetailThing } from "../utils/api";
import { TEMPLATE_QUERY_KEY } from "../utils/constant";

export const useFetchDetailTemplate = (id: string) =>
  useQuery({
    queryKey: [TEMPLATE_QUERY_KEY.DETAIL, id],
    queryFn: ({ signal }) => getDetailThing(id, signal),
    select: (res) => toThing(res.data),
    enabled: !!id,
  });
