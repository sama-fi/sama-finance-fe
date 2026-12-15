import type { IconName } from "@/components/icons/icon";

/** A wallet or portfolio notification shown inside SAMA. */
export type Alert = {
  id: string;
  icon: IconName;
  title: string;
  detail: string;
  href: string;
  minutesAgo: number;
};
