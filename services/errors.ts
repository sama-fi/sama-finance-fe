export type ApiErrorCode = string | "NETWORK" | "TIMEOUT" | "BAD_RESPONSE";

/** Every failure from the API (error body, junk response, dead socket) surfaces as this one type. Branch on `code`. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }

  /** True for failures that can succeed on a later identical request. */
  get transient(): boolean {
    return (
      this.status === 429 ||
      this.status === 502 ||
      this.status === 503 ||
      this.code === "NETWORK" ||
      this.code === "TIMEOUT"
    );
  }
}
