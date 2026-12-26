import { readCache, writeCache } from "./cache";
import { SYNCED, readPendingChanges, writePendingChanges, type Kind } from "./pending";

type Values = Record<string, unknown>;
export type RemotePrefs = Partial<Record<Kind, Values>>;

const TOKENS = "zuvi-token-prefs";
const SETTINGS = { theme: "zuvi-theme", hideBalance: "zuvi-hide-balance" } as const;

function readLocal(kind: Kind): Values {
  if (kind === "tokens") return readCache<Values>(TOKENS) ?? {};
  const found: Values = {};
  for (const [name, key] of Object.entries(SETTINGS)) {
    const value = localStorage.getItem(key);
    if (value !== null) found[name] = value;
  }
  return found;
}

function writeLocal(kind: Kind, values: Values) {
  if (kind === "tokens") return writeCache(TOKENS, values);
  for (const [name, key] of Object.entries(SETTINGS)) {
    const value = values[name];
    if (typeof value === "string") try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
  }
}

/** What to send: local changes, plus anything the server has never seen. */
function changesFor(kind: Kind, remote: Values | undefined) {
  const local = readLocal(kind);
  const pending = readPendingChanges()[kind];
  return Object.fromEntries(Object.entries(local).filter(([k]) => pending[k] || (remote && !(k in remote))));
}

/** Sends changes. With `remote` (just loaded), also brings other devices' choices here. */
export async function syncPrefs(save: (data: object) => Promise<unknown>, remote?: RemotePrefs) {
  const sent = {
    tokens: changesFor("tokens", remote && (remote.tokens ?? {})),
    settings: changesFor("settings", remote && (remote.settings ?? {}))
  };
  const data = Object.fromEntries(Object.entries(sent).filter(([, v]) => Object.keys(v).length));
  if (Object.keys(data).length) await save(data);

  let arrived = false;
  const pending = readPendingChanges();
  for (const kind of ["tokens", "settings"] as const) {
    const local = readLocal(kind);
    // A choice changed again while sending stays pending.
    for (const [k, v] of Object.entries(sent[kind]))
      if (JSON.stringify(local[k]) === JSON.stringify(v)) delete pending[kind][k];
    if (!remote) continue;
    const merged = { ...local };
    for (const [k, v] of Object.entries({ ...remote[kind], ...sent[kind] })) if (!pending[kind][k]) merged[k] = v;
    if (Object.entries(merged).some(([k, v]) => JSON.stringify(local[k]) !== JSON.stringify(v))) {
      writeLocal(kind, merged);
      arrived = true;
    }
  }
  writePendingChanges(pending);
  if (arrived) window.dispatchEvent(new Event(SYNCED));
}
