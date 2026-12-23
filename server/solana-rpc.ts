// Server-only. Forwards Solana requests so the RPC key never reaches the browser.
import type { Env } from "./fonbnk.js";

// Only what the app, Privy and LI.FI need. Add a method here if a Solana feature reports "Method not allowed".
const ALLOWED = new Set([
  "getAccountInfo", "getBalance", "getBlock", "getBlockHeight", "getEpochInfo", "getFeeForMessage",
  "getLatestBlockhash", "getMinimumBalanceForRentExemption", "getMultipleAccounts", "getRecentPrioritizationFees",
  "getSignatureStatuses", "getSlot", "getTokenAccountBalance", "getTokenAccountsByOwner", "getTransaction",
  "isBlockhashValid", "sendTransaction", "simulateTransaction"
]);

const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Stops other websites using your quota. It cannot stop a script that fakes these headers.
function fromOwnSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return Boolean(origin && host && URL.canParse(origin) && new URL(origin).host === host);
}

export async function handleSolanaRpc(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });
  if (!fromOwnSite(request)) return json(403, { error: "Forbidden" });
  if (!env.SOLANA_RPC_URL) return json(503, { error: "Solana is not set up: SOLANA_RPC_URL is missing." });

  const text = await request.text();
  if (text.length > 20_000) return json(413, { error: "Request too large" });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return json(400, { error: "Invalid request" }); }
  const calls = (Array.isArray(body) ? body : [body]) as ({ method?: unknown } | null)[];
  if (!calls.length || calls.length > 10 || !calls.every((c) => typeof c?.method === "string" && ALLOWED.has(c.method))) {
    return json(403, { error: "Method not allowed" });
  }

  try {
    const upstream = await fetch(env.SOLANA_RPC_URL, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: text, signal: AbortSignal.timeout(15_000)
    });
    return new Response(await upstream.text(), { status: upstream.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    // Never return the error itself: it can contain the URL and its key.
    return json(502, { error: "Solana network is unreachable" });
  }
}
