import { onGet } from "@/services/api";
import type { ApiAsset } from "@/types/api";

export const getListAsset = (signal?: AbortSignal) => onGet<ApiAsset[]>("/assets", { signal });
