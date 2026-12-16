import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { StateScreen } from "@/components/state/state-screen";

/** A link that points nowhere: no match for this address. */
export function NotFoundView() {
  return (
    <StateScreen
      kind="swap"
      title="No match for this page"
      actions={
        <>
          <Link className={buttonClass({ variant: "primary" })} href="/swap">
            Go to Swap
          </Link>
          <Link className={buttonClass({})} href="/">
            Back to home
          </Link>
        </>
      }
    >
      We could not find what this link points to. It may have moved, or the address may be mistyped.
    </StateScreen>
  );
}
