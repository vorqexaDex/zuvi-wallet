import { createClient, getTokens } from "@lifi/sdk";
import { getPlatformFeeRate, getRuntimeConfig } from "./runtime-config";
import { CHAINS, TOKENS, tokenKey, type Token } from "./chains";

const fee = getPlatformFeeRate();

export const lifi = createClient({
  integrator: getRuntimeConfig().VITE_LIFI_INTEGRATOR || "zuvi-wallet",
  ...(fee > 0 ? { routeOptions: { fee } } : {})
});

/** USD prices for the listed tokens, keyed by tokenKey. */
export async function getPrices(extra: Token[] = []): Promise<Record<string, number>> {
  const { tokens } = await getTokens(lifi, { chains: CHAINS.map((c) => c.id) });
  const prices: Record<string, number> = {};
  for (const wanted of [...TOKENS, ...extra]) {
    const match = tokens[wanted.chainId]?.find((t) => t.address.toLowerCase() === wanted.address.toLowerCase());
    if (match?.priceUSD) prices[tokenKey(wanted)] = Number(match.priceUSD);
  }
  return prices;
}
