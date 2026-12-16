"use client";

import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { TokenStack } from "@/components/token/token-logo";
import { Modal, useDismiss } from "@/components/ui/modal";
import { IconButton } from "@/components/ui/button";
import { useToast } from "@/components/shell/toast-provider";
import { cx } from "@/utils/cx";
import { ShareArt } from "./share-art";

type Props = {
  a: string;
  b: string;
  name: string;
  stats: Array<[string, string]>;
  path: string;
  onClose: () => void;
};

const CHANNELS = [
  {
    label: "X",
    href: (url: string, text: string) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  },
  {
    label: "Telegram",
    href: (url: string, text: string) =>
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
  },
  {
    label: "WhatsApp",
    href: (url: string, text: string) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  },
] as const;

function Body({ a, b, name, stats, path }: Omit<Props, "onClose">) {
  const dismiss = useDismiss();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  const text = `${name} Circle on SAMA: swaps matched together, not against a pool.`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.show("Link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.show("Could not copy. Select the link and copy it by hand.", { error: true });
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Share this Circle</h2>
        <IconButton label="Close" onClick={dismiss}>
          <Icon name="close" />
        </IconButton>
      </div>

      {/* what people will see: the pair and its figures */}
      <div className="relative flex min-h-56 flex-col justify-between overflow-hidden rounded-3xl border border-white/10 p-5 text-white">
        <ShareArt />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-br from-black/35 via-transparent to-transparent"
        />
        <div className="relative flex items-center gap-3.5">
          <TokenStack symbols={[a, b]} size={44} overlap="-ml-3" ring="ring-black/25" />
          <div className="min-w-0">
            <b className="block truncate text-[19px] font-semibold tracking-tight">{name}</b>
            <small className="text-[13px] text-white/75">Circle on SAMA</small>
          </div>
        </div>
        <dl className="relative mt-8 grid grid-cols-2 gap-2">
          {stats.slice(0, 2).map(([k, v]) => (
            <div
              key={k}
              className="rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5 backdrop-blur-md"
            >
              <dt className="text-xs text-white/65">{k}</dt>
              <dd className="mt-0.5 text-[17px] font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* link and copy */}
      <div className="mt-4 flex items-center gap-2 rounded-2xl border border-bd bg-field p-1.5 pl-3.5">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Circle link"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-t2 outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className={cx(
            "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition active:scale-[.97]",
            copied
              ? "bg-[color-mix(in_srgb,var(--pos)_16%,transparent)] text-pos"
              : "bg-ac text-acink hover:opacity-90",
          )}
        >
          <Icon name={copied ? "check" : "copy"} size={16} />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      {/* where to send it */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {CHANNELS.map((c) => (
          <a
            key={c.label}
            href={c.href(url, text)}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center justify-center rounded-2xl bg-s2 text-sm font-semibold transition hover:bg-hov active:scale-[.97]"
          >
            {c.label}
          </a>
        ))}
      </div>
      {canShare && (
        <button
          type="button"
          onClick={() => navigator.share({ title: name, text, url }).catch(() => {})}
          className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-bd text-sm font-semibold text-t2 transition hover:bg-hov hover:text-t1 active:scale-[.98]"
        >
          <Icon name="external" size={16} />
          More options
        </button>
      )}
    </>
  );
}

/** Rounded share sheet for a Circle: a preview of the pair, the link with a copy button, and X, Telegram and WhatsApp. */
export function ShareCircleModal({ onClose, ...rest }: Props) {
  return (
    <Modal onClose={onClose}>
      <Body {...rest} />
    </Modal>
  );
}
