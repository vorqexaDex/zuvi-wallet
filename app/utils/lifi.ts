import { createClient, getTokens } from "@lifi/sdk";
import { getPlatformFeeRate, getRuntimeConfig } from "./runtime-config";
import { CHAINS, TOKENS, tokenKey, type Token } from "./chains";

const fee = getPlatformFeeRate();

export const lifi = createClient({
  integrator: getRuntimeConfig().VITE_LIFI_INTEGRATOR || "zuvi-wallet",
  ...(fee > 0 ? { routeOptions: { fee } } : {})
});

let tokenList: { at: number; request: ReturnType<typeof getTokens> } | undefined;

/** The token list is large, so screens that need it at the same time share one download. */
export function allTokens(fresh = false) {
  if (fresh || !tokenList || Date.now() - tokenList.at > 30_000) {
    const request = getTokens(lifi, { chains: CHAINS.map((c) => c.id) });
    tokenList = { at: Date.now(), request };
    request.catch(() => { tokenList = undefined; });
  }
  return tokenList.request;
}

/** USD prices for the listed tokens, keyed by tokenKey. */
export async function getPrices(extra: Token[] = [], fresh = false): Promise<Record<string, number>> {
  const { tokens } = await allTokens(fresh);
  const prices: Record<string, number> = {};
  for (const wanted of [...TOKENS, ...extra]) {
    const match = tokens[wanted.chainId]?.find((t) => t.address.toLowerCase() === wanted.address.toLowerCase());
    if (match?.priceUSD) prices[tokenKey(wanted)] = Number(match.priceUSD);
  }
  return prices;
}
