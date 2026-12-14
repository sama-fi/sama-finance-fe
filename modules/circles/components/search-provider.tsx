"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/components/wallet/session-context";
import { useMatch } from "@/modules/match/components/match-provider";
import { useRebalanceReview } from "@/modules/rebalance/hooks/useRebalanceReview";
import { matchesPlan, type Candidate, type Interest } from "../utils/interest";

type Search = Interest & { token: string; expires: number; match: Candidate | null };
type SearchState = {
  search: Search | null;
  status: string;
  join: (value: Search) => void;
  stop: (reason?: string) => void;
};

const Context = createContext<SearchState | null>(null);
export function useCircleSearch() {
  const state = useContext(Context);
  if (!state) throw new Error("Missing CircleSearchProvider");
  return state;
}

export async function requestSearch(payload: object, timeout = 8000) {
  const res = await fetch("/api/circle-match", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new Error(res.status === 410 ? "Search expired. Run the analysis again." : "Circle search unavailable. Try again.");
  return res.json();
}

function leave(token: string) {
  void requestSearch({ action: "leave", token }).catch(() => {
    // The server removes disconnected participants after 30 seconds.
  });
}

export function swapLink(pair: Interest) {
  return "/swap?" + new URLSearchParams({ from: pair.from, to: pair.to, source: "circle" });
}

export function CircleSearchProvider({ children }: { children: ReactNode }) {
  const { address } = useSession();
  const { run, result } = useMatch();
  const [active, setActive] = useState<(Search & { owner: string }) | null>(null);
  const [status, setStatus] = useState("");
  const search = active && active.owner === address ? active : null;
  const token = active?.token;

  const stop = useCallback((reason = "") => {
    setActive(null);
    setStatus(reason);
  }, []);

  useEffect(() => {
    if (!token) return;
    return () => leave(token);
  }, [token]);

  useEffect(() => {
    if (token && (!search || (run && !result))) stop();
  }, [token, search, run, result, stop]);

  return (
    <Context.Provider value={{ search, status, stop, join(value) {
      if (address) {
        setStatus("");
        setActive({ ...value, owner: address });
      }
    } }}>
      {search && <Monitor key={search.token} search={search} update={setActive} end={stop} />}
      {children}
    </Context.Provider>
  );
}

type Active = Search & { owner: string };
function Monitor({ search, update, end }: {
  search: Active;
  update: (fn: (prev: Active | null) => Active | null) => void;
  end: (reason: string) => void;
}) {
  const { plan, due } = useRebalanceReview();
  const { token, expires } = search;
  const valid = due && matchesPlan(search, plan.orders);

  useEffect(() => {
    if (!valid) {
      end("Your plan changed. Review it before searching again.");
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        if (Date.now() >= expires) throw new Error();
        const { match } = await requestSearch({ action: "poll", token });
        if (cancelled) return;
        update(prev => prev?.token === token && prev.match?.id !== match?.id ? { ...prev, match } : prev);
        timer = setTimeout(poll, 5000);
      } catch {
        if (!cancelled) end("Search ended or connection lost. Run the analysis again.");
      }
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [valid, token, expires, update, end]);
  return null;
}
