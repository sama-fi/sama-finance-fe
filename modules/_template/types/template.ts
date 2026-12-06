/** Wire shape of one record, exactly as `GET /v1/things` returns it. */
export type ThingApi = {
  id: string;
  name: string;
  amount: string;
  created_at: number;
};

/** What the screen uses. Convert once, here. */
export type Thing = { id: string; name: string; amount: number | null; createdAt: Date };

export type ThingFilter = { search?: string; limit?: number; cursor?: string };

export type ThingPayload = { name: string; amount: string };

export const toThing = (t: ThingApi): Thing => {
  const n = Number(t.amount);
  return { id: t.id, name: t.name, amount: Number.isFinite(n) ? n : null, createdAt: new Date(t.created_at) };
};
