import { useCallback, useEffect, useRef, useState } from "react";
import { erc20Abi, type Address } from "viem";
import { CHAINS, NATIVE, publicClient, tokenKey, tokensOn } from "../utils/chains";
import { balancesKey, readCache, writeCache } from "../utils/cache";

function saved(address?: Address): Record<string, bigint> {
  const stored = address ? readCache<Record<string, string>>(balancesKey(address)) : undefined;
  try { return Object.fromEntries(Object.entries(stored ?? {}).map(([k, v]) => [k, BigInt(v)])); }
  catch { return {}; }
}

export function useBalances(address?: Address) {
  const [balances, setBalances] = useState(() => saved(address));
  const [loading, setLoading] = useState(Boolean(address));
  const [failed, setFailed] = useState<string[]>([]);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    if (!address) { setBalances({}); setFailed([]); setLoading(false); return; }
    setLoading(true); setFailed([]);
    const next = saved(address);
    await Promise.all(CHAINS.map(async (chain) => {
      const tokens = tokensOn(chain.id);
      let error = false;
      try {
        const client = publicClient(chain.id);
        const found = await Promise.all(tokens.map((token) => token.address === NATIVE
          ? client.getBalance({ address })
          : client.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [address] })));
        tokens.forEach((token, i) => { next[tokenKey(token)] = found[i]; });
      } catch {
        error = true;
        tokens.forEach((token) => { delete next[tokenKey(token)]; });
      }
      if (id !== request.current) return; // a newer request or account replaced this one
      setBalances({ ...next }); // show each network as soon as it answers
      if (error) setFailed((list) => [...list, chain.name]);
    }));
    if (id !== request.current) return;
    // A network that failed keeps its last saved figures for next time.
    writeCache(balancesKey(address), Object.fromEntries(Object.entries({ ...saved(address), ...next }).map(([k, v]) => [k, v.toString()])));
    setLoading(false);
  }, [address]);

  useEffect(() => { setBalances(saved(address)); void refresh(); }, [address, refresh]);
  return { balances, loading, failed, refresh };
}
