"use client";

import { ErrorView } from "@/components/state/error-view";

/** A failure above the app frame (for example in the layout itself). */
export default function RootError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorView {...props} />;
}
