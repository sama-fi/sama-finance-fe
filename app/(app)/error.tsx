"use client";

import { ErrorView } from "@/components/state/error-view";

/** A screen inside the app failed: the sidebar and top bar stay, only the page is replaced. */
export default function AppError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorView {...props} />;
}
