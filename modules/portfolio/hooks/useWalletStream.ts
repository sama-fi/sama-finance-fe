"use client";

import { address as toAddress, createSolanaRpcSubscriptions, type Address } from "@solana/kit";
import { useEffect, useRef } from "react";
import { rpcWsUrl } from "@/lib/env";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
] as const;
const OWNER_OFFSET = 32n;
const DEBOUNCE_MS = 800;
const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000];

/**
 * Pushes a refresh whenever the wallet's SOL balance or any of its token accounts changes on chain, over the
 * Solana RPC WebSocket. The 20 s poll in `useFetchWalletBalances` stays as the fallback when the socket is down.
 * Reconnects with backoff (1, 2, 4, 8 s, then up to 30 s).
 */
export function useWalletStream(owner: string | null, onChange: () => void): void {
  const handler = useRef(onChange);
  useEffect(() => {
    handler.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!owner) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ping = () => {
      clearTimeout(timer);
      timer = setTimeout(() => handler.current(), DEBOUNCE_MS);
    };

    const watch = async (
      open: (subs: ReturnType<typeof createSolanaRpcSubscriptions>) => Promise<AsyncIterable<unknown>>,
    ) => {
      let attempt = 0;
      while (!abort.signal.aborted) {
        try {
          const subs = createSolanaRpcSubscriptions(rpcWsUrl());
          const stream = await open(subs);
          for await (const _ of stream) {
            attempt = 0;
            ping();
          }
        } catch {
          if (abort.signal.aborted) return;
        }
        const wait = BACKOFF_MS[Math.min(attempt++, BACKOFF_MS.length - 1)]! * (0.8 + Math.random() * 0.4);
        await new Promise((r) => setTimeout(r, wait));
      }
    };

    const me: Address = toAddress(owner);
    void watch((s) =>
      s.accountNotifications(me, { commitment: "confirmed" }).subscribe({ abortSignal: abort.signal }),
    );
    for (const program of TOKEN_PROGRAMS) {
      void watch((s) =>
        s
          .programNotifications(toAddress(program), {
            commitment: "confirmed",
            encoding: "base64",
            filters: [{ memcmp: { offset: OWNER_OFFSET, bytes: owner as never, encoding: "base58" } }],
          })
          .subscribe({ abortSignal: abort.signal }),
      );
    }
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [owner]);
}
