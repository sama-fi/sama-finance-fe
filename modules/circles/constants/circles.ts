import type { Circle } from "../types/circles";

export const circleId = (a: string, b: string): string => [a, b].sort().join("-").toLowerCase();

/** Circles are pairs with open orders. They come from the indexer (`GET /v1/circles`), which does not exist yet, so none are listed. */
export const CIRCLES: Circle[] = [];

export const CIRCLE_BY_ID: Record<string, Circle> = {};

export const circlesWith = (symbol: string): Circle[] => CIRCLES.filter((c) => c.a === symbol || c.b === symbol);

export const circleName = (c: Pick<Circle, "a" | "b">): string => `${c.a} · ${c.b}`;
