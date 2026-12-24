import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, Check, Copy, Repeat } from "lucide-react";
import { Link } from "react-router-dom";
import { formatUnits } from "viem";
import { TokenIcon } from "./TokenIcon";
import { NATIVE, explorerUrl, getChain, type Token } from "../utils/chains";
import { pretty } from "../utils/amount";

export function AssetDetails({ token, amount, price, owner, hidden, live, onSend, onReceive }:
  { token: Token; amount: bigint; price?: number; owner: string; hidden: boolean; live: boolean; onSend(): void; onReceive(): void }) {
  const [copied, setCopied] = useState(false);
  const chain = getChain(token.chainId);
  const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 1 ? 6 : 2 });
  const copy = () => navigator.clipboard.writeText(token.address).then(() => setCopied(true)).catch(() => setCopied(false));

  return (
    <>
      <header className="asset-hero">
        <TokenIcon token={token} />
        <p className="asset-name">{token.symbol}<span>{chain.name}</span></p>
        <strong>{hidden ? "••••" : `${pretty(amount, token.decimals)} ${token.symbol}`}</strong>
        <small>{hidden ? "••••" : price === undefined ? "--" : usd(Number(formatUnits(amount, token.decimals)) * price)}</small>
      </header>
      <div className="quick-actions">
        <button type="button" disabled={!live || amount === 0n} onClick={onSend}><i><ArrowUpFromLine /></i>Send</button>
        <button type="button" disabled={!live} onClick={onReceive}><i><ArrowDownToLine /></i>Receive</button>
        <Link to="/swap" state={{ fromToken: token }}><i><Repeat /></i>Swap</Link>
      </div>
      <dl className="info-list">
        <div><dt>Price</dt><dd>{price === undefined ? "--" : usd(price)}</dd></div>
        <div><dt>Network</dt><dd>{chain.name}</dd></div>
        {token.address !== NATIVE && <div><dt>Contract</dt><dd>
          <button type="button" className="copy-chip" onClick={copy} aria-label="Copy contract address">
            {token.address.slice(0, 6)}…{token.address.slice(-4)}{copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </dd></div>}
      </dl>
      <a className="history-link" href={explorerUrl(token.chainId, `address/${owner}`)} target="_blank" rel="noreferrer">View history on explorer<ArrowUpRight size={15} /></a>
      {token.address !== NATIVE && <p className="note">Never send funds to the contract address.</p>}
    </>
  );
}
