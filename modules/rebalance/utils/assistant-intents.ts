/**
 * What the person asked the assistant, when it is a lookup the app can answer from its own data. These run without the
 * AI, so the figures on screen come from the indexer and CoinGecko prices and can never be invented by a model.
 */
export type AssistantIntent =
  | { kind: "circles" | "news"; symbol: string | null }
  | { kind: "price" | "gauge"; symbol: string | null };

type Known = { symbol: string; label: string; name: string };

const CIRCLE = /\bcircles?\b/;
const CIRCLE_ASK =
  /\b(top|best|biggest|busiest|popular|trending|hot|find|search|list|show|see|teratas|terbaik|terbesar|populer|ramai|cari|daftar|lihat|tampilkan|tunjukkan)\b/;
const NEWS_ASK = /\b(news|headlines?|berita|kabar|info terbaru)\b/;
const GAUGE_ASK =
  /\b(indicators?|indikator|rating|gauge|speedometer|signals?|sinyal|rsi|technicals?|teknikal|trend|tren)\b/;
const PRICE_ASK = /\b(price|prices|harga|chart|grafik|kurs|quote|pair|pairs|berapa|how much)\b/;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words of a request that are never part of a token name, so they cannot be mistaken for the start of one. */
const STOP = new Set([
  "the","for","and","how","can","you","what","who","are","show","see","find","list","top","best","price","prices",
  "harga","chart","grafik","kurs","quote","pair","pairs","berapa","much","circle","circles","cari","lihat","daftar",
  "dan","yang","untuk","saya","ini","itu","apa","ada","tolong","sekarang","today","now","give","tell","about",
]);

const aliases = (a: Known) =>
  [a.symbol, a.label, a.name.split(/\s+/)[0] ?? ""].map((w) => w.toLowerCase()).filter((w) => w.length >= 3);

/**
 * The asset a sentence names. A whole word wins: symbol ("NVDAX"), app label ("NVDAx") or the first word of the name
 * ("Nvidia"). Failing that, a start of one ("nvd", "nvda", "tesl") counts when it points at exactly one asset.
 */
export function mentionedAsset(text: string, assets: Known[]): string | null {
  const lower = text.toLowerCase();
  for (const a of assets) {
    if (aliases(a).some((w) => new RegExp(`(^|[^a-z0-9])${escape(w)}($|[^a-z0-9])`).test(lower))) return a.symbol;
  }
  const words = (lower.match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !STOP.has(w));
  for (const w of words) {
    const hits = assets.filter((a) => aliases(a).some((al) => al.startsWith(w)));
    if (hits.length === 1) return hits[0]!.symbol;
  }
  return null;
}

export function parseIntent(text: string, assets: Known[]): AssistantIntent | null {
  const lower = text.toLowerCase();
  const symbol = mentionedAsset(text, assets);
  if (NEWS_ASK.test(lower)) return { kind: "news", symbol };
  if (GAUGE_ASK.test(lower)) return { kind: "gauge", symbol };
  if (CIRCLE.test(lower) && CIRCLE_ASK.test(lower)) return { kind: "circles", symbol };
  if (PRICE_ASK.test(lower)) return { kind: "price", symbol };
  return null;
}
