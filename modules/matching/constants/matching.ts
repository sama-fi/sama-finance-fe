export const HOW_STEPS: Array<{ title: string; body: string; tags: string[] }> = [
  { title: "You sign one order", body: "Rotate from one stock to another, or rebalance to a target. You set the minimum you accept.", tags: ["1 signature"] },
  { title: "Sealed until the round closes", body: "Orders are collected into a short round and stay hidden until it closes, so nobody can trade ahead of them.", tags: ["round every 2 min"] },
  { title: "SAMA matches at a fair price", body: "When the round closes, SAMA's matcher pairs people going opposite ways, including rings across 3 or more stocks, at the reference price.", tags: ["CoinGecko reference"] },
  { title: "Checked, then settled", body: "A program on Solana checks every fill is within 1% of the reference price and meets each minimum, then settles the whole round at once.", tags: ["atomic on Solana"] },
];

export const PROGRAM_CHECKS: Array<[string, string]> = [
  ["Price", "Every fill within 1.0% of the reference price"],
  ["Your minimum", "You never get less than you set"],
  ["All or nothing", "The round settles at once, or not at all"],
  ["Leftovers", "Unmatched orders expire and trade nothing"],
  ["Saving", "Measured against a real Jupiter quote, see the Gap Monitor"],
];

export const OPEN_QUESTIONS: Array<[string, string]> = [
  ["Front-running", "Resolvers seeing orders before others"],
  ["Fake rings", "Made-up matches to collect fees"],
  ["Ignored orders", "Small orders nobody bothers to match"],
  ["Thin pay", "Too little volume to fund resolvers"],
];
