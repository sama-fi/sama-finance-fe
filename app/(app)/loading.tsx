import { Scene } from "@/components/state/scene";

/** Shown while a screen is being prepared on the server. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-[50dvh] items-center justify-center">
      <Scene kind="swap" className="w-40 opacity-80" />
    </div>
  );
}
