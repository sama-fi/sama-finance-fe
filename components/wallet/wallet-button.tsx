"use client";

import Avatar from "boring-avatars";
import { Icon, type IconName } from "@/components/icons/icon";
import { useSession } from "@/components/wallet/session-context";
import { useTheme } from "@/components/shell/theme-provider";
import { useToast } from "@/components/shell/toast-provider";
import { TokenLogo } from "@/components/token/token-logo";
import { shortAddress } from "@/lib/format";
import { cx } from "@/utils/cx";

const WALLET_LOGO: Record<string, string> = {
  Phantom: "W_phantom",
  Solflare: "W_solflare",
  Backpack: "W_backpack",
  Ledger: "W_ledger",
};
const AVATAR_COLORS = ["#ff7a4a", "#2f6fe0", "#7d52cc", "#12945a", "#b4b4ba"];
const MENU_ID = "wallet-menu";

const pill =
  "inline-flex h-10 items-center gap-2 rounded-full whitespace-nowrap font-semibold transition active:scale-[.98]";

function WalletAvatar({
  address,
  walletName,
  size,
}: {
  address: string;
  walletName: string | null;
  size: number;
}) {
  const logo = walletName ? WALLET_LOGO[walletName] : undefined;
  if (logo) return <TokenLogo symbol={logo} size={size} className="rounded-lg object-cover" />;
  return <Avatar name={address} variant="beam" size={size} colors={AVATAR_COLORS} />;
}

function MenuItem({
  icon,
  danger,
  onClick,
  children,
}: {
  icon: IconName;
  danger?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      popoverTarget={MENU_ID}
      popoverTargetAction="hide"
      onClick={onClick}
      className={cx(
        "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left transition hover:bg-hov focus-visible:bg-hov",
        danger ? "text-neg" : "text-t1",
      )}
    >
      <Icon name={icon} size={18} />
      {children}
    </button>
  );
}

/** Square action tile in the wallet menu, as in web3 wallet account panels. */
function MenuTile({
  icon,
  danger,
  onClick,
  children,
}: {
  icon: IconName;
  danger?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      popoverTarget={MENU_ID}
      popoverTargetAction="hide"
      onClick={onClick}
      className={cx(
        "flex flex-col items-center gap-1.5 rounded-2xl bg-s2 px-2 py-3.5 text-[13px] font-medium transition hover:bg-hov active:scale-[.97]",
        danger ? "text-neg" : "text-t1",
      )}
    >
      <Icon name={icon} size={24} />
      {children}
    </button>
  );
}

/** Top-right wallet control: "Connect wallet" when signed out (opens Privy), otherwise the address pill with its menu. */
export function WalletButton() {
  const { ready, address, walletName, signIn, signOut } = useSession();
  const { dark, toggle } = useTheme();
  const toast = useToast();

  const connect = cx(pill, "border border-transparent bg-ac px-4 text-acink phone:px-3");
  if (!ready)
    return (
      <button type="button" className={connect} disabled aria-busy="true">
        Connect wallet
      </button>
    );
  if (!address)
    return (
      <button type="button" className={connect} onClick={signIn}>
        Connect wallet
      </button>
    );

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-haspopup="menu"
        aria-label={`Wallet ${shortAddress(address)}`}
        className={cx(
          pill,
          "border border-cardbd bg-s1 px-4 hover:bg-s2 phone:order-first phone:mr-auto phone:h-12 phone:border-0 phone:bg-transparent phone:pr-2 phone:pl-0 phone:hover:bg-transparent",
        )}
      >
        <span className="hidden size-10 shrink-0 overflow-hidden rounded-full phone:block [&>*]:size-full">
          <WalletAvatar address={address} walletName={walletName} size={40} />
        </span>
        <span className="flex phone:hidden">
          <Icon name="wallet" size={18} className="block shrink-0 text-t2" />
        </span>
        <span className="font-mono text-sm leading-none font-bold phone:hidden">{shortAddress(address)}</span>
        <span className="hidden flex-col items-start text-left leading-tight phone:flex">
          <b className="font-mono text-[15px] font-semibold">{shortAddress(address)}</b>
          <small className="flex items-center gap-1 text-[13px] font-normal text-t2">
            <Icon name="shield" size={14} className="text-pos" />
            Connected
          </small>
        </span>
      </button>
      <div
        id={MENU_ID}
        popover="auto"
        role="menu"
        className="fixed inset-auto top-15 right-4 left-auto m-0 w-65 phone:top-17 phone:right-auto phone:left-4 -translate-y-1.5 rounded-[18px] border border-bd bg-s1 p-2 text-t1 opacity-0 shadow-pop transition-[opacity,translate,display,overlay] transition-discrete duration-150 open:translate-y-0 open:opacity-100 starting:open:-translate-y-1.5 starting:open:opacity-0"
      >
        <div className="flex flex-col items-center gap-1 px-2.5 pt-3 pb-4 text-center">
          <span className="size-14 overflow-hidden rounded-full [&>*]:size-full">
            <WalletAvatar address={address} walletName={walletName} size={56} />
          </span>
          <b className="mt-2 font-mono text-base">{shortAddress(address, 6, 6)}</b>
          <small className="flex items-center gap-1 text-[13px] text-t2">
            <Icon name="shield" size={14} className="text-pos" />
            Connected with {walletName ?? "wallet"}
          </small>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <MenuTile
            icon="copy"
            onClick={async () => {
              await navigator.clipboard.writeText(address);
              toast.show("Copied");
            }}
          >
            Copy address
          </MenuTile>
          <MenuTile icon="logout" danger onClick={signOut}>
            Disconnect
          </MenuTile>
        </div>
        <div className="hidden phone:block">
          <MenuItem icon={dark ? "sun" : "moon"} onClick={toggle}>
            {dark ? "Light mode" : "Dark mode"}
          </MenuItem>
        </div>
      </div>
    </>
  );
}
