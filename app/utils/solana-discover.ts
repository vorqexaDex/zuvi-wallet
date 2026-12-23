import { getTokens } from "@lifi/sdk";
import { TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import type { Address } from "viem";
import type { Token } from "./chains";
import { lifi } from "./lifi";
import { SOLANA_ID, SOLANA_TOKENS, rpc } from "./solana";

const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export interface Holding { token: Token; amount: bigint; price: number }

type Accounts = { value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string } } } } } }[] };

/**
 * Tokens the wallet holds beyond SOL, USDC and USDT. A token is listed only if
 * LI.FI marks it verified and has a price for it, so airdropped scams stay hidden.
 * Verified means screened, not a promise that the token is safe or valuable.
 */
export async function getVerifiedHoldings(owner: string): Promise<Holding[]> {
  const held = new Map<string, { amount: bigint; program?: string }>();
  await Promise.all([TOKEN_PROGRAM_ADDRESS as string, TOKEN_2022].map(async (programId) => {
    const { value } = await rpc<Accounts>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed" }]);
    for (const { account } of value) {
      const { mint, tokenAmount } = account.data.parsed.info;
      const amount = (held.get(mint)?.amount ?? 0n) + BigInt(tokenAmount.amount);
      held.set(mint, { amount, program: programId === TOKEN_2022 ? TOKEN_2022 : undefined });
    }
  }));
  const core = new Set<string>(SOLANA_TOKENS.flatMap((t) => t.mint ? [t.mint] : []));
  const wanted = [...held].filter(([mint, h]) => h.amount > 0n && !core.has(mint));
  if (wanted.length === 0) return [];

  const { tokens } = await getTokens(lifi, { chains: [SOLANA_ID] });
  const known = new Map((tokens[SOLANA_ID] ?? []).map((t) => [t.address, t]));
  return wanted.flatMap(([mint, { amount, program }]) => {
    const info = known.get(mint);
    const price = Number(info?.priceUSD);
    if (!info || info.verificationStatus !== "verified" || !(price > 0)) return [];
    const token: Token = { chainId: SOLANA_ID, symbol: info.symbol, decimals: info.decimals, address: mint as Address, logo: info.logoURI, program };
    return [{ token, amount, price }];
  });
}
