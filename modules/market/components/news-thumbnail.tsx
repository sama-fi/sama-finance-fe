"use client";

import { useState } from "react";

/** Optional article artwork supplied by the news feed. */
export function NewsThumbnail({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={64}
      height={48}
      className="h-12 w-16 shrink-0 rounded-lg bg-s2 object-cover"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}
