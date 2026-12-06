import type { IconName } from "@/components/icons/icon";

/** One notification. `GET /v1/notifications` will serve these once the indexer exists. */
export type Alert = { id: string; icon: IconName; title: string; detail: string; href: string; minutesAgo: number };
