import { createClient, getTokens } from "@lifi/sdk";
import { getPlatformFeeRate, getRuntimeConfig } from "./runtime-config";
import { CHAINS, TOKENS, tokenKey } from "./chains";
import { SOLANA_ID, SOLANA_TOKENS, SOL_NATIVE } from "./solana";

const fee = getPlatformFeeRate();

export const lifi = createClient({
  integrator: getRuntimeConfig().VITE_LIFI_INTEGRATOR || "zuvi-wallet",
  rpcUrls: { [SOLANA_ID]: [getRuntimeConfig().VITE_SOLANA_RPC] },
  ...(fee > 0 ? { routeOptions: { fee } } : {})
});

/** USD prices for the listed tokens, keyed by tokenKey. */
export async function getPrices(): Promise<Record<string, number>> {
  const { tokens } = await getTokens(lifi, { chains: CHAINS.map((c) => c.id) });
  const prices: Record<string, number> = {};
  for (const wanted of TOKENS) {
    const match = tokens[wanted.chainId]?.find((t) => t.address.toLowerCase() === wanted.address.toLowerCase());
    if (match?.priceUSD) prices[tokenKey(wanted)] = Number(match.priceUSD);
  }
  return prices;
}

/** USD prices for Solana, keyed "sol:SYMBOL". Kept separate so a failure never affects other prices. */
export async function getSolanaPrices(): Promise<Record<string, number>> {
  const { tokens } = await getTokens(lifi, { chains: [SOLANA_ID] });
  const prices: Record<string, number> = {};
  for (const wanted of SOLANA_TOKENS) {
    const match = tokens[SOLANA_ID]?.find((t) => t.address === (wanted.mint ?? SOL_NATIVE));
    if (match?.priceUSD) prices[`sol:${wanted.symbol}`] = Number(match.priceUSD);
  }
  return prices;
}
