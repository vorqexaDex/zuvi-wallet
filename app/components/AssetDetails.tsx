import { useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUpFromLine, Repeat } from "lucide-react";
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
      <Link to="/wallet" className="link"><ArrowLeft size={14} />Back</Link>
      <div className="asset-id"><TokenIcon token={token} /><span><strong>{token.symbol}</strong><small>{chain.name}</small></span></div>
      <div className="balance-card">
        <span>Your balance</span>
        <strong>{hidden ? "••••" : `${pretty(amount, token.decimals)} ${token.symbol}`}</strong>
        <small>{hidden ? "••••" : price === undefined ? "--" : usd(Number(formatUnits(amount, token.decimals)) * price)}</small>
      </div>
      <div className="asset-actions">
        <button type="button" disabled={!live || amount === 0n} onClick={onSend}><ArrowUpFromLine />Send</button>
        <button type="button" disabled={!live} onClick={onReceive}><ArrowDownToLine />Receive</button>
        <Link to="/swap"><Repeat />Swap</Link>
      </div>
      <dl className="details">
        <div><dt>Price</dt><dd>{price === undefined ? "--" : usd(price)}</dd></div>
        <div><dt>Network</dt><dd>{chain.name}</dd></div>
        {token.address !== NATIVE && <div><dt>Contract</dt><dd>
          {token.address.slice(0, 6)}…{token.address.slice(-4)}{" "}
          <button type="button" className="link" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        </dd></div>}
      </dl>
      {token.address !== NATIVE && <p className="note">Never send funds to the contract address.</p>}
      <p className="note"><a href={explorerUrl(token.chainId, `address/${owner}`)} target="_blank" rel="noreferrer">View history on explorer</a></p>
    </>
  );
}
