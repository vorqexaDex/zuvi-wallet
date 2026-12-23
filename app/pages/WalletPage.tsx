import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, RefreshCw, Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { ChainSelect } from "../components/ChainSelect";
import { TokenIcon } from "../components/TokenIcon";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { SendSheet } from "../components/SendSheet";
import { ReceiveSheet } from "../components/ReceiveSheet";
import { useSolana } from "../wallet/useSolana";
import { SOLANA_ID, SOLANA_TOKENS } from "../utils/solana";
import { ConnectButton } from "../components/ConnectPrompt";
import { TOKENS, explorerUrl, getChain, tokenKey } from "../utils/chains";
import { getPrices, getSolanaPrices } from "../utils/lifi";
import { pretty } from "../utils/amount";
import { formatUnits, type Address } from "viem";
import { LAST_ADDRESS, readCache, writeCache } from "../utils/cache";

// Loaded when first opened, so Solana signing code does not slow the first screen.
const SolanaSendSheet = lazy(() => import("../components/SolanaSendSheet").then((m) => ({ default: m.SolanaSendSheet })));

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
  const [solPrices, setSolPrices] = useState<Record<string, number>>(() => readCache("zuvi-sol-prices") ?? {});
  const onSolana = chain === SOLANA_ID;
  const close = useCallback(() => setSheet(undefined), []);

  useEffect(() => { if (address) getPrices().then((p) => { setPrices(p); writeCache("zuvi-prices", p); }).catch(() => setPrices({})); }, [address]);

  useEffect(() => {
    if (sol.address) getSolanaPrices().then((p) => { setSolPrices(p); writeCache("zuvi-sol-prices", p); }).catch(() => setSolPrices({}));
  }, [sol.address]);

  // Solana tokens show only when held, like every other network.
  const solHeld = SOLANA_TOKENS.map((t, i) => ({ ...t, amount: sol.balances?.[i] ?? 0n, price: solPrices[`sol:${t.symbol}`] })).filter((t) => t.amount > 0n);
  const solVisible = !chain || onSolana ? solHeld : [];
  const solMissing = sol.failed || solHeld.some((t) => t.price === undefined);
  const solTotal = solHeld.reduce((sum, t) => sum + Number(formatUnits(t.amount, t.decimals)) * (t.price ?? 0), 0);
  const refreshAll = () => { void refresh(); void sol.refresh(); };
  const held = TOKENS.filter((t) => (balances[tokenKey(t)] ?? 0n) > 0n);
  const visible = held.filter((t) => !chain || t.chainId === chain);
  const unpriced = held.some((t) => prices[tokenKey(t)] === undefined);
  const total = held.reduce((sum, t) => sum + Number(formatUnits(balances[tokenKey(t)], t.decimals)) * (prices[tokenKey(t)] ?? 0), 0);
  const known = Boolean(address) && TOKENS.every((t) => balances[tokenKey(t)] !== undefined) && !unpriced && failed.length === 0;

  return (
    <section className="screen">
      <div className="wallet-main">
      {address && <ChainSelect value={chain} onChange={setChain} />}
      <div className="balance-card">
        <span>Total balance
          <button type="button" className="eye-button" onClick={toggleHidden} aria-label={hidden ? "Show balances" : "Hide balances"}>{hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </span>
        <strong>{hidden ? "••••" : known ? (total + solTotal).toLocaleString("en-US", { style: "currency", currency: "USD" }) : "--"}</strong>
        <small>{onSolana && sol.address ? `${sol.address.slice(0, 4)}…${sol.address.slice(-4)}`
          : address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "Create your wallet with Google, X or email"}</small>
        {known && solMissing && <small>Total does not include all Solana funds</small>}
      </div>

      {!address && <ConnectButton />}
      {address && <>
        {!onSolana && wallet.addresses.length > 1 && <div className="wallet-switch" role="group" aria-label="Active wallet">
          {wallet.addresses.map((a) => (
            <button key={a} type="button" aria-pressed={a === address} onClick={() => wallet.selectAddress(a)}>
              {a.slice(0, 6)}…{a.slice(-4)}
            </button>
          ))}
        </div>}
        <div className="asset-actions">
          <button type="button" disabled={!live || (onSolana && !sol.address)} onClick={() => setSheet("send")}><ArrowUpFromLine />Send</button>
          <button type="button" disabled={!live || (onSolana && !sol.address)} onClick={() => setSheet("receive")}><ArrowDownToLine />Receive</button>
          <Link to="/buy"><Banknote />Buy / Sell</Link>
        </div>
        {onSolana && wallet.solanaAddresses.length > 1 && <div className="wallet-switch" role="group" aria-label="Active Solana wallet">
          {wallet.solanaAddresses.map((a) => (
            <button key={a} type="button" aria-pressed={a === sol.address} onClick={() => wallet.selectSolanaAddress(a)}>{a.slice(0, 4)}…{a.slice(-4)}</button>
          ))}
        </div>}
        {onSolana && <p className="note">Swapping and buying on Solana are not available yet.</p>}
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
        {failed.length > 0 && <p className="error">Could not load {failed.join(", ")}. Tap refresh.</p>}
        {sol.failed && <p className="error">Could not load Solana. Tap refresh.</p>}
        {visible.length === 0 && solVisible.length === 0
          ? <div className="empty-state">{loading || sol.loading ? "Loading balances…"
              : onSolana ? "No funds on this network. Tap Receive to get your Solana address."
              : <>{chain ? "No funds on this network." : "No funds yet."} <Link to="/buy">Buy with local currency</Link> or receive crypto.</>}</div>
          : <ul className="token-list">{visible.map((t) => (
              <li key={tokenKey(t)}>
                <a href={explorerUrl(t.chainId, `address/${address}`)} target="_blank" rel="noreferrer" title="View history on explorer">
                  <div className="asset-id"><TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{getChain(t.chainId).name}</small></span></div>
                  <span><strong>{hidden ? "••••" : pretty(balances[tokenKey(t)], t.decimals)}</strong>
                    <small>{hidden ? "••••" : prices[tokenKey(t)] === undefined ? "--" : `$${(Number(formatUnits(balances[tokenKey(t)], t.decimals)) * prices[tokenKey(t)]).toFixed(2)}`}</small></span>
                </a>
              </li>))}
              {solVisible.map((t) => (
              <li key={`sol:${t.symbol}`}>
                <a href={`https://explorer.solana.com/address/${sol.address}`} target="_blank" rel="noreferrer" title="View history on explorer">
                  <div className="asset-id"><i className="token-icon" aria-hidden="true">{t.symbol.slice(0, 1)}</i><span><strong>{t.symbol}</strong><small>Solana</small></span></div>
                  <span><strong>{hidden ? "••••" : pretty(t.amount, t.decimals)}</strong>
                    <small>{hidden ? "••••" : t.price === undefined ? "--" : `$${(Number(formatUnits(t.amount, t.decimals)) * t.price).toFixed(2)}`}</small></span>
                </a>
              </li>))}
            </ul>}
      </div>}

      {sheet === "send" && sol.address && (onSolana || (!chain && held.length === 0 && solHeld.length > 0))
        ? <Suspense fallback={null}><SolanaSendSheet address={sol.address} balances={sol.balances} onClose={close} onSent={() => void sol.refresh()} /></Suspense>
        : sheet === "send" && <SendSheet balances={chain ? Object.fromEntries(Object.entries(balances).filter(([k]) => k.startsWith(`${chain}:`))) : balances} onClose={close} onSent={() => void refresh()} />}
      {sheet === "receive" && address && <ReceiveSheet address={address} solanaAddress={sol.address} startOnSolana={onSolana} onClose={close} />}
    </section>
  );
}
