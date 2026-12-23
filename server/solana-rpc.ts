// Server-only. Forwards Solana RPC calls so the provider's key never reaches the browser or the repo.
import type { Env } from "./fonbnk.js";

const MAX_BODY = 20_000;
const MAX_BATCH = 10;
// Only what the app, Privy and LI.FI need, so the route is not a free general-purpose RPC.
const METHODS = new Set([
  "getAccountInfo", "getBalance", "getBlock", "getBlockHeight", "getEpochInfo", "getFeeForMessage",
  "getLatestBlockhash", "getMinimumBalanceForRentExemption", "getMultipleAccounts", "getRecentPrioritizationFees",
  "getSignatureStatuses", "getSlot", "getTokenAccountBalance", "getTokenAccountsByOwner", "getTransaction",
  "isBlockhashValid", "sendTransaction", "simulateTransaction"
]);

function allowed(body: string) {
  try {
    const parsed: unknown = JSON.parse(body);
    const calls = Array.isArray(parsed) ? parsed : [parsed];
    return calls.length > 0 && calls.length <= MAX_BATCH &&
      calls.every((call) => METHODS.has((call as { method?: string } | null)?.method ?? ""));
  } catch { return false; }
}
const reply = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function handleSolanaRpc(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return reply(405, "Method not allowed");
  // Stops other websites using this endpoint. A script can fake these headers, so it is not full protection.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return reply(403, "Not allowed");
  if (!env.SOLANA_RPC_URL) return reply(503, "Solana is not set up yet.");

  const body = await request.text();
  if (body.length > MAX_BODY) return reply(413, "Request too large");
  if (!allowed(body)) return reply(400, "Request not allowed");
  try {
    const upstream = await fetch(env.SOLANA_RPC_URL, {
      method: "POST", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(15_000)
    });
    return new Response(await upstream.text(), {
      status: upstream.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
    });
  } catch {
    return reply(502, "Could not reach Solana.");
  }
}
