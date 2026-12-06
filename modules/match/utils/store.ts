import type { MatchRun, MatchSpec, Result, RunState } from "@/modules/match/types/match";

export type MatchSnapshot = {
  run: MatchRun | null;
  /** Live state while the round is running. */
  state: RunState | null;
  /** Set once the round has finished. */
  result: Result | null;
  /** The person has opened or dismissed the finished result, so the call to action can go back to normal. */
  seen: boolean;
};

const IDLE: MatchSnapshot = { run: null, state: null, result: null, seen: false };

/**
 * Holds the one order that is matching. A round is driven by the batch the program closes and by the settle
 * transaction, both of which come from chain events. Until the program is deployed and the indexer reports them there
 * is nothing to hold, so the store stays idle and `start` refuses instead of simulating a match.
 */
export class MatchStore {
  private listeners = new Set<() => void>();

  constructor(private readonly onFinish: (result: Result, run: MatchRun) => void) {}

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  };

  getSnapshot = (): MatchSnapshot => IDLE;
  getServerSnapshot = (): MatchSnapshot => IDLE;

  start(_spec: MatchSpec, _opts: { retry?: boolean; round?: number } = {}): never {
    void this.onFinish;
    throw new Error("Matching runs on the SAMA program, which is not deployed on this cluster yet.");
  }

  clear() {}

  markSeen() {}

  get retrying() {
    return false;
  }
}
