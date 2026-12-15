import type { NewsArticle } from "../../indexer/types/indexer";

// Older indexers mix CoinGecko Learn guides into the feed and can keep an old response on error.
export function recentNews(items: NewsArticle[], now: number, maxDays = 7) {
  const windowMs = maxDays * 86_400_000;
  const seen = new Set<string>();
  const rows: NewsArticle[] = [];
  for (const item of items) {
    if (typeof item?.title !== "string" || !item.title.trim() || typeof item.posted_at !== "string") continue;
    const t = Date.parse(item.posted_at);
    if (!Number.isFinite(t) || t > now || now - t > windowMs) continue;
    let link: URL;
    try {
      link = new URL(item.url);
    } catch {
      continue;
    }
    if (
      link.protocol !== "https:" ||
      (/(^|\.)coingecko\.com$/i.test(link.hostname) && /\/learn\//i.test(link.pathname))
    )
      continue;
    rows.push({
      ...item,
      url: link.href,
      image: typeof item.image === "string" && item.image.startsWith("https://") ? item.image : null,
    });
  }
  return rows
    .sort((a, b) => Date.parse(b.posted_at) - Date.parse(a.posted_at))
    .filter((item) => {
      const keys = [item.title.trim().toLowerCase(), item.url.split("#")[0]!];
      if (keys.some((key) => seen.has(key))) return false;
      for (const key of keys) seen.add(key);
      return true;
    })
    .slice(0, 5);
}
