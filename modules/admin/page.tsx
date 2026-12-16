"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatGrid } from "@/components/ui/stat-grid";
import { money, shortAddress } from "@/lib/format";
import { addressUrl } from "@/lib/solana";
import { useFetchStats } from "@/modules/indexer/hooks/useIndexer";
import { useBotStatus, useControlBots } from "./hooks/useBots";
import { ResolverPresets } from "./components/resolver-presets";
import { PoolSyncCard } from "./components/pool-sync-card";
import { adminToken } from "./utils/api";
import type { BotSettings, ResolveStatus } from "./types/admin";

const FIELDS: Array<{ key: keyof BotSettings; label: string; hint: string; step?: number }> = [
  { key: "counterAgents", label: "Resolver agents", hint: "0 to 40 wallets available for the next round." },
  { key: "windowS", label: "Round window (s)", hint: "30 to 300, a round is always open for users" },
  {
    key: "coverPairs",
    label: "Also walk unmatched pairs",
    hint: "0 = only resolve user orders, 1 = also trade every pair not matched yet",
  },
  {
    key: "minRings",
    label: "Heartbeat rings per round (min)",
    hint: "1 to 8, keep low to push few transactions",
  },
  { key: "maxRings", label: "Heartbeat rings per round (max)", hint: "1 to 8" },
  { key: "minUsd", label: "Heartbeat size min (USD)", hint: "per wallet" },
  { key: "maxUsd", label: "Heartbeat size max (USD)", hint: "per wallet" },
  { key: "pauseMinS", label: "Pause between rounds, min (s)", hint: "0 to 600" },
  { key: "pauseMaxS", label: "Pause between rounds, max (s)", hint: "0 to 600" },
  { key: "agents", label: "Agents (trading wallets)", hint: "4 to 200, new wallets are created" },
  { key: "threeLegShare", label: "Heartbeat share of 3-wallet rings", hint: "0 to 1", step: 0.05 },
];

const STATUS_TONE: Record<ResolveStatus, "busy" | "steady" | "quiet" | "warn"> = {
  partial: "steady",
  unmatched: "quiet",
  settled: "busy",
  matching: "steady",
  received: "quiet",
  missed: "warn",
  rejected: "warn",
  failed: "warn",
};
const STATUS_LABEL: Record<ResolveStatus, string> = {
  partial: "Partial",
  unmatched: "Unmatched",
  settled: "Resolved",
  matching: "Matching",
  received: "Received",
  missed: "No open round",
  rejected: "Rejected",
  failed: "Failed",
};

function Login({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState("");
  return (
    <Card className="mx-auto my-10 max-w-110">
      <h1 className="text-xl font-semibold">Agent admin</h1>
      <p className="mt-1 mb-4 text-sm text-t2">
        Enter the admin token to control and monitor the SAMA agents.
      </p>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        type="password"
        placeholder="Admin token"
        className="mb-3 h-11 w-full rounded-xl bg-field px-4 outline-none"
      />
      <Button
        variant="primary"
        wide
        onClick={() => {
          adminToken.set(v.trim());
          onDone();
        }}
      >
        Open admin
      </Button>
    </Card>
  );
}

const age = (ms: number) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 90 ? `${s}s ago` : `${Math.round(s / 60)}m ago`;
};
const uptime = (s: number) => (s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

/** The `/admin` screen: run, pause and tune the devnet agents, and watch them. */
export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [draft, setDraft] = useState<Partial<BotSettings>>({});
  const [fundAmt, setFundAmt] = useState("2");
  const [rpcUrl, setRpcUrl] = useState("");
  useEffect(() => setAuthed(!!adminToken.get()), []);
  const q = useBotStatus(authed);
  const control = useControlBots();
  const idx = useFetchStats().data;
  const s = q.data;

  useEffect(() => {
    if (q.error && (q.error as { code?: number }).code === 401) {
      adminToken.set("");
      setAuthed(false);
    }
  }, [q.error]);

  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  if (!s)
    return (
      <Card className="mx-auto my-10 max-w-110">
        <p className="text-t2">{q.error ? (q.error as Error).message : "Connecting to the agents…"}</p>
      </Card>
    );

  const r = s.resolver;
  const low = s.balances.items.filter((w) => w.sol < 0.02);
  const pct = Math.min(100, Math.round((s.circles.covered / Math.max(1, s.circles.target)) * 100));
  const change = (k: keyof BotSettings, v: string) => setDraft({ ...draft, [k]: Number(v) });

  return (
    <div className="mx-auto flex w-full max-w-300 flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-[26px] font-semibold tracking-tight">
            <Icon name="robot" size={28} />
            Agent admin
          </h1>
          <p className="mt-1 text-sm text-t2">
            Devnet agents resolve and match user swaps and rebalances, and keep a light heartbeat so a round
            is always open. Up {uptime(s.uptime_s)} · program {shortAddress(s.program, 5, 5)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={s.paused ? "warn" : "busy"}>{s.paused ? "Paused" : "Running"}</Badge>
          <Button
            variant="primary"
            onClick={() => control.mutate({ action: s.paused ? "resume" : "pause" })}
            disabled={control.isPending}
          >
            {s.paused ? "Resume agents" : "Pause agents"}
          </Button>
          <Link href="/explorer" className="rounded-xl bg-s2 px-4 py-2 text-sm font-medium hover:bg-hov">
            Explorer
          </Link>
        </div>
      </div>

      <Card className="flex flex-col gap-4">
        <StatGrid
          stats={[
            { label: "User orders received", value: r.received.toLocaleString("en-US") },
            { label: "Resolved", value: r.settled.toLocaleString("en-US"), good: r.settled > 0 },
            {
              label: "Success rate",
              value: r.success_pct == null ? "none yet" : `${r.success_pct}%`,
              good: (r.success_pct ?? 0) >= 95,
            },
            { label: "Avg time to resolve", value: r.settled ? `${r.avg_latency_s} s` : "none yet" },
          ]}
        />
        <StatGrid
          stats={[
            { label: "Volume, all time", value: money(idx?.volume_usd ?? 0, 0) },
            { label: "Volume, 24h", value: money(idx?.volume_24h_usd ?? 0, 0) },
            { label: "Circles with matches", value: String(idx?.circles ?? 0) },
            { label: "Transactions", value: (idx?.txs ?? 0).toLocaleString("en-US") },
          ]}
        />
      </Card>

      <PoolSyncCard enabled={authed} />

      <Card>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Resolver</h2>
          <p className="text-sm text-t2">
            {r.pending} matching now · {r.partial ?? 0} partial · {r.unmatched ?? 0} unmatched · {r.failed}{" "}
            failed · {r.rejected} rejected · {r.missed} arrived with no open round · {r.counter_agents}{" "}
            resolver agents · {s.stats.rounds} rounds, {s.stats.rings} rings settled
          </p>
        </div>
        {r.config ? (
          <ResolverPresets
            key={r.config.revision}
            config={r.config}
            wallets={r.counter_agents}
            busy={control.isPending}
            error={control.variables?.action === "resolver-preset" ? control.error?.message : undefined}
            onApply={(request) => control.mutate(request)}
          />
        ) : (
          <p className="my-3 text-sm text-warn">Update the Devnet resolver service to enable presets.</p>
        )}
        {r.recent.length === 0 ? (
          <p className="mt-2 text-sm text-t2">
            No user order has reached the agents yet. When a user swaps or rebalances, each order shows up
            here with its result.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-150 text-left text-sm">
              <thead className="text-xs text-t3">
                <tr>
                  <th className="py-1.5 font-medium">When</th>
                  <th className="font-medium">Wallet</th>
                  <th className="font-medium">Pair</th>
                  <th className="font-medium">Round</th>
                  <th className="font-medium">Result</th>
                  <th className="text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody>
                {r.recent.map((x) => (
                  <tr key={`${x.at}-${x.owner}`} className="border-t border-bd align-top">
                    <td className="py-1.5 text-t2">{age(x.at)}</td>
                    <td className="font-mono text-[13px]">{x.owner ? shortAddress(x.owner, 5, 5) : "-"}</td>
                    <td>{x.pair || "-"}</td>
                    <td className="tabular-nums">{x.round ?? "-"}</td>
                    <td>
                      <Badge tone={STATUS_TONE[x.status]}>{STATUS_LABEL[x.status]}</Badge>
                      {x.reason && <span className="ml-2 text-xs text-t3">{x.reason}</span>}
                    </td>
                    <td className="text-right tabular-nums">
                      {x.status === "settled" ? `${(x.ms / 1000).toFixed(1)} s` : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
        <Card>
          <h2 className="text-lg font-semibold">Current round</h2>
          {s.batch ? (
            <p className="mt-2 text-sm text-t2">
              Round #{s.batch.no} · <b className="text-t1">{s.batch.phase}</b> · {s.batch.user_rings} user
              ring(s)
              {s.batch.phase === "open"
                ? ` · closes in ${Math.max(0, Math.round(s.batch.closes_at - Date.now() / 1000))} s`
                : ""}
            </p>
          ) : (
            <p className="mt-2 text-sm text-t2">No round yet.</p>
          )}
          <h3 className="mt-4 text-sm font-medium text-t2">Pairs matched so far</h3>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-s2">
            <div
              className="h-full bg-match"
              style={{ width: `${Math.max(pct, s.circles.covered > 0 ? 1 : 0)}%` }}
            />
          </div>
          <p className="mt-1.5 text-sm text-t2">
            {s.circles.covered} of {s.circles.target.toLocaleString("en-US")} possible pairs ({pct}%) · every
            one of the {s.tradable.length} tradable assets can be swapped with every other
          </p>
          {s.stats.lastRoundAt > 0 && (
            <p className="mt-1 text-xs text-t3">Last round settled {age(s.stats.lastRoundAt)}</p>
          )}
          {s.stats.lastError && <p className="mt-2 text-xs text-neg">Last error: {s.stats.lastError}</p>}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Settings</h2>
          <div className="grid grid-cols-2 gap-3 max-[600px]:grid-cols-1">
            {FIELDS.filter((f) => f.key in s.settings).map((f) => (
              <label key={f.key} className="flex flex-col gap-1 text-xs text-t3">
                {f.label}
                <input
                  type="number"
                  step={f.step ?? 1}
                  disabled={control.isPending}
                  value={String(draft[f.key] ?? s.settings[f.key] ?? "")}
                  onChange={(e) => change(f.key, e.target.value)}
                  className="h-10 rounded-xl bg-field px-3 text-sm text-t1 outline-none"
                />
                <span>{f.hint}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button
              variant="primary"
              onClick={() =>
                control.mutate({ action: "settings", settings: draft }, { onSuccess: () => setDraft({}) })
              }
              disabled={control.isPending || !Object.keys(draft).length}
            >
              Apply settings
            </Button>
            {control.variables?.action !== "resolver-preset" && control.isError && (
              <small className="text-neg">{(control.error as Error).message}</small>
            )}
            {control.variables?.action === "settings" && !Object.keys(draft).length && control.isSuccess && (
              <small className="text-pos">Applied</small>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
        <Card>
          <h2 className="text-lg font-semibold">Payer SOL</h2>
          <p className="mt-1 text-sm text-t2">
            Funding wallet pays every fee and tops up the agents. Send devnet SOL to this address, or add it
            here.
          </p>
          <p className="mt-2 break-all font-mono text-[13px]">{s.funding.admin}</p>
          <p className="mt-1 text-sm text-t2">
            Funding wallet <b className="text-t1">{s.balances.admin.toFixed(2)} SOL</b> · mint payer{" "}
            <b className="text-t1">{s.balances.payer.toFixed(2)} SOL</b>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={0.1}
              step={0.5}
              value={fundAmt}
              onChange={(e) => setFundAmt(e.target.value)}
              className="h-10 w-24 rounded-xl bg-field px-3 text-sm outline-none"
            />
            <Button
              variant="primary"
              disabled={control.isPending}
              onClick={() => control.mutate({ action: "fund", amount: Number(fundAmt), source: "airdrop" })}
            >
              Airdrop SOL
            </Button>
            <Button
              disabled={control.isPending}
              onClick={() => control.mutate({ action: "fund", amount: Number(fundAmt), source: "payer" })}
            >
              Move from mint payer
            </Button>
          </div>
          <p className="mt-2 text-xs text-t3">
            Devnet airdrops are often rate limited. If one is refused, send SOL to the address above.
          </p>
        </Card>
        <Card>
          <h2 className="text-lg font-semibold">RPC</h2>
          <p className="mt-1 text-sm text-t2">
            Agents and the app proxy use <b className="text-t1">{s.rpc.host}</b>. Switch to another Solana
            devnet endpoint without a restart.
          </p>
          <input
            value={rpcUrl}
            onChange={(e) => setRpcUrl(e.target.value)}
            placeholder="https://your-devnet-rpc…"
            className="mt-3 h-10 w-full rounded-xl bg-field px-3 text-sm outline-none"
          />
          <div className="mt-3 flex items-center gap-3">
            <Button
              variant="primary"
              disabled={control.isPending || !rpcUrl.trim()}
              onClick={() =>
                control.mutate({ action: "rpc", url: rpcUrl.trim() }, { onSuccess: () => setRpcUrl("") })
              }
            >
              Switch RPC
            </Button>
            <small className="text-t3">
              Checked against devnet before it is used. The URL is never shown again.
            </small>
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Wallets and SOL</h2>
          <button
            type="button"
            onClick={() => control.mutate({ action: "refresh" })}
            className="text-sm text-act"
          >
            Refresh balances
          </button>
        </div>
        <p className="mb-2 text-sm text-t2">
          Funding wallet (deployer):{" "}
          <b className={s.balances.admin < 1 ? "text-neg" : "text-t1"}>{s.balances.admin.toFixed(2)} SOL</b>
          {s.balances.admin < 0.4 && " · agents idle until it is topped up"} ·{" "}
          {low.length ? `${low.length} wallets under 0.02 SOL (auto top-up)` : "all wallets funded"}
        </p>
        <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-sm max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
          {s.balances.items.map((w) => (
            <a
              key={w.address}
              href={addressUrl(w.address)}
              target="_blank"
              rel="noreferrer"
              className="flex justify-between border-t border-bd py-1.5 hover:text-act"
            >
              <span className="font-mono text-[13px]">
                {shortAddress(w.address, 5, 5)} <span className="text-t3">{w.kind}</span>
              </span>
              <span className={w.sol < 0.02 ? "text-neg tabular-nums" : "tabular-nums"}>
                {w.sol.toFixed(3)}
              </span>
            </a>
          ))}
        </div>
      </Card>

      <Card>
        <h2 className="mb-2 text-lg font-semibold">Live log</h2>
        <pre className="max-h-80 overflow-auto rounded-xl bg-field p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-t2">
          {[...s.log].reverse().join("\n")}
        </pre>
      </Card>
      <div className="text-center">
        <button
          type="button"
          className="text-xs text-t3 hover:text-t1"
          onClick={() => {
            adminToken.set("");
            setAuthed(false);
          }}
        >
          Sign out of admin
        </button>
      </div>
    </div>
  );
}
