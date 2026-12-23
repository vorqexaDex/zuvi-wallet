import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, RefreshCw, Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { ChainSelect } from "../components/ChainSelect";
import { TokenIcon } from "../components/TokenIcon";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { SendSheet } from "../components/SendSheet";
import { ReceiveSheet } from "../components/ReceiveSheet";
import { useEvmExtra } from "../wallet/useEvmExtra";
import { useSolana } from "../wallet/useSolana";
import { SOLANA_ASSETS, SOLANA_ID, networkName } from "../utils/solana";
import { ConnectButton } from "../components/ConnectPrompt";
import { TOKENS, explorerUrl, tokenKey } from "../utils/chains";
import { getPrices, getSolanaPrices } from "../utils/lifi";
import { pretty } from "../utils/amount";
import { formatUnits, type Address } from "viem";
import { LAST_ADDRESS, readCache, writeCache } from "../utils/cache";

export function WalletPage() {
  const wallet = useWallet();
  // While sign-in loads, show the last wallet read-only. `live` means it is really connected.
  const live = Boolean(wallet.address);
  const address = wallet.address ?? (wallet.ready ? undefined : readCache<Address>(LAST_ADDRESS));
  const { balances, loading, failed, refresh } = useBalances(address);
  const [prices, setPrices] = useState<Record<string, number>>(() => readCache("zuvi-prices") ?? {});
  const [sheet, setSheet] = useState<"send" | "receive">();
  const [chain, setChain] = useState(0);
  const [hidden, setHidden] = useState(() => localStorage.getItem("zuvi-hide-balance") === "1");
  const toggleHidden = () => { localStorage.setItem("zuvi-hide-balance", hidden ? "0" : "1"); setHidden(!hidden); };
  const sol = useSolana();
  const evm = useEvmExtra(address);
  const [solPrices, setSolPrices] = useState<Record<string, number>>(() => readCache("zuvi-sol-prices") ?? {});
  const onSolana = chain === SOLANA_ID;
  const close = useCallback(() => setSheet(undefined), []);

  useEffect(() => { if (address) getPrices().then((p) => { setPrices(p); writeCache("zuvi-prices", p); }).catch(() => setPrices({})); }, [address]);

  useEffect(() => {
    if (sol.address) getSolanaPrices().then((p) => { setSolPrices(p); writeCache("zuvi-sol-prices", p); }).catch(() => setSolPrices({}));
  }, [sol.address]);

  // Every network goes through one list, one total and one filter.
  const allBalances: Record<string, bigint> = { ...balances };
  const allPrices: Record<string, number> = { ...prices };
  SOLANA_ASSETS.forEach((t, i) => {
    allBalances[tokenKey(t)] = sol.balances?.[i] ?? 0n;
    const price = solPrices[`sol:${t.symbol}`];
    if (price !== undefined) allPrices[tokenKey(t)] = price;
  });
  const extra = [...evm.extra, ...sol.extra];
  extra.forEach(({ token, amount, price }) => {
    allBalances[tokenKey(token)] = amount;
    allPrices[tokenKey(token)] = price;
  });
  const extraTokens = extra.map((h) => h.token);
  const refreshAll = () => { void refresh(); void sol.refresh(); void evm.refresh(); };
  const held = [...TOKENS, ...SOLANA_ASSETS, ...extraTokens].filter((t) => (allBalances[tokenKey(t)] ?? 0n) > 0n);
  const visible = held.filter((t) => !chain || t.chainId === chain);
  const value = (t: (typeof held)[number]) => Number(formatUnits(allBalances[tokenKey(t)], t.decimals)) * (allPrices[tokenKey(t)] ?? 0);
  const total = held.reduce((sum, t) => sum + value(t), 0);
  const evmUnpriced = held.some((t) => t.chainId !== SOLANA_ID && allPrices[tokenKey(t)] === undefined);
  const solMissing = sol.failed || held.some((t) => t.chainId === SOLANA_ID && allPrices[tokenKey(t)] === undefined);
  const known = Boolean(address) && TOKENS.every((t) => balances[tokenKey(t)] !== undefined) && !evmUnpriced && failed.length === 0;
  const short = (a: string, start = 6) => `${a.slice(0, start)}…${a.slice(-4)}`;
  const switcher = onSolana
    ? { list: wallet.solanaAddresses, active: sol.address, start: 4, select: wallet.selectSolanaAddress }
    : { list: wallet.addresses as string[], active: address as string | undefined, start: 6, select: (a: string) => wallet.selectAddress(a as Address) };

  return (
    <section className="screen">
      <div className="wallet-main">
      {address && <ChainSelect value={chain} onChange={setChain} />}
      <div className="balance-card">
        <span>Total balance
          <button type="button" className="eye-button" onClick={toggleHidden} aria-label={hidden ? "Show balances" : "Hide balances"}>{hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </span>
        <strong>{hidden ? "••••" : known ? total.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "--"}</strong>
        <small>{!address ? "Create your wallet with Google, X or email"
          : onSolana ? (sol.address ? short(sol.address, 4) : "Solana not set up yet")
          : chain || !sol.address ? short(address)
          : `EVM ${short(address)} · Solana ${short(sol.address, 4)}`}</small>
        {known && solMissing && <small>Total does not include all Solana funds</small>}
      </div>

      {!address && <ConnectButton />}
      {address && <>
        {switcher.list.length > 1 && <div className="wallet-switch" role="group" aria-label="Active wallet">
          {switcher.list.map((a) => (
            <button key={a} type="button" aria-pressed={a === switcher.active} onClick={() => switcher.select(a)}>{short(a, switcher.start)}</button>
          ))}
        </div>}
        <div className="asset-actions">
          <button type="button" disabled={!live || (onSolana && !sol.address)} onClick={() => setSheet("send")}><ArrowUpFromLine />Send</button>
          <button type="button" disabled={!live || (onSolana && !sol.address)} onClick={() => setSheet("receive")}><ArrowDownToLine />Receive</button>
          <Link to="/buy"><Banknote />Buy / Sell</Link>
        </div>
        {onSolana && live && !sol.address && <>
          <button type="button" className="primary-button" disabled={sol.creating} onClick={() => void sol.create()}>{sol.creating ? "Setting up Solana…" : "Finish Solana setup"}</button>
          {sol.setupError && <p className="error" role="alert">{sol.setupError}</p>}
        </>}
      </>}
      </div>
      {address && <div className="wallet-side">
        <div className="section-title">
          <h2>Assets</h2>
          <button type="button" className="icon-button" onClick={refreshAll} aria-label="Refresh balances"><RefreshCw size={15} className={loading || sol.loading ? "spin" : ""} /></button>
        </div>
        {(failed.length > 0 || sol.failed) && <p className="error">Could not load {[...failed, ...(sol.failed ? ["Solana"] : [])].join(", ")}. Tap refresh.</p>}
        {evm.failed.length > 0 && <p className="note">Could not check other tokens on {evm.failed.join(", ")}.</p>}
        {visible.length === 0
          ? <div className="empty-state">{loading || sol.loading ? "Loading balances…"
              : <>{chain ? "No funds on this network." : "No funds yet."} <Link to="/buy">Buy with local currency</Link> or receive crypto.</>}</div>
          : <ul className="token-list">{visible.map((t) => (
              <li key={tokenKey(t)}>
                <a href={t.chainId === SOLANA_ID ? `https://explorer.solana.com/address/${sol.address}` : explorerUrl(t.chainId, `address/${address}`)} target="_blank" rel="noreferrer" title="View history on explorer">
                  <div className="asset-id"><TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{networkName(t.chainId)}</small></span></div>
                  <span><strong>{hidden ? "••••" : pretty(allBalances[tokenKey(t)], t.decimals)}</strong>
                    <small>{hidden ? "••••" : allPrices[tokenKey(t)] === undefined ? "--" : `$${value(t).toFixed(2)}`}</small></span>
                </a>
              </li>))}
            </ul>}
      </div>}

      {sheet === "send" && <SendSheet
        balances={chain ? Object.fromEntries(Object.entries(allBalances).filter(([k]) => k.startsWith(`${chain}:`))) : allBalances}
        solanaAddress={sol.address} extraTokens={extraTokens} onClose={close}
        onSent={() => { void refresh(); void evm.refresh(); }} onSolanaSent={() => void sol.refresh()} />}
      {sheet === "receive" && address && <ReceiveSheet address={address} solanaAddress={sol.address} startOnSolana={onSolana} onClose={close} />}
    </section>
  );
}
