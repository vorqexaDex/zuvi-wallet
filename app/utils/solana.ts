import { ChainId } from "@lifi/sdk";
import type { Address } from "viem";
import { getRuntimeConfig } from "./runtime-config";
import { getChain, type Token } from "./chains";

// Solana is not an EVM chain, so it stays out of CHAINS. This is LI.FI's ID for it.
export const SOLANA_ID: number = ChainId.SOL;
// How LI.FI lists native SOL.
export const SOL_NATIVE = "11111111111111111111111111111111";

// Mints checked against the issuers: developers.circle.com and tether.to (December 2026).
export const SOLANA_TOKENS = [
  { symbol: "SOL", decimals: 9, mint: undefined },
  { symbol: "USDC", decimals: 6, mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
  { symbol: "USDT", decimals: 6, mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB" }
] as const;

// Solana tokens in the same shape as EVM ones, so every list, icon and picker treats them alike.
// `address` holds the base58 mint here: never pass it to viem.
export const SOLANA_ASSETS: Token[] = SOLANA_TOKENS.map((t) =>
  ({ chainId: SOLANA_ID, symbol: t.symbol, address: (t.mint ?? SOL_NATIVE) as Address, decimals: t.decimals }));

export const networkName = (chainId: number) => chainId === SOLANA_ID ? "Solana" : getChain(chainId).name;

export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(getRuntimeConfig().VITE_SOLANA_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000)
  });
  const data = await response.json() as { result?: T; error?: unknown };
  if (!response.ok || data.error || data.result === undefined) throw new Error("Solana request failed");
  return data.result;
}

type TokenAccounts = { value: { account: { data: { parsed: { info: { tokenAmount: { amount: string } } } } } }[] };

/** Balances in base units, in the same order as SOLANA_TOKENS. */
export function getSolanaBalances(owner: string): Promise<bigint[]> {
  return Promise.all(SOLANA_TOKENS.map(async (token) => {
    if (!token.mint) {
      const { value } = await rpc<{ value: number }>("getBalance", [owner]);
      return BigInt(value);
    }
    const { value } = await rpc<TokenAccounts>("getTokenAccountsByOwner", [owner, { mint: token.mint }, { encoding: "jsonParsed" }]);
    return value.reduce((sum, a) => sum + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n);
  }));
}
