export const HOW_STEPS: Array<{ title: string; body: string; tags: string[] }> = [
  {
    title: "Sign each order",
    body: "Choose the amount to sell and the minimum to receive. A rebalance may need several orders.",
    tags: ["One signature per order"],
  },
  {
    title: "Wait for the round to close",
    body: "SAMA groups orders in a round. The public order record hides your buy token and minimum until settlement.",
    tags: ["Sealed orders"],
  },
  {
    title: "Find a match",
    body: "SAMA looks for opposite orders first, then checks whether three wallets can complete a trade together. One order can fill in several parts.",
    tags: ["Direct and three-way matches"],
  },
  {
    title: "Review the result",
    body: "Check how much traded and what remains. You can keep the rest or review a new quote and sign a separate swap if a route is available.",
    tags: ["Optional external swap"],
  },
];

export const PROGRAM_CHECKS: Array<[string, string]> = [
  ["Price", "Every fill within 1.0% of the reference price"],
  ["Your minimum", "Each fill must meet the minimum for its share of the order"],
  ["Settlement", "All transfers in a ring succeed together. Other rings settle separately."],
  ["Leftovers", "The unmatched amount stays in your wallet"],
];

export const OPEN_QUESTIONS: Array<[string, string]> = [
  ["Front-running", "Resolvers seeing orders before others"],
  ["Fake rings", "Made-up matches to collect fees"],
  ["Ignored orders", "Small orders nobody bothers to match"],
  ["Thin pay", "Too little volume to fund resolvers"],
];
