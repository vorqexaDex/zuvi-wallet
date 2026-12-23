// Server-only. Builds a signed Fonbnk widget URL so the signing secret never reaches the browser.
import { importSPKI, jwtVerify, SignJWT } from "jose";

export type Env = Record<string, string | undefined>;

const COUNTRIES: Record<string, { channel: string; currency?: string }> = {
  NG: { channel: "bank", currency: "NGN" },
  GH: { channel: "mobile_money", currency: "GHS" },
  SN: { channel: "mobile_money" },
  CI: { channel: "mobile_money" },
  BJ: { channel: "mobile_money" }
};
const ASSETS: Record<string, { network: string; asset: string }> = {
  "celo-usdt": { network: "CELO", asset: "USDT" },
  "base-usdc": { network: "BASE", asset: "USDC" },
  "celo-native": { network: "CELO", asset: "NATIVE" },
  "solana-usdc": { network: "SOLANA", asset: "USDC" },
  "solana-usdt": { network: "SOLANA", asset: "USDT" }
};

const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function handleFonbnk(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });
  const { FONBNK_SOURCE, FONBNK_URL_SECRET, PRIVY_APP_ID, PRIVY_VERIFICATION_KEY } = env;
  if (!FONBNK_SOURCE || !FONBNK_URL_SECRET || !PRIVY_APP_ID || !PRIVY_VERIFICATION_KEY) {
    return json(503, { error: "Buy and sell is not set up yet." });
  }

  // Only signed-in Zuvi users may mint links.
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const key = await importSPKI(PRIVY_VERIFICATION_KEY.replace(/\\n/g, "\n"), "ES256");
    await jwtVerify(token, key, { issuer: "privy.io", audience: PRIVY_APP_ID, algorithms: ["ES256"] });
  } catch {
    return json(401, { error: "Please sign in again." });
  }

  const body = await request.json().catch(() => null) as
    { flow?: string; country?: string; asset?: string; amount?: string; address?: string } | null;
  const country = body && Object.hasOwn(COUNTRIES, body.country ?? "") ? COUNTRIES[body.country!] : undefined;
  const asset = body && Object.hasOwn(ASSETS, body.asset ?? "") ? ASSETS[body.asset!] : undefined;
  const { flow, amount = "", address = "" } = body ?? {};
  if (!country || !asset || (flow !== "buy" && flow !== "sell")) return json(400, { error: "Invalid request." });
  if (amount && !/^\d{1,12}(\.\d{1,6})?$/.test(amount)) return json(400, { error: "Invalid amount." });
  const addressFormat = asset.network === "SOLANA" ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ : /^0x[0-9a-fA-F]{40}$/;
  if (flow === "buy" && !addressFormat.test(address)) return json(400, { error: "Invalid wallet address." });

  const locked = flow === "buy" ? { address, freezeWallet: true } : {};
  const signature = await new SignJWT({ uid: crypto.randomUUID(), ...locked })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(FONBNK_URL_SECRET));

  const base = env.FONBNK_ENV === "production" ? "https://pay.fonbnk.com" : "https://sandbox-pay.fonbnk.com";
  const url = new URL(flow === "sell" ? "/offramp" : "/", base);
  const params: Record<string, string> = {
    source: FONBNK_SOURCE, signature,
    network: asset.network, asset: asset.asset,
    countryIsoCode: body!.country!, paymentChannel: country.channel,
    ...(country.currency ? { currencyIsoCode: country.currency } : {}),
    ...(amount ? { amount, currency: flow === "buy" ? "local" : "crypto" } : {}),
    ...(flow === "buy" ? { address, freezeWallet: "true" } : {})
  };
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  return json(200, { url: url.toString() });
}
