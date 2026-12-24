import { useCallback, useEffect, useRef, useState } from "react";
import type { Address } from "viem";
import { getVerifiedEvmHoldings } from "../utils/evm-discover";
import type { Holding } from "../utils/evm-discover";
import type { Token } from "../utils/chains";

/** Other verified tokens on EVM networks. Loaded apart from the main balances. */
/** `pinned` must keep the same identity between renders. */
export function useEvmExtra(address?: Address, pinned?: Token[]) {
  const [extra, setExtra] = useState<Holding[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    if (!address) return;
    try {
      const found = await getVerifiedEvmHoldings(address, pinned);
      if (id !== request.current) return;
      setExtra(found.holdings); setFailed(found.failed);
    } catch {
      if (id === request.current) setFailed(["the token list"]);
    }
  }, [address, pinned]);

  useEffect(() => { setExtra([]); setFailed([]); void refresh(); }, [address, refresh]);
  return { extra, failed, refresh };
}
