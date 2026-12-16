import { onGet } from "@/services/api";

export type PublicConfig = {
  cluster: string;
  program_id: string;
  auth_pda: string;
  api_version: string;
  server_time: number;
  [k: string]: unknown;
};

export const getConfig = (signal?: AbortSignal) => onGet<PublicConfig>("/config", { signal });
