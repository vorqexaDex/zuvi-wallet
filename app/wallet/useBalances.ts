import { useCallback, useEffect, useRef, useState } from "react";
import { erc20Abi, type Address } from "viem";
import { CHAINS, NATIVE, publicClient, tokenKey, tokensOn } from "../utils/chains";

export function useBalances(address?: Address) {
  const [balances, setBalances] = useState<Record<string, bigint>>({});
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    if (!address) { setBalances({}); setFailed([]); setLoading(false); return; }
    setLoading(true);
    const next: Record<string, bigint> = {};
    const errors: string[] = [];
    await Promise.all(CHAINS.map(async (chain) => {
      try {
        const client = publicClient(chain.id);
        await Promise.all(tokensOn(chain.id).map(async (token) => {
          next[tokenKey(token)] = token.address === NATIVE
            ? await client.getBalance({ address })
            : await client.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [address] });
        }));
      } catch { errors.push(chain.name); }
    }));
    if (id !== request.current) return; // a newer request or account replaced this one
    setBalances(next); setFailed(errors); setLoading(false);
  }, [address]);

  useEffect(() => { setBalances({}); void refresh(); }, [refresh]);
  return { balances, loading, failed, refresh };
}
