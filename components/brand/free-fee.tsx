/** "Free" for a fee SAMA does not charge, in the brand colour. `was` is the struck-through fee it replaces. */
export function FreeFee({ was }: { was?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      {was && (
        <s className="font-normal text-t3">
          {was}
          <span className="sr-only"> pool fee, not charged by SAMA.</span>
        </s>
      )}
      <span className="font-semibold text-act">Free</span>
    </span>
  );
}
