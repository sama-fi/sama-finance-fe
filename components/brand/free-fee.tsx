/** "Free" for a fee SAMA does not charge, with the small white SAMA mark on a dark chip so it shows in the light theme too. */
export function FreeFee({ was }: { was?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {was && <s className="text-t3 font-normal">{was}<span className="sr-only"> pool fee, not charged by SAMA.</span></s>}
      <span className="inline-flex h-5 items-center rounded-md bg-[#111114] px-1.5" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/sama-logo-white.svg" alt="" height={9} className="block h-[9px] w-auto" />
      </span>
      <span>Free</span>
    </span>
  );
}
