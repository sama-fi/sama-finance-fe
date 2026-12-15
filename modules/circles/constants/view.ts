import type { CircleSort, CircleStatus } from "../types/circles";

export const STATUS_LABEL: Record<CircleStatus, string> = { busy: "Busy", steady: "Steady", quiet: "Quiet" };

export const SORTS: Array<{ value: CircleSort; label: string }> = [
  { value: "matched", label: "Most matched" },
  { value: "people", label: "Most people" },
  { value: "saved", label: "Most saved" },
  { value: "latest", label: "Latest match" },
];

/** The three steps shown on a Circle page. */
export const HOW_MATCHING_WORKS: Array<{ title: string; body: string }> = [
  { title: "You sign once", body: "Your swap waits in this circle for up to 5 minutes." },
  {
    title: "Matched when the round closes",
    body: "Orders stay sealed until the round closes. Then SAMA matches people going the other way, including rings of 3 or more stocks, at the reference price.",
  },
  {
    title: "The rest stays yours",
    body: "An order that is not matched expires and nothing is traded. You can then swap the rest yourself, never below the minimum you set.",
  },
];
