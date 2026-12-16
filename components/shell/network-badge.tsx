import { env } from "@/lib/env";

/** The Solana mark in one colour: it follows the text colour, so it is white on the dark theme and black on the light one. */
function SolanaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 397.7 311.7" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z" />
      <path d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z" />
      <path d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" />
    </svg>
  );
}

/** Which Solana network the app is on, so nobody mistakes test tokens for real ones. On phones only the mark shows. */
export function NetworkBadge() {
  const devnet = env.cluster === "devnet";
  const name = devnet ? "Devnet" : "Mainnet";
  return (
    <span
      title={devnet ? "Solana devnet: test tokens with no real value" : "Solana mainnet"}
      className="inline-flex h-9 items-center gap-2 px-2 text-[13px] font-bold text-t1 phone:size-10 phone:justify-center phone:px-0"
    >
      <SolanaMark className="h-3 w-auto" />
      <span className="phone:hidden">{name}</span>
      <span className="sr-only">Solana {name}</span>
    </span>
  );
}
