import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toThing, type ThingFilter } from "../types/template";
import { getListThing } from "../utils/api";
import { TEMPLATE_QUERY_KEY } from "../utils/constant";

export const useFetchListTemplate = (initial: ThingFilter = { limit: 50 }) => {
  const [filter, setFilter] = useState<ThingFilter>(initial);
  const query = useQuery({
    queryKey: [TEMPLATE_QUERY_KEY.LIST, filter],
    queryFn: ({ signal }) => getListThing(filter, signal),
    select: (res) => ({ items: res.data.map(toThing), meta: res.meta }),
  });
  return { ...query, filter, setFilter };
};
