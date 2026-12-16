"use client";

import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { cx } from "@/utils/cx";
import type { SearchHit } from "../types/explorer";
import { useSession } from "@/components/wallet/session-context";
import { useAssets } from "@/modules/assets/components/assets-provider";
import { useCircles } from "@/modules/circles/hooks/useCircles";
import { useServerSearch } from "../hooks/useExplorer";
import { buildHits } from "../utils/search";

const TRY = [
  { label: "NVDAx", value: "NVDAx" },
  { label: "TSLAx", value: "TSLAx" },
  { label: "Your wallet", value: "you" },
];

/** Search by signature, round, wallet, Circle or token. Suggestions open under the field; arrows move, Enter opens. */
export function ExplorerSearch({ big }: { big?: boolean }) {
  const { address: me } = useSession();
  const { assets } = useAssets();
  const { circles } = useCircles();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const server = useServerSearch(q);
  const hits: SearchHit[] = buildHits(
    q,
    server.data,
    assets.filter((a) => a.kind === "stock"),
    circles,
    me,
  );

  const go = (hit?: SearchHit) => {
    if (!hit) return;
    setOpen(false);
    router.push(hit.href);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (hits.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(hits[active] ?? hits[0]);
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label
        className={cx(
          "flex items-center gap-2.5 rounded-2xl bg-field px-4 text-t3 focus-within:ring-2 focus-within:ring-ac",
          big ? "h-14" : "h-11",
        )}
      >
        <Icon name="search" size={20} />
        <input
          type="search"
          value={q}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search by transaction, round, wallet, Circle or token"
          aria-label="Search the explorer"
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className="w-full bg-transparent text-[15px] text-t1 outline-none placeholder:text-t3"
        />
      </label>
      {open && (
        <div
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-bd bg-s1 p-1.5 shadow-lg"
        >
          {!q.trim() ? (
            <div className="px-3 py-2.5">
              <div className="mb-2 text-xs font-medium text-t3">Try</div>
              <div className="flex flex-wrap gap-2">
                {TRY.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => {
                      setQ(t.value);
                      setActive(0);
                    }}
                    className="rounded-full bg-s2 px-3 py-1 text-[13px] font-medium transition hover:bg-hov"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          ) : hits.length ? (
            hits.map((h, i) => (
              <button
                key={h.href + h.title}
                type="button"
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(h)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition",
                  i === active && "bg-hov",
                )}
              >
                {h.symbols ? (
                  <TokenStack symbols={h.symbols} size={24} overlap="-ml-2" ring="ring-s1" />
                ) : (
                  <span className="grid size-7 place-items-center rounded-full bg-s2 text-t2">
                    <Icon
                      name={h.type === "Round" ? "blocks" : h.type === "Wallet" ? "wallet" : "route"}
                      size={16}
                    />
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <b className={cx("truncate text-sm font-semibold", h.mono && "font-mono text-[13px]")}>
                    {h.title}
                  </b>
                  <small className="truncate text-xs text-t3">{h.detail}</small>
                </span>
                <em className="text-xs text-t3 not-italic">{h.type}</em>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-[13px] text-t3">
              Nothing matches “{q}”. Try a transaction ID, a round number, a wallet address or a token like
              NVDAx.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
