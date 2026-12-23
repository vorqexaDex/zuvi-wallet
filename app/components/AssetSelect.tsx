import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { tokenKey, type Token } from "../utils/chains";
import { TokenIcon } from "./TokenIcon";
import { networkName } from "../utils/solana";
import { pretty } from "../utils/amount";

export function AssetSelect({ tokens, balances, value, onChange, disabled }:
  { tokens: Token[]; balances: Record<string, bigint>; value: Token; onChange(t: Token): void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = tokens.filter((t) => `${t.symbol} ${networkName(t.chainId)}`.toLowerCase().includes(q));
  const row = (t: Token) => <>
    <TokenIcon token={t} /><span><strong>{t.symbol}</strong><small>{networkName(t.chainId)}</small></span>
    <span className="asset-amount">{pretty(balances[tokenKey(t)] ?? 0n, t.decimals)}</span>
  </>;

  return (
    <div className="asset-select">
      <button type="button" className="asset-row asset-current" disabled={disabled} aria-expanded={open}
        onClick={() => { setOpen(!open); setQuery(""); }}>
        {row(value)}<ChevronDown size={16} />
      </button>
      {open && !disabled && <div className="asset-menu">
        <input className="text-input" placeholder="Search coin or network" aria-label="Search assets" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="asset-options">
          {shown.map((t) => (
            <button key={tokenKey(t)} type="button" className="asset-row" aria-pressed={tokenKey(t) === tokenKey(value)}
              onClick={() => { onChange(t); setOpen(false); }}>
              {row(t)}
            </button>
          ))}
          {shown.length === 0 && <p className="note">No match.</p>}
        </div>
      </div>}
    </div>
  );
}
