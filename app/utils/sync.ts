import { readProfile, saveProfile, type Profile } from "./profile";

// Keeps wallet names and pictures the same on every device. The browser copy is used
// straight away; a change that has not reached the server yet is marked `unsynced`.

type GetToken = () => Promise<string | null>;
interface Remote { data: { profiles?: Record<string, { name?: string }> }; photos: Record<string, string>; }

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

export const syncProfiles = (getToken: GetToken, addresses: string[]) => inTurn(async () => {
  const remote = await call<Remote>(getToken, { action: "load" });
  for (const address of addresses) {
    const key = address.toLowerCase();
    const local: Profile = readProfile(address);
    const entry = remote.data.profiles?.[key];
    if (local.unsynced) await upload(getToken, address);
    else if (entry) saveProfile(address, { name: entry.name, photo: remote.photos[key] });
    else if (local.name || local.photo) await upload(getToken, address); // first time: send what is here
  }
});
