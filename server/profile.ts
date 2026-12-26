import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Env } from "./fonbnk.js";
import { referral } from "./referral.js";

// Stores each signed-in user's own settings in Supabase. Never stores keys or seed phrases.
// The user ID always comes from the verified Privy token, never from the request body.

const MAX_BODY = 300_000;           // characters in one request
const MAX_DATA = 60_000;            // characters of saved settings
const MAX_PHOTO = 204_800;          // bytes, same as the storage bucket limit
const PER_MINUTE = 30;              // per user, per server instance
const FIELDS = ["profiles", "tokens", "removed", "settings"] as const;

type Data = Partial<Record<(typeof FIELDS)[number], unknown>> & { photos?: string[] };

const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const usage = new Map<string, number[]>();

async function userId(request: Request, appId: string) {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  let jwks = keys.get(appId);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${encodeURIComponent(appId)}/jwks.json`));
    keys.set(appId, jwks);
  }
  const { payload } = await jwtVerify(token, jwks, { issuer: "privy.io", audience: appId, algorithms: ["ES256"], typ: "JWT" });
  if (!payload.sub) throw new Error("Missing user");
  return payload.sub;
}

function allow(user: string) {
  const now = Date.now();
  if (usage.size > 500) usage.clear();
  const recent = (usage.get(user) ?? []).filter((at) => now - at < 60_000);
  if (recent.length >= PER_MINUTE) return false;
  usage.set(user, [...recent, now]);
  return true;
}

function supabase(url: string, key: string) {
  return (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set("apikey", key);
    // Old service_role keys are JWTs and also go here. New sb_secret_ keys must not.
    if (key.startsWith("eyJ")) headers.set("authorization", `Bearer ${key}`);
    return fetch(`${url.replace(/\/$/, "")}${path}`, { ...init, headers, signal: AbortSignal.timeout(8_000) });
  };
}

export async function handleProfile(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });

  const { SUPABASE_URL, SUPABASE_SECRET_KEY, PRIVY_APP_ID } = env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !PRIVY_APP_ID) return json(503, { error: "Sync is not configured yet." });

  let user: string;
  try { user = await userId(request, PRIVY_APP_ID); }
  catch { return json(401, { error: "Please sign in again." }); }
  if (!allow(user)) return json(429, { error: "Too many requests. Wait a minute, then try again." });

  const text = await request.text();
  if (text.length > MAX_BODY) return json(413, { error: "Too much data." });
  let body: { action?: string; data?: Record<string, unknown>; address?: string; photo?: string | null; ref?: unknown; wallet?: unknown };
  try { body = JSON.parse(text) ?? {}; }
  catch { return json(400, { error: "Invalid request." }); }

  const db = supabase(SUPABASE_URL, SUPABASE_SECRET_KEY);
  // Each user has their own folder, so nobody can reach another user's picture.
  const photoPath = (address: string) => `/storage/v1/object/avatars/${encodeURIComponent(user)}/${address}.jpg`;

  try {
    const found = await db(`/rest/v1/user_data?user_id=eq.${encodeURIComponent(user)}&select=data`);
    if (!found.ok) throw new Error(`Read failed: ${found.status}`);
    const rows = (await found.json()) as { data: Data }[];
    const data: Data = rows[0]?.data ?? {};

    // Someone with saved settings is not new, so cannot be counted as invited.
    // The app calls this first at sign-in, before anything is saved.
    if (body.action === "referral") return json(200, await referral(db, user, rows.length === 0, body.ref, body.wallet));

    const save = async (next: Data) => {
      const saved = await db("/rest/v1/user_data?on_conflict=user_id", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: user, data: next, updated_at: new Date().toISOString() })
      });
      if (!saved.ok) throw new Error(`Save failed: ${saved.status}`);
    };

    if (body.action === "load") {
      const photos: Record<string, string> = {};
      await Promise.all((data.photos ?? []).map(async (address) => {
        const file = await db(photoPath(address));
        if (file.ok) photos[address] = `data:image/jpeg;base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
      }));
      return json(200, { data, photos });
    }

    if (body.action === "save") {
      const next: Data = { ...data };
      for (const field of FIELDS) {
        const value = body.data?.[field];
        if (value === undefined || value === null || typeof value !== "object") continue;
        // Merged entry by entry, so saving one does not erase the others.
        next[field] = { ...(data[field] as object), ...value };
      }
      if (JSON.stringify(next).length > MAX_DATA) return json(413, { error: "Too much data." });
      await save(next);
      return json(200, { ok: true });
    }

    if (body.action === "photo") {
      const address = body.address?.toLowerCase() ?? "";
      if (!/^0x[0-9a-f]{40}$/.test(address)) return json(400, { error: "Invalid wallet address." });
      const others = (data.photos ?? []).filter((a) => a !== address);

      if (body.photo === null) {
        const removed = await db(photoPath(address), { method: "DELETE" });
        if (!removed.ok && others.length !== (data.photos ?? []).length) throw new Error(`Delete failed: ${removed.status}`);
        await save({ ...data, photos: others });
        return json(200, { ok: true });
      }

      const base64 = body.photo?.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/)?.[1];
      const bytes = base64 ? Buffer.from(base64, "base64") : undefined;
      if (!bytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.length > MAX_PHOTO) return json(400, { error: "Invalid picture." });
      if (others.length >= 10) return json(400, { error: "Too many pictures." });
      const uploaded = await db(photoPath(address), { method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "true" }, body: bytes });
      if (!uploaded.ok) throw new Error(`Upload failed: ${uploaded.status}`);
      await save({ ...data, photos: [...others, address] });
      return json(200, { ok: true });
    }

    return json(400, { error: "Invalid request." });
  } catch (error) {
    console.error("profile sync", error instanceof Error ? error.message : "failed"); // never log headers or keys
    return json(502, { error: "Could not sync. Try again." });
  }
}
