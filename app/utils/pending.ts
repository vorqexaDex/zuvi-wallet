import { readCache, writeCache } from "./cache";

// Asset and setting changes made here that the server has not received yet.
export const LOCAL_CHANGE = "zuvi-local-change"; // something to send
export const SYNCED = "zuvi-synced";             // something arrived: screens re-read it
export type Kind = "tokens" | "settings";
export type Pending = Record<Kind, Record<string, true>>;

const KEY = "zuvi-sync-pending";
export const readPendingChanges = (): Pending => ({ tokens: {}, settings: {}, ...readCache<Partial<Pending>>(KEY) });
export const writePendingChanges = (next: Pending) => writeCache(KEY, next);

export function markChanged(kind: Kind, key: string) {
  const next = readPendingChanges();
  next[kind][key] = true;
  writePendingChanges(next);
  window.dispatchEvent(new Event(LOCAL_CHANGE));
}
