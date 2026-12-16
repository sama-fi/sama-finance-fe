"use client";

import { Icon } from "@/components/icons/icon";
import { useToast } from "@/components/shell/toast-provider";

/** Copies a value to the clipboard and says so. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      className="inline-grid size-7 place-items-center rounded-lg text-t3 transition hover:bg-hov hover:text-t1"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        toast.show(`${label[0]!.toUpperCase()}${label.slice(1)} copied`);
      }}
    >
      <Icon name="copy" size={16} />
    </button>
  );
}
