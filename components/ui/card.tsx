import type { HTMLAttributes } from "react";
import { cx } from "@/utils/cx";

/** Surface that holds a block of content. `flush` trims the padding for lists that bring their own. */
export function Card({ flush, className, ...rest }: HTMLAttributes<HTMLElement> & { flush?: boolean }) {
  return (
    <section
      className={cx("rounded-[20px] border border-cardbd bg-s1", flush ? "px-3 py-2" : "p-5", className)}
      {...rest}
    />
  );
}
