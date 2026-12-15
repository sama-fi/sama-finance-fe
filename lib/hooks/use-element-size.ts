"use client";

import { useCallback, useState } from "react";

/** Width and height of an element, kept current by a ResizeObserver. Use the returned callback as the `ref`. */
export function useElementSize(): [(el: HTMLElement | null) => void, { w: number; h: number }] {
  const [size, setSize] = useState({ w: 0, h: 0 });
  // A stable callback: a ref callback that changes identity would re-run on every render.
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const read = () =>
      setSize((prev) =>
        prev.w === el.clientWidth && prev.h === el.clientHeight
          ? prev
          : { w: el.clientWidth, h: el.clientHeight },
      );
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}
