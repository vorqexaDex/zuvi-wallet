import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, KeyRound, LogOut, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { SendSheet } from "../components/SendSheet";
import { ReceiveSheet } from "../components/ReceiveSheet";
import { ConnectButton } from "../components/ConnectPrompt";
import { TOKENS, explorerUrl, getChain, tokenKey } from "../utils/chains";
import { getPrices } from "../utils/lifi";
import { pretty } from "../utils/amount";
import { formatUnits, type Address } from "viem";
import { ImportSheet } from "../components/ImportSheet";

export function WalletPage() {
  const wallet = useWallet();
  const { address } = wallet;
  const { balances, loading, failed, refresh } = useBalances(address);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [sheet, setSheet] = useState<"send" | "receive" | "import">();
  const close = useCallback(() => setSheet(undefined), []);

  useEffect(() => { if (address) getPrices().then(setPrices).catch(() => setPrices({})); }, [address]);

  const held = TOKENS.filter((t) => (balances[tokenKey(t)] ?? 0n) > 0n);
  const unpriced = held.some((t) => prices[tokenKey(t)] === undefined);
  const total = held.reduce((sum, t) => sum + Number(formatUnits(balances[tokenKey(t)], t.decimals)) * (prices[tokenKey(t)] ?? 0), 0);
  const known = Boolean(address) && !loading && !unpriced && failed.length === 0;

  return (
    <section className="screen">
      <div className="wallet-main">
      <div className="balance-card">
        <span>Total balance</span>
        <strong>{known ? total.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "--"}</strong>
        <small>{address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "Create your wallet with Google, X or email"}</small>
      </div>

      {!address && <ConnectButton />}
      {address && <>
        {wallet.addresses.length > 1 && <select className="text-input" aria-label="Active wallet" value={address} onChange={(e) => wallet.selectAddress(e.target.value as Address)}>
          {wallet.addresses.map((a) => <option key={a} value={a}>{a.slice(0, 6)}…{a.slice(-4)}</option>)}
        </select>}
        <div className="asset-actions">
          <button type="button" onClick={() => setSheet("send")}><ArrowUpFromLine />Send</button>
          <button type="button" onClick={() => setSheet("receive")}><ArrowDownToLine />Receive</button>
          <Link to="/buy"><Banknote />Buy / Sell</Link>
        </div>
      </>}
      </div>
      {address && <div className="wallet-side">
        <div className="section-title">
          <h2>Assets</h2>
          <button type="button" className="icon-button" onClick={() => void refresh()} aria-label="Refresh balances"><RefreshCw size={15} className={loading ? "spin" : ""} /></button>
        </div>
        {failed.length > 0 && <p className="error">Could not load {failed.join(", ")}. Tap refresh.</p>}
        {held.length === 0
          ? <div className="empty-state">{loading ? "Loading balances…" : <>No funds yet. <Link to="/buy">Buy with local currency</Link> or receive crypto.</>}</div>
          : <ul className="token-list">{held.map((t) => (
              <li key={tokenKey(t)}>
                <a href={explorerUrl(t.chainId, `address/${address}`)} target="_blank" rel="noreferrer" title="View history on explorer">
                  <span><strong>{t.symbol}</strong><small>{getChain(t.chainId).name}</small></span>
                  <span><strong>{pretty(balances[tokenKey(t)], t.decimals)}</strong>
                    <small>{prices[tokenKey(t)] === undefined ? "--" : `$${(Number(formatUnits(balances[tokenKey(t)], t.decimals)) * prices[tokenKey(t)]).toFixed(2)}`}</small></span>
                </a>
              </li>))}
            </ul>}
        <div className="account-actions">
          <button type="button" onClick={() => setSheet("import")}><KeyRound size={14} /> Import wallet</button>
          <button type="button" onClick={wallet.exportKey}><KeyRound size={14} /> Export private key</button>
          <button type="button" onClick={wallet.logout}><LogOut size={14} /> Sign out</button>
        </div>
      </div>}

      {sheet === "import" && <ImportSheet onClose={close} />}
      {sheet === "send" && <SendSheet balances={balances} onClose={close} onSent={() => void refresh()} />}
      {sheet === "receive" && address && <ReceiveSheet address={address} onClose={close} />}
    </section>
  );
}
