import type { Circle } from "../types/circles";

export const circleId = (a: string, b: string): string => [a, b].sort().join("-").toLowerCase();

export const circleName = (c: Pick<Circle, "a" | "b">): string => `${c.a} · ${c.b}`;
