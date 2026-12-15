"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { Modal, useDismiss } from "@/components/ui/modal";
import { env } from "@/lib/env";
import { tokenLabel } from "@/modules/swap/utils/quote";
import { cx } from "@/utils/cx";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useCircles } from "@/modules/circles/hooks/useCircles";
import { searchApp, type AppHit } from "../utils/search";

const LABEL = "Search stocks, Circles or pages";

const RECENT_KEY = "sama:recent-search";
const loadRecent = (): AppHit[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.slice(0, 5) : [];
  } catch {
    return [];
  }
};
const saveRecent = (list: AppHit[]) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {}
};

const ACTIONS: AppHit[] = [
  {
    key: "act-swap",
    kind: "Page",
    title: "Swap",
    detail: "Trade one stock for another",
    href: "/swap",
    icon: "swap",
  },
  {
    key: "act-send",
    kind: "Page",
    title: "Send",
    detail: "Transfer to another wallet",
    href: "/send",
    icon: "withdraw",
  },
  {
    key: "act-receive",
    kind: "Page",
    title: "Receive",
    detail: "Show your address",
    href: "/receive",
    icon: "deposit",
  },
  {
    key: "act-circle",
    kind: "Page",
    title: "Create a Circle",
    detail: "Open a new pair for $1",
    href: "/circles",
    icon: "plus",
  },
  {
    key: "act-rebalance",
    kind: "Page",
    title: "Rebalance",
    detail: "Move toward your target",
    href: "/rebalance",
    icon: "rebalance",
  },
  ...(env.cluster === "devnet"
    ? [
        {
          key: "act-faucet",
          kind: "Page" as const,
          title: "Faucet",
          detail: "Free test tokens",
          href: "/faucet",
          icon: "water" as IconName,
        },
      ]
    : []),
];

/** Search button in the top bar. Click it or press / to open the search window. */
export function TopbarSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label={LABEL}
        aria-keyshortcuts="/"
        onClick={() => setOpen(true)}
        className="flex h-10 w-full items-center gap-2 rounded-xl border border-transparent bg-field px-3 text-left text-sm text-t3 transition-colors hover:border-bd"
      >
        <Icon name="search" size={18} />
        <span className="flex-1 truncate">{LABEL}</span>
        <kbd className="grid size-6 place-items-center rounded-md border border-bd bg-s1 font-mono text-xs text-t2">
          /
        </kbd>
      </button>
      {open && (
        <Modal wide onClose={() => setOpen(false)}>
          <SearchPanel />
        </Modal>
      )}
    </>
  );
}

/** Stocks, Circles and pages. Arrows move, Enter opens, Escape closes. */
function SearchPanel() {
  const router = useRouter();
  const dismiss = useDismiss();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<AppHit[]>(loadRecent);
  const { assets } = useAssets();
  const { circles } = useCircles();
  const stocks = assets.filter((a) => a.kind === "stock");
  const searching = q.trim().length > 0;
  const suggested: AppHit[] = [
    ...stocks.slice(0, 4).map((s): AppHit => ({
      key: `s-${s.symbol}`,
      kind: "Stock",
      title: `${tokenLabel(s.symbol)} · ${s.name}`,
      detail: "Stock",
      href: `/markets/${s.symbol}`,
      symbols: [s.symbol],
    })),
    ...circles.slice(0, 3).map((c): AppHit => ({
      key: `c-${c.id}`,
      kind: "Circle",
      title: `${tokenLabel(c.a)} ↔ ${tokenLabel(c.b)}`,
      detail: "Circle",
      href: `/circles/${c.id}`,
      symbols: [c.a, c.b],
    })),
  ];
  const fresh = suggested.filter((h) => !recent.some((r) => r.href === h.href));
  const hits = searching ? searchApp(q, stocks, circles) : [...recent, ...fresh, ...ACTIONS];

  const go = (href?: string) => {
    if (!href) return;
    const picked = hits.find((h) => h.href === href);
    if (picked && !picked.key.startsWith("act-"))
      saveRecent([picked, ...recent.filter((r) => r.href !== href)].slice(0, 5));
    dismiss();
    router.push(href);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (hits.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(hits[active]?.href);
    }
  };

  return (
    <div>
      <label className="flex h-12 w-full items-center gap-2.5 rounded-2xl bg-field px-3.5 text-t3">
        <Icon name="search" size={20} />
        <input
          autoFocus
          type="search"
          value={q}
          placeholder={LABEL}
          autoComplete="off"
          spellCheck={false}
          aria-label={LABEL}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
          className="h-full flex-1 bg-transparent text-[15px] text-t1 outline-none placeholder:text-t3"
        />
      </label>
      {searching ? (
        <div role="listbox" className="mt-3 flex max-h-[min(50vh,380px)] flex-col overflow-y-auto">
          {hits.length ? (
            hits.map((h, i) => (
              <Row
                key={h.key}
                h={h}
                on={i === active}
                onHover={() => setActive(i)}
                onPick={() => go(h.href)}
              />
            ))
          ) : (
            <p className="px-3 py-3 text-[13px] text-t3">
              Nothing matches “{q}”. Try a ticker like NVDA or a name like Tesla.
            </p>
          )}
        </div>
      ) : (
        <div className="relative mt-4">
          <div role="listbox" className="max-h-[min(44vh,340px)] overflow-y-auto pb-6">
            {recent.length > 0 && (
              <>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold tracking-wide text-t3 uppercase">Recent</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setRecent([]);
                      saveRecent([]);
                      setActive(0);
                    }}
                    className="text-xs font-medium text-t3 hover:text-t1"
                  >
                    Clear
                  </button>
                </div>
                <div className="mb-4 flex flex-col">
                  {recent.map((h, i) => (
                    <Row
                      key={h.key}
                      h={h}
                      on={i === active}
                      onHover={() => setActive(i)}
                      onPick={() => go(h.href)}
                    />
                  ))}
                </div>
              </>
            )}
            <h3 className="mb-1.5 px-1 text-xs font-semibold tracking-wide text-t3 uppercase">Suggested</h3>
            <div className="flex flex-col">
              {fresh.map((h, j) => {
                const i = recent.length + j;
                return (
                  <Row
                    key={h.key}
                    h={h}
                    on={i === active}
                    onHover={() => setActive(i)}
                    onPick={() => go(h.href)}
                  />
                );
              })}
            </div>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-s1 via-s1/70 to-transparent backdrop-blur-[3px] [mask-image:linear-gradient(to_top,black,transparent)]"
          />
        </div>
      )}
      {!searching && (
        <div role="listbox" className="mt-3">
          <div
            onWheel={(e) => {
              if (e.deltaY) e.currentTarget.scrollLeft += e.deltaY;
            }}
            className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {ACTIONS.map((h, j) => {
              const i = recent.length + fresh.length + j;
              return (
                <button
                  key={h.key}
                  ref={(el) => {
                    if (el && i === active) el.scrollIntoView({ block: "nearest", inline: "nearest" });
                  }}
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  title={h.detail}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(h.href)}
                  className={cx(
                    "flex h-9 shrink-0 items-center gap-2 rounded-full bg-s2 px-3 text-[13px] font-semibold transition",
                    i === active && "bg-hov",
                  )}
                >
                  {h.icon && <Icon name={h.icon} size={16} className="text-t2" />}
                  {h.title}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({
  h,
  on,
  onHover,
  onPick,
}: {
  h: AppHit;
  on: boolean;
  onHover: () => void;
  onPick: () => void;
}) {
  return (
    <button
      ref={(el) => {
        if (el && on) el.scrollIntoView({ block: "nearest" });
      }}
      type="button"
      role="option"
      aria-selected={on}
      onMouseEnter={onHover}
      onClick={onPick}
      className={cx(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
        on && "bg-hov",
      )}
    >
      {h.symbols ? (
        <TokenStack symbols={h.symbols} size={28} overlap="-ml-2" ring="ring-s1" />
      ) : (
        <span className="grid size-8 place-items-center rounded-full bg-s2 text-t2">
          {h.icon && <Icon name={h.icon} size={16} />}
        </span>
      )}
      <b className="flex-1 truncate text-sm font-semibold">{h.title}</b>
      <em className="text-xs text-t3 not-italic">{h.kind}</em>
    </button>
  );
}
