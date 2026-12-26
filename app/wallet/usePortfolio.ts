import { useCallback, useEffect, useMemo, useState } from "react";
import { formatUnits, type Address } from "viem";
import { useBalances } from "./useBalances";
import { useEvmExtra } from "./useEvmExtra";
import { useSynced } from "./useSynced";
import { TOKENS, tokenKey } from "../utils/chains";
import { getPrices } from "../utils/lifi";
import { pinnedTokens, readTokenPrefs } from "../utils/token-prefs";
import { readCache, writeCache } from "../utils/cache";

/** Everything a wallet holds and its USD total. */
export function usePortfolio(address?: Address) {
  const { balances, loading, failed, refresh } = useBalances(address);
  const [prices, setPrices] = useState<Record<string, number>>(() => readCache("zuvi-prices") ?? {});
  const [prefs, setPrefs] = useState(readTokenPrefs);
  useSynced(() => setPrefs(readTokenPrefs()));
  const pinned = useMemo(() => pinnedTokens(prefs), [prefs]);
  const evm = useEvmExtra(address, pinned);

  // A failed or partial price request keeps the saved prices.
  const loadPrices = useCallback((fresh = false) => {
    getPrices(pinned, fresh).then((p) => setPrices((old) => {
      const next = { ...old, ...p };
      writeCache("zuvi-prices", next);
      return next;
    })).catch(() => { /* keep what we have */ });
  }, [pinned]);
  useEffect(() => { if (address) loadPrices(); }, [address, loadPrices]);

  const allBalances = { ...balances };
  const allPrices = { ...prices };
  evm.extra.forEach(({ token, amount, price }) => {
    allBalances[tokenKey(token)] = amount;
    if (!Number.isNaN(price)) allPrices[tokenKey(token)] = price;
  });
  // Switched-on tokens stay listed while their balance is still loading.
  const extraTokens = [...evm.extra.map((h) => h.token), ...pinned.filter((p) => !evm.extra.some((h) => tokenKey(h.token) === tokenKey(p)))];
  const refreshAll = () => { void refresh(); void evm.refresh(); loadPrices(true); };
  const held = [...TOKENS, ...extraTokens].filter((t) => (allBalances[tokenKey(t)] ?? 0n) > 0n);
  const unpriced = held.some((t) => allPrices[tokenKey(t)] === undefined);
  const total = held.reduce((sum, t) => sum + Number(formatUnits(allBalances[tokenKey(t)], t.decimals)) * (allPrices[tokenKey(t)] ?? 0), 0);
  const known = Boolean(address) && TOKENS.every((t) => balances[tokenKey(t)] !== undefined) && !unpriced && failed.length === 0;

  return { loading, failed, evmFailed: evm.failed, prefs, allBalances, allPrices, extraTokens, held, total, known, refreshAll };
}
