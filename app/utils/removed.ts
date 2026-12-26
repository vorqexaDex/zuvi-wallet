import { readCache, writeCache } from "./cache";

// Wallets the user removed. `pending` holds changes the server has not received yet.
export const REMOVED_CHANGED = "zuvi-removed";
const LIST = "zuvi-removed-wallets", PENDING = "zuvi-removed-pending";

export const readRemoved = () => (readCache<string[]>(LIST) ?? []).map((a) => a.toLowerCase());
export const readPending = () => readCache<Record<string, boolean>>(PENDING) ?? {};

export function writeRemoved(list: string[], pending: Record<string, boolean>) {
  writeCache(LIST, list);
  writeCache(PENDING, pending);
  window.dispatchEvent(new Event(REMOVED_CHANGED));
}

export function setRemovedFlag(address: string, removed: boolean) {
  const key = address.toLowerCase();
  const list = readRemoved().filter((a) => a !== key);
  writeRemoved(removed ? [...list, key] : list, { ...readPending(), [key]: removed });
}
