// Public data only (addresses, balances, prices, logos) so screens can draw at once. Never keys.
export const LAST_ADDRESS = "zuvi-last-address";
export const balancesKey = (address: string) => `zuvi-balances:${address}`;

export function readCache<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch { return undefined; }
}

export function writeCache(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked or full */ }
}

export function clearWalletCache() {
  try {
    for (const key of Object.keys(localStorage))
      if (key === LAST_ADDRESS || key.startsWith("zuvi-balances:")) localStorage.removeItem(key);
  } catch { /* storage blocked */ }
}
