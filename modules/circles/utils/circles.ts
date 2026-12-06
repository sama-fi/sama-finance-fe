import type { Circle, CircleSort, CircleTab, ClosedMatch, SealedOrder } from "../types/circles";


export function sortCircles(list: Circle[], sort: CircleSort): Circle[] {
  const by: Record<CircleSort, (a: Circle, b: Circle) => number> = {
    matched: (a, b) => b.matchedUsd - a.matchedUsd,
    people: (a, b) => b.people - a.people,
    saved: (a, b) => b.savedPct - a.savedPct,
    latest: (a, b) => a.lastMinutes - b.lastMinutes,
  };
  return [...list].sort(by[sort]);
}

export const filterCircles = (list: Circle[], tab: CircleTab): Circle[] => (tab === "yours" ? list.filter((c) => c.mine) : list);

export const agoLong = (m: number): string => (m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`);
export const agoShort = (m: number): string => (m < 60 ? `${m} min` : `${Math.round(m / 60)} h`);

/** Orders waiting in a round, per side, and the last closed rounds: both come from `GET /v1/circles/{id}`, not served yet. */
export const sealedOrders = (_c: Circle): { a: SealedOrder[]; b: SealedOrder[] } => ({ a: [], b: [] });
export const closedMatches = (_c: Circle, _now: number): ClosedMatch[] => [];
export const activityBars = (_c: Circle): Array<{ height: number; on: boolean }> => [];

export const totals = (list: Circle[]) => ({ matched: list.reduce((s, c) => s + c.matchedUsd, 0), swaps: list.reduce((s, c) => s + c.swaps, 0) });
