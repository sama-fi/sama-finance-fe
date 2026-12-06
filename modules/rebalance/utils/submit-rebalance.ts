import type { RebalancePlan } from "@/modules/portfolio/utils/plan";

/**
 * Signs the rebalance once for every trade. Live mode builds one `place_order` per leg with @sama/sdk and has the
 * wallet sign them together. The program is not deployed yet, so this fails loudly instead of pretending.
 */
export async function submitRebalance(_plan: RebalancePlan): Promise<void> {
  throw new Error("Placing orders needs the SAMA program, which is not deployed on this cluster yet.");
}
