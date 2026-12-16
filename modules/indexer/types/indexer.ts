/** Wire shapes of the SAMA devnet indexer (`/v1/idx/*`). Amounts are raw token atoms as decimal strings; USD figures are numbers. */
export type IdxStats = {
  cluster: string;
  program: string;
  synced_at: number;
  txs: number;
  rings: number;
  rings_24h: number;
  volume_usd: number;
  volume_24h_usd: number;
  fills_1m: number;
  new_wallets_24h: number;
  avg_round_gap_s: number;
  orders: number;
  wallets: number;
  rounds: number;
  circles: number;
};
export type IdxTx = {
  signature: string;
  ts: number;
  slot: number;
  ok: boolean;
  signer: string;
  bot: boolean;
  kinds: string[];
  round: number | null;
  fee_lamports: number;
};
export type IdxLeg = {
  owner: string;
  sell: string;
  buy: string;
  give: string;
  receive: string;
  usd: number;
  circle: string;
};
export type IdxTxDetail = IdxTx & {
  legs: IdxLeg[];
  orders: { order: string; owner: string; sell: string; sell_amount: string }[];
};
export type IdxRound = {
  batch_no: number;
  opens_at: number;
  closes_at: number;
  state: string;
  orders: number;
  rings: number;
  priced_at: number | null;
  open_sig: string;
  volume_usd: number;
};
export type IdxRoundDetail = IdxRound & {
  prices: { symbol: string; mint: string; price: number }[];
  rings: {
    batch_no: number;
    ring_index: number;
    ts: number;
    sig: string;
    legs: number;
    volume_usd: number;
    circles: string[];
  }[];
  orders: { order: string; owner: string; sell: string; sell_amount: string; status: string; sig: string }[];
};
/** Who made a Circle by paying the creation fee. Circles that opened by themselves from a first match have none. */
export type IdxCreator = { address: string; at: number; fee_sig: string; fee_usd: number };
export type IdxCircleFee = {
  enabled: boolean;
  fee_usd: number;
  treasury: string | null;
  symbol: string;
  mint: string | null;
  decimals: number;
};
export type FillSavings = {
  usd: number;
  quote_atoms: string;
  delta_atoms: string;
  buy_decimals: number;
  price_e8: string;
  at: number;
  slot: number;
  pools: string[];
};
export type IdxCircle = {
  saved_24h_usd?: number | null;
  compared_fills_24h?: number;
  id: string;
  creator?: IdxCreator | null;
  a: string;
  b: string;
  people: number;
  fills: number;
  rings: number;
  volume_usd: number;
  volume_24h_usd: number;
  fills_24h: number;
  last_at: number;
  first_at: number;
};
export type IdxCircleDetail = IdxCircle & {
  matches: {
    savings?: FillSavings | null;
    owner: string;
    bot: boolean;
    sig: string;
    ts: number;
    round: number;
    sell: string;
    buy: string;
    usd: number;
    give: string;
    receive: string;
  }[];
};
export type IdxAddress = {
  address: string;
  bot: boolean;
  txs: IdxTx[];
  orders: {
    order: string;
    round: number;
    sell: string;
    sell_amount: string;
    status: string;
    sig: string;
    ts: number;
  }[];
  fills: {
    round: number;
    sell: string;
    buy: string;
    give: string;
    receive: string;
    usd: number;
    circle: string;
    sig: string;
    ts: number;
  }[];
};
export type IdxActivity = {
  saved_usd?: number | null;
  order?: string;
  order_amount_ui?: number;
  id: string;
  sig: string;
  ts: number;
  kind: "match";
  sell: string;
  buy: string;
  sell_symbol: string;
  buy_symbol: string;
  give_ui: number;
  receive_ui: number;
  usd: number;
  round: number;
  circle: string;
};
export type IdxVolume = {
  hours: number;
  orders?: { mint: string; submitted_usd: number; matched_usd: number; fills: number }[];
  items: { symbol: string; mint: string; volume_usd: number; fills: number }[];
};
export type IdxChart = { days: number; series: Record<string, Array<[number, number]>>; thin?: string[] };
export type IdxOhlc = {
  days: number;
  series: Record<string, Array<[number, number, number, number, number]>>;
};
export type IdxPricebook = {
  hours: number;
  items: { round: number; ts: number; p: Record<string, number> }[];
};
export type IdxSol = {
  price: string | null;
  change_24h_pct: number;
  image: string | null;
  fetched_at: number;
};
export type IdxCoin = {
  symbol: string;
  name: string;
  last_updated?: string | null;
  categories: string[];
  homepage: string | null;
  market_cap_usd: number | null;
  volume_24h_usd: number | null;
  fdv_usd: number | null;
  circulating_supply: number | null;
  total_supply: number | null;
  high_24h: number | null;
  low_24h: number | null;
  ath_usd: number | null;
  ath_date: string | null;
  atl_usd: number | null;
  atl_date: string | null;
  change_7d_pct: number | null;
  change_30d_pct: number | null;
  change_1y_pct: number | null;
};
export type NewsArticle = {
  title: string;
  url: string;
  image: string | null;
  source: string | null;
  posted_at: string;
};
export type IdxNews = { items: NewsArticle[]; scope?: "token" | "market"; fetched_at?: number | null };
export type IdxPage<T> = { items: T[]; total: number };
