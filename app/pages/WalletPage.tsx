import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, History, Banknote, Plus, Trash2, RefreshCw, Eye, EyeOff } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChainSelect } from "../components/ChainSelect";
import { TokenIcon } from "../components/TokenIcon";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { SendSheet } from "../components/SendSheet";
import { AddressChip } from "../components/AddressChip";
import { RemoveSheet } from "../components/RemoveSheet";
import { ReceiveSheet } from "../components/ReceiveSheet";
import { AssetDetails } from "../components/AssetDetails";
import { AssetCard } from "../components/AssetCard";
import { useEvmExtra } from "../wallet/useEvmExtra";
import { ConnectButton } from "../components/ConnectPrompt";
import { TOKENS, getChain, tokenKey, type Token } from "../utils/chains";
import { getPrices } from "../utils/lifi";
import { holdingRank, pretty } from "../utils/amount";
import { formatUnits, type Address } from "viem";
import { isListed, pinnedTokens, readTokenPrefs } from "../utils/token-prefs";
import { LAST_ADDRESS, readCache, writeCache } from "../utils/cache";

export function WalletPage() {
  const wallet = useWallet();
  // While sign-in loads, show the last wallet read-only. `live` means it is really connected.
  const live = Boolean(wallet.address);
  const address = wallet.address ?? (wallet.ready ? undefined : readCache<Address>(LAST_ADDRESS));
  const { balances, loading, failed, refresh } = useBalances(address);
  const [prices, setPrices] = useState<Record<string, number>>(() => readCache("zuvi-prices") ?? {});
  const [sheet, setSheet] = useState<"send" | "receive" | "remove">();
  const [chain, setChain] = useState(0);
  const [hidden, setHidden] = useState(() => localStorage.getItem("zuvi-hide-balance") === "1");
  const toggleHidden = () => { localStorage.setItem("zuvi-hide-balance", hidden ? "0" : "1"); setHidden(!hidden); };
  const [prefs] = useState(readTokenPrefs);
  const pinned = useMemo(() => pinnedTokens(prefs), [prefs]);
  const evm = useEvmExtra(address, pinned);
  const close = useCallback(() => setSheet(undefined), []);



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
  // The switches only choose what is listed. The total still counts everything held.
  const listed = [...TOKENS, ...extraTokens].filter((t) => isListed(prefs, t, allBalances[tokenKey(t)] ?? 0n));
  const worth = (t: Token) => holdingRank(allBalances[tokenKey(t)], t.decimals, allPrices[tokenKey(t)]);
  const visible = listed.filter((t) => !chain || t.chainId === chain).sort((a, b) => worth(b) - worth(a));
  const unpriced = held.some((t) => allPrices[tokenKey(t)] === undefined);
  const total = held.reduce((sum, t) => sum + Number(formatUnits(allBalances[tokenKey(t)], t.decimals)) * (allPrices[tokenKey(t)] ?? 0), 0);
  const known = Boolean(address) && TOKENS.every((t) => balances[tokenKey(t)] !== undefined) && !unpriced && failed.length === 0;

  const { asset } = useParams();
  const selected = asset ? [...TOKENS, ...extraTokens].find((t) => tokenKey(t) === asset) : undefined;
  const navigate = useNavigate();
  const { key } = useLocation();
  // Go back when the card was opened from the wallet, so Back does not reopen it.
  const closeAsset = () => { setSheet(undefined); if (key === "default") navigate("/wallet", { replace: true }); else navigate(-1); };

  return (
    <section className="screen">
      <div className="wallet-main">
      {address && <ChainSelect value={chain} onChange={setChain} />}
      <div className="balance-card">
        <span>Total balance
          <button type="button" className="eye-button" onClick={toggleHidden} aria-label={hidden ? "Show balances" : "Hide balances"}>{hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </span>
        <strong>{hidden ? "••••" : known ? total.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "--"}</strong>
        {address
          ? <div className="balance-meta">
              <AddressChip key={address} address={address} />
            </div>
          : <small>Create your wallet with Google, X or email</small>}
      </div>

      {!address && <ConnectButton />}
      {address && <>
        {wallet.addresses.length > 1 && <div className="wallet-switch" role="group" aria-label="Active wallet">
          {wallet.addresses.map((a) => (
            <button key={a} type="button" aria-pressed={a === address} onClick={() => wallet.selectAddress(a)}>
              {a.slice(0, 6)}…{a.slice(-4)}
            </button>
          ))}
        </div>}
        {(wallet.addresses.length > 1 || wallet.removed.length > 0) && <div className="wallet-manage">
          {wallet.addresses.length > 1 && <button type="button" className="remove-link" onClick={() => setSheet("remove")}><Trash2 size={14} />Remove wallet</button>}
          {wallet.removed.length > 0 && <button type="button" className="link" onClick={wallet.restoreWallets}>Restore removed ({wallet.removed.length})</button>}
        </div>}
        <div className="asset-actions">
          <button type="button" disabled={!live} onClick={() => setSheet("send")}><ArrowUpFromLine />Send</button>
          <button type="button" disabled={!live} onClick={() => setSheet("receive")}><ArrowDownToLine />Receive</button>
          <Link to="/buy"><Banknote />Buy / Sell</Link>
        </div>
      </>}
      </div>
      {address && <div className="wallet-side">
        <div className="section-title">
          <h2>Assets</h2>
          <div className="top-actions">
            <button type="button" className="icon-button" onClick={refreshAll} aria-label="Refresh balances"><RefreshCw size={15} className={loading ? "spin" : ""} /></button>
            <Link to="/tokens" className="icon-button add-token" aria-label="Manage tokens" title="Manage tokens"><Plus size={18} /></Link>
          </div>
        </div>
        {failed.length > 0 && <p className="error">Could not load {failed.join(", ")}. Tap refresh.</p>}
        {evm.failed.length > 0 && <p className="note">Could not check other tokens on {evm.failed.join(", ")}.</p>}
        {visible.length === 0
          ? <div className="empty-state">{loading ? "Loading balances…" : <>{held.some((t) => !chain || t.chainId === chain) ? "Your tokens are switched off. Tap + to show them." : <>{chain ? "No funds on this network." : "No funds yet."} <Link to="/buy">Buy with local currency</Link> or receive crypto.</>}</>}</div>
          : <ul className="token-list">{visible.map((t) => (
              <li key={tokenKey(t)}>
                <Link to={`/wallet/${tokenKey(t)}`}>
                  <div className="asset-id"><TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{getChain(t.chainId).name}</small></span></div>
                  <span><strong>{hidden ? "••••" : allBalances[tokenKey(t)] === undefined ? "--" : pretty(allBalances[tokenKey(t)], t.decimals)}</strong>
                    <small>{hidden ? "••••" : allPrices[tokenKey(t)] === undefined || allBalances[tokenKey(t)] === undefined ? "--" : `$${(Number(formatUnits(allBalances[tokenKey(t)], t.decimals)) * allPrices[tokenKey(t)]).toFixed(2)}`}</small></span>
                </Link>
              </li>))}
            </ul>}
      </div>}

      {address && <Link to="/history" className="history-tab">
        <History size={16} /> Transactions <span>View all →</span>
      </Link>}

      {asset && <AssetCard key={asset} label={selected ? `${selected.symbol} details` : "Asset details"} covered={Boolean(sheet)} onClose={closeAsset}>
        {selected && address
          ? <AssetDetails token={selected} amount={allBalances[asset] ?? 0n} price={allPrices[asset]} owner={address}
              hidden={hidden} live={live} onSend={() => setSheet("send")} onReceive={() => setSheet("receive")} />
          : <p className="note">Looking for this asset…</p>}
      </AssetCard>}

      {sheet === "send" && <SendSheet balances={chain && !asset ? Object.fromEntries(Object.entries(allBalances).filter(([k]) => k.startsWith(`${chain}:`))) : allBalances} extraTokens={extraTokens} initial={asset ? selected : undefined} onClose={close} onSent={refreshAll} />}
      {sheet === "remove" && live && address && <RemoveSheet address={address} balance={known && !loading && evm.failed.length === 0 ? total : undefined} onClose={close} />}
      {sheet === "receive" && address && <ReceiveSheet address={address} onClose={close} />}
    </section>
  );
}
