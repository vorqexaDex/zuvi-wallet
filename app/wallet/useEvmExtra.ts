import { useCallback, useEffect, useRef, useState } from "react";
import type { Address } from "viem";
import { getVerifiedEvmHoldings } from "../utils/evm-discover";
import type { Holding } from "../utils/solana-discover";

/** Other verified tokens on EVM networks. Loaded apart from the main balances. */
export function useEvmExtra(address?: Address) {
  const [extra, setExtra] = useState<Holding[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    if (!address) return;
    try {
      const found = await getVerifiedEvmHoldings(address);
      if (id !== request.current) return;
      setExtra(found.holdings); setFailed(found.failed);
    } catch {
      if (id === request.current) setFailed(["the token list"]);
    }
  }, [address]);

  useEffect(() => { setExtra([]); setFailed([]); void refresh(); }, [address, refresh]);
  return { extra, failed, refresh };
}
