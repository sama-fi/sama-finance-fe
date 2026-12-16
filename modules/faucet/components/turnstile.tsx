"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
const tw = (): TurnstileApi | undefined => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | null = null;

/** Loads Cloudflare's script once for the whole session. */
function loadTurnstile(): Promise<TurnstileApi> {
  const ready = tw();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => {
      const t = tw();
      if (t) resolve(t);
      else reject(new Error("Turnstile did not start"));
    };
    s.onerror = () => {
      loading = null;
      reject(new Error("Could not load the human check"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type TurnstileHandle = { reset: () => void };

/**
 * Cloudflare Turnstile widget. `onToken(null)` means the token expired or was used up, so the claim button must lock again.
 * Call `ref.current.reset()` after a claim: a token verifies only once.
 */
export function Turnstile({
  siteKey,
  onToken,
  onError,
  handle,
}: {
  siteKey: string;
  onToken: (token: string | null) => void;
  onError?: (message: string) => void;
  handle?: Ref<TurnstileHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);
  const cb = useRef({ onToken, onError });
  cb.current = { onToken, onError };

  useImperativeHandle(
    handle,
    () => ({
      reset: () => {
        cb.current.onToken(null);
        if (id.current) tw()?.reset(id.current);
      },
    }),
    [],
  );

  useEffect(() => {
    let gone = false;
    loadTurnstile()
      .then((t) => {
        if (gone || !box.current) return;
        id.current = t.render(box.current, {
          sitekey: siteKey,
          theme: "auto",
          callback: (token: string) => cb.current.onToken(token),
          "expired-callback": () => cb.current.onToken(null),
          "timeout-callback": () => cb.current.onToken(null),
          "error-callback": () => {
            cb.current.onToken(null);
            cb.current.onError?.("The human check hit an error. Reload the page and try again.");
          },
        });
      })
      .catch((e: Error) => cb.current.onError?.(e.message));
    return () => {
      gone = true;
      if (id.current) tw()?.remove(id.current);
      id.current = undefined;
    };
  }, [siteKey]);

  return <div ref={box} className="min-h-16.25" />;
}
