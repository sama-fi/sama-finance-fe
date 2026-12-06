/** Holds the API session in memory only: a reload signs in again (one signature), and no token ever sits in storage. */
type Tokens = { access: string; accessExpiresAt: number; refresh: string; address: string };

let tokens: Tokens | null = null;
const listeners = new Set<() => void>();

export const tokenStore = {
  get: (): Tokens | null => tokens,
  set(next: Tokens | null) {
    tokens = next;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
