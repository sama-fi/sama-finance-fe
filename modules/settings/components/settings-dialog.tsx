"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import { useTheme } from "@/components/shell/theme-provider";
import { Button } from "@/components/ui/button";
import { Drawer, useDrawerDismiss } from "@/components/ui/drawer";
import { Segmented } from "@/components/ui/segmented";
import { useSession } from "@/components/wallet/session-context";
import { shortAddress } from "@/lib/format";
import { NOTIFICATION_ROWS, SLIPPAGE_OPTIONS, THEME_OPTIONS, TRACK_OPTIONS } from "../constants/settings";
import type { ToggleKey } from "../types/settings";
import { setSetting, useSettings } from "../utils/settings";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-bd py-4 first:border-0 first:pt-2 phone:border-0 phone:py-2.5">
      <h3 className="mb-3 text-base font-semibold phone:mb-2 phone:px-1 phone:text-xs phone:font-medium phone:tracking-wide phone:text-t2 phone:uppercase">
        {title}
      </h3>
      <div className="phone:rounded-2xl phone:bg-bg phone:px-3.5 phone:py-1">{children}</div>
    </section>
  );
}

function Block({ label, help, children }: { label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="py-2">
      <div className="mb-2 font-medium">{label}</div>
      {children}
      {help && <p className="mt-2 text-[13px] text-t2">{help}</p>}
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{label}</div>
        {hint && <div className="mt-0.5 text-[13px] text-t3">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="relative h-6 w-10 shrink-0 rounded-full bg-s2 transition-colors after:absolute after:top-0.75 after:left-0.75 after:size-4.5 after:rounded-full after:bg-white after:transition-transform aria-checked:bg-ac aria-checked:after:translate-x-4"
    />
  );
}

function ToggleRow({ k, label, hint }: { k: ToggleKey; label: string; hint?: string }) {
  const s = useSettings();
  return (
    <Row label={label} hint={hint}>
      <Switch label={label} on={s[k]} onChange={(v) => setSetting(k, v)} />
    </Row>
  );
}

function WalletSection() {
  const { address, walletName, signIn, signOut } = useSession();
  const dismiss = useDrawerDismiss();
  return (
    <Section title="Wallet">
      {address ? (
        <Row label={walletName ?? "Wallet"} hint={shortAddress(address)}>
          <Button
            size="sm"
            danger
            onClick={() => {
              signOut();
              dismiss();
            }}
          >
            Disconnect
          </Button>
        </Row>
      ) : (
        <Row label="No wallet connected.">
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              dismiss();
              signIn();
            }}
          >
            Connect
          </Button>
        </Row>
      )}
    </Section>
  );
}

/** Settings drawer: trading, notifications, display and wallet. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { theme, setTheme } = useTheme();
  const s = useSettings();
  return (
    <Drawer title="Settings" onClose={onClose}>
      <Section title="Trading">
        <Block
          label="Swap slippage"
          help={
            s.slip === "auto"
              ? "Auto uses 0.5% now. Your minimum is shown on Swap before you sign."
              : "Your minimum is shown on Swap before you sign."
          }
        >
          <Segmented
            full
            label="Max slippage"
            value={s.slip}
            onChange={(v) => setSetting("slip", v)}
            options={SLIPPAGE_OPTIONS}
          />
        </Block>
        <Row
          label="Matching window"
          hint="The resolver sets the round length. Review any remainder once settlement is confirmed."
        />
        <Block
          label="While matching"
          help="Show in the button keeps you on the page while the button fills as orders match. Open details shows each match as it lands. You can always open details from the button."
        >
          <Segmented
            full
            label="While matching"
            value={s.track}
            onChange={(v) => setSetting("track", v)}
            options={TRACK_OPTIONS}
          />
        </Block>
        <ToggleRow
          k="jup"
          label="Offer to swap the rest"
          hint="Review a separate swap for any confirmed remainder. You sign it yourself."
        />
        <Row
          label="Price guard"
          hint="The Solana program applies the configured reference price guard to every fill."
        >
          <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--pos)_14%,transparent)] pr-3 pl-2 text-[13px] font-semibold whitespace-nowrap text-pos">
            <Icon name="shield" size={16} />
            Always on
          </span>
        </Row>
      </Section>

      <Section title="Notifications">
        <p className="text-xs text-t2">Alerts appear in the app while SAMA is open.</p>
        {NOTIFICATION_ROWS.map((r) => (
          <ToggleRow key={r.key} k={r.key} label={r.label} hint={r.hint} />
        ))}
      </Section>

      <Section title="Display">
        <Block label="Theme">
          <Segmented full label="Theme" value={theme} onChange={setTheme} options={THEME_OPTIONS} />
        </Block>
        <ToggleRow
          k="hide"
          label="Hide balances"
          hint="Masks amounts on Home and the balance labels on Swap."
        />
      </Section>

      <WalletSection />
    </Drawer>
  );
}
