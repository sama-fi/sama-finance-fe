import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ThingPayload } from "../types/template";
import { postThing } from "../utils/api";
import { TEMPLATE_QUERY_KEY } from "../utils/constant";

export const useMutateTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ThingPayload) => postThing(payload, crypto.randomUUID()),
    onSuccess: () => qc.invalidateQueries({ queryKey: [TEMPLATE_QUERY_KEY.LIST] }),
  });
};
