import { onDelete, onGet, onPost, onPut } from "@/services/api";
import type { ThingApi, ThingFilter, ThingPayload } from "../types/template";

export const getListThing = (filter: ThingFilter, signal?: AbortSignal) =>
  onGet<ThingApi[]>("/things", {
    params: { search: filter.search, limit: filter.limit, cursor: filter.cursor },
    auth: true,
    signal,
  });

export const getDetailThing = (id: string, signal?: AbortSignal) =>
  onGet<ThingApi>(`/things/${encodeURIComponent(id)}`, { auth: true, signal });

/** `idempotencyKey` makes a retry after a flaky network harmless. */
export const postThing = (payload: ThingPayload, idempotencyKey: string) =>
  onPost<ThingApi>("/things", { payload, auth: true, idempotencyKey });

export const putThing = (id: string, payload: ThingPayload) =>
  onPut<ThingApi>(`/things/${encodeURIComponent(id)}`, { payload, auth: true });

export const deleteThing = (id: string) =>
  onDelete<void>(`/things/${encodeURIComponent(id)}`, { auth: true });
