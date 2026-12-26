import { readProfile, saveProfile, type Profile } from "./profile";
import { syncPrefs, type RemotePrefs } from "./sync-prefs";
import { writePayTo } from "./referral";
import { readPending, readRemoved, writeRemoved } from "./removed";

// Keeps names, pictures, removed wallets, assets and settings the same on every device. The browser copy is used
// straight away; a change that has not reached the server yet is marked `unsynced`.

type GetToken = () => Promise<string | null>;
interface Remote { data: { profiles?: Record<string, { name?: string }>; removed?: Record<string, boolean> } & RemotePrefs; photos: Record<string, string>; }

async function call<T>(getToken: GetToken, body: object): Promise<T> {
  const token = await getToken();
  if (!token) throw new Error("Not signed in");
  const response = await fetch("/api/profile", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`Sync failed: ${response.status}`);
  return response.json() as Promise<T>;
}

// One sync at a time, so an older one cannot overwrite a newer one.
let queue: Promise<unknown> = Promise.resolve();
function inTurn(task: () => Promise<void>) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

async function upload(getToken: GetToken, address: string) {
  const local = readProfile(address);
  // Picture first: the name entry is what tells other devices this wallet is synced.
  await call(getToken, { action: "photo", address, photo: local.photo ?? null });
  await call(getToken, { action: "save", data: { profiles: { [address.toLowerCase()]: { name: local.name ?? "" } } } });
  const now = readProfile(address);
  if (now.name === local.name && now.photo === local.photo) saveProfile(address, { name: now.name, photo: now.photo });
}

export const pushProfile = (getToken: GetToken, address: string) => inTurn(() => upload(getToken, address));

async function syncRemoved(getToken: GetToken, remote: Record<string, boolean>) {
  const changes = { ...readPending() };
  // First time: send removals made before syncing existed.
  for (const a of readRemoved()) if (!(a in remote) && !(a in changes)) changes[a] = true;
  if (Object.keys(changes).length) await call(getToken, { action: "save", data: { removed: changes } });
  // Keep anything changed while we were sending.
  const pending = Object.fromEntries(Object.entries(readPending()).filter(([a, v]) => changes[a] !== v));
  const merged = { ...remote, ...changes, ...pending };
  const list = Object.keys(merged).filter((a) => merged[a]);
  const same = list.sort().join() === readRemoved().sort().join();
  if (!same || Object.keys(pending).length !== Object.keys(readPending()).length) writeRemoved(list, pending);
}

export interface ReferralInfo { code: string; invited: number; canEnter: boolean; referred: boolean; payTo: string | null }

export async function fetchReferral(getToken: GetToken, payers: string[], extra: { ref?: string; wallet?: string } = {}) {
  const info = await call<ReferralInfo>(getToken, { action: "referral", ...extra });
  for (const payer of payers) writePayTo(payer, info.payTo);
  return info;
}

export const syncProfiles = (getToken: GetToken, addresses: string[]) => inTurn(async () => {
  // Before anything is saved, while a new user still has no data. A failure does not stop the sync.
  await fetchReferral(getToken, addresses).catch(() => {});
  const remote = await call<Remote>(getToken, { action: "load" });
  await syncPrefs((data) => call(getToken, { action: "save", data }), remote.data);
  await syncRemoved(getToken, remote.data.removed ?? {});
  for (const address of addresses) {
    const key = address.toLowerCase();
    const local: Profile = readProfile(address);
    const entry = remote.data.profiles?.[key];
    if (local.unsynced) await upload(getToken, address);
    else if (entry) saveProfile(address, { name: entry.name, photo: remote.photos[key] });
    else if (local.name || local.photo) await upload(getToken, address); // first time: send what is here
  }
});

/** Sends just the asset and setting changes, without downloading everything. */
export const pushPrefs = (getToken: GetToken) =>
  inTurn(() => syncPrefs((data) => call(getToken, { action: "save", data })));
