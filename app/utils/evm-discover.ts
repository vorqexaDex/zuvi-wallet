import { erc20Abi, type Address } from "viem";
import { CHAINS, NATIVE_ALIASES, TOKENS, publicClient, tokenKey, type Token } from "./chains";
import { allTokens } from "./lifi";

const BATCH = 200;

export interface Holding { token: Token; amount: bigint; price: number }

/**
 * Tokens the wallet holds beyond the built-in list, only when
 * LI.FI marks the token verified and has a price for it.
 */
export async function getVerifiedEvmHoldings(owner: Address, pinned: Token[] = []): Promise<{ holdings: Holding[]; failed: string[] }> {
  const { tokens } = await allTokens();
  const builtIn = new Set([...TOKENS.map(tokenKey), ...NATIVE_ALIASES]);
  const wanted = new Set(pinned.map(tokenKey));
  const holdings: Holding[] = [];
  const failed: string[] = [];

  await Promise.all(CHAINS.map(async (chain) => {
    const list = (tokens[chain.id] ?? []).filter((t) =>
      t.verificationStatus === "verified" && Number(t.priceUSD) > 0 &&
      !builtIn.has(`${chain.id}:${t.address.toLowerCase()}`) && !/^0x0{40}$/.test(t.address))
      .map((t) => ({ address: t.address as Address, symbol: t.symbol, logo: t.logoURI, price: Number(t.priceUSD) }));
    // Tokens the user switched on are checked even if they have left the verified list.
    for (const p of pinned) {
      if (p.chainId === chain.id && !NATIVE_ALIASES.has(tokenKey(p)) && !list.some((t) => t.address.toLowerCase() === p.address.toLowerCase()))
        list.push({ address: p.address, symbol: p.symbol, logo: p.logo, price: NaN });
    }
    try {
      const client = publicClient(chain.id);
      // One batch at a time, so free endpoints are not flooded.
      for (let i = 0; i < list.length; i += BATCH) {
        const slice = list.slice(i, i + BATCH);
        const balances = await client.multicall({
          contracts: slice.map((t) => ({ address: t.address, abi: erc20Abi, functionName: "balanceOf" as const, args: [owner] as const })),
          batchSize: 0
        });
        // A rejected request comes back as every item failing, not as an error.
        if (balances.every((r) => r.status === "failure")) throw new Error("Balance check failed");
        for (const [n, result] of balances.entries()) {
          const info = slice[n];
          const show = wanted.has(`${chain.id}:${info.address.toLowerCase()}`);
          if (result.status !== "success" || (result.result === 0n && !show)) continue;
          // Decimals come from the contract itself, because amounts depend on them.
          const decimals = await client.readContract({ address: info.address, abi: erc20Abi, functionName: "decimals" });
          const token: Token = { chainId: chain.id, symbol: info.symbol, decimals, address: info.address, logo: info.logo };
          holdings.push({ token, amount: result.result as bigint, price: info.price });
        }
      }
    } catch { failed.push(chain.name); }
  }));
  return { holdings, failed };
}
