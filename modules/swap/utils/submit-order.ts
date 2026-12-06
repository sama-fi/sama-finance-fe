import type { Quote } from "@/modules/swap/types/swap";

export type SubmittedOrder = { id: string; signature: string | null };

/**
 * Places the order. Live mode builds `place_order` with @sama/sdk, has the wallet sign once, then posts the sealed
 * details to the API (PRD section 7.1). The program is not deployed yet, so this fails loudly instead of pretending.
 */
export async function submitOrder(_quote: Quote): Promise<SubmittedOrder> {
  throw new Error("Placing orders needs the SAMA program, which is not deployed on this cluster yet.");
}
