"use client";

import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { useToast } from "@/components/shell/toast-provider";
import { Button, buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useSession } from "@/components/wallet/session-context";
import { env } from "@/lib/env";
import { tokenAmount } from "@/lib/format";
import { QrCode } from "@/modules/transfer/components/qr-code";

/** The `/receive` screen: the wallet address as text and QR, with what can be sent to it. */
export default function ReceivePage() {
  const { address, ready, signIn } = useSession();
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  if (!ready || !address) {
    return (
      <Card className="mx-auto my-10 max-w-130">
        <EmptyState
          icon="wallet"
          title="Connect a wallet"
          action={
            <button
              type="button"
              onClick={signIn}
              disabled={!ready}
              className={buttonClass({ variant: "primary" })}
            >
              {ready ? "Connect wallet" : "Loading…"}
            </button>
          }
        >
          Connect to get the address that receives funds.
        </EmptyState>
      </Card>
    );
  }

  async function copy() {
    await navigator.clipboard.writeText(address!);
    setCopied(true);
    toast.show("Address copied");
    setTimeout(() => setCopied(false), 1800);
  }
  async function share() {
    if (navigator.share) await navigator.share({ title: "My SAMA address", text: address! }).catch(() => {});
    else await copy();
  }

  return (
    <div className="mx-auto w-full max-w-120 phone:pt-1">
      <h1 className="text-[26px] font-semibold tracking-tight">Receive</h1>
      <p className="mt-1 mb-5 text-sm text-t2">
        Share this address to receive USDC or tokenized stocks from another wallet or an exchange.
      </p>

      <Card className="flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-s2 px-3 py-1 text-xs font-medium text-t2">
          <i className="size-1.5 rounded-full bg-pos" />
          Solana network
        </span>
        <div className="mt-4 size-56 max-w-full">
          <QrCode value={address} label="QR code of your wallet address" />
        </div>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy address"
          className="mt-4 max-w-full rounded-xl px-2 py-1 font-mono text-[15px] leading-snug transition hover:bg-hov"
        >
          {address.slice(0, Math.ceil(address.length / 2))}
          <br />
          {address.slice(Math.ceil(address.length / 2))}
        </button>
        <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
          <Button onClick={copy}>
            <Icon name={copied ? "check" : "copy"} size={18} />
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button variant="primary" onClick={share}>
            Share
          </Button>
        </div>
      </Card>

      <div className="mt-3 flex gap-3 rounded-2xl bg-s1 p-4 text-[13px] leading-relaxed text-t2">
        <span className="mt-0.5 text-act">
          <Icon name="alert" size={18} />
        </span>
        <p>
          Only send assets on the Solana network to this address. Anything sent on another network is lost and
          cannot be recovered.
        </p>
      </div>
    </div>
  );
}
