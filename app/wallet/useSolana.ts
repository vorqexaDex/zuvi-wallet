import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "./context";
import { balancesKey, readCache, writeCache } from "../utils/cache";
import { SOLANA_TOKENS, getSolanaBalances } from "../utils/solana";
import { errorMessage } from "../utils/amount";
import { getVerifiedHoldings, type Holding } from "../utils/solana-discover";

function saved(address?: string): bigint[] | undefined {
  const stored = address ? readCache<string[]>(balancesKey(address)) : undefined;
  try { return stored?.length === SOLANA_TOKENS.length ? stored.map((v) => BigInt(v)) : undefined; }
  catch { return undefined; }
}

/** The Solana side of the wallet: reads its balances and offers a setup retry. */
export function useSolana() {
  const { solanaAddress: address, createSolanaWallet } = useWallet();
  const [balances, setBalances] = useState(() => saved(address));
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [setupError, setSetupError] = useState<string>();
  const [extra, setExtra] = useState<Holding[]>([]);
  const request = useRef(0);

  const create = useCallback(async () => {
    setCreating(true); setSetupError(undefined);
    try { await createSolanaWallet(); }
    catch (e) { setSetupError(errorMessage(e)); }
    finally { setCreating(false); }
  }, [createSolanaWallet]);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    if (!address) { setBalances(undefined); setFailed(false); setLoading(false); return; }
    setLoading(true); setFailed(false);
    // Loaded separately, so a problem here never hides SOL, USDC or USDT.
    getVerifiedHoldings(address)
      .then((found) => { if (id === request.current) setExtra(found); })
      .catch(() => { if (id === request.current) setExtra([]); });
    try {
      const next = await getSolanaBalances(address);
      if (id !== request.current) return;
      setBalances(next);
      writeCache(balancesKey(address), next.map(String));
    } catch {
      if (id !== request.current) return;
      setBalances(undefined); setFailed(true);
    }
    setLoading(false);
  }, [address]);

  useEffect(() => { setExtra([]); setBalances(saved(address)); void refresh(); }, [address, refresh]);

  return { address, balances, extra, loading, failed, refresh, create, creating, setupError };
}
