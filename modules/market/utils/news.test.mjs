import assert from "node:assert/strict";
import { recentNews } from "./news.ts";

const now = Date.parse("2026-12-14T17:00:00Z");
const day = 86_400_000;
const row = (title, age) => ({
  title,
  url: "https://example.org/" + title,
  posted_at: new Date(now - age).toISOString(),
});
const items = [
  row("archive", 112 * day),
  row("older", 143 * day),
  { ...row("guide", day), url: "https://www.coingecko.com/learn/guide" },
  { ...row("bad", day), posted_at: "invalid" },
  row("future", -60000),
  { ...row("unsafe", 0), url: "javascript:void(0)" },
  row("seven", 7 * day),
  row("new", day),
  row("new", 10),
  { ...row("duplicate", 20), url: "https://example.org/new#section" },
];
assert.deepEqual(
  recentNews(items, now).map((n) => n.title),
  ["new", "seven"],
);
assert.equal(recentNews(items, now)[0].posted_at, new Date(now - 10).toISOString());
assert.deepEqual(
  recentNews(items, now + 1).map((n) => n.title),
  ["new"],
);
assert.deepEqual(recentNews(items, now + 9 * day), []);
assert.equal(
  recentNews(
    Array.from({ length: 9 }, (_, i) => row(String(i), i)),
    now,
  ).length,
  5,
);

const tokenNews = [...items, row("corporate-action", 13 * day), row("outside-window", 31 * day)];
assert.deepEqual(
  recentNews(tokenNews, now, 30).map((n) => n.title),
  ["new", "seven", "corporate-action"],
);
