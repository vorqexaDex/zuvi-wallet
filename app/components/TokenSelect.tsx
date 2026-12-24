import { useMemo, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { CHAINS, getChain, tokenKey, type Token } from "../utils/chains";
import { TokenIcon, ChainIcon } from "./TokenIcon";

export function TokenSelect({ label, value, onChange, disabled, tokens }:
  { label: string; value: Token; onChange(t: Token): void; disabled?: boolean; tokens: Token[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [chain, setChain] = useState(0);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tokens.filter((t) => {
      const network = getChain(t.chainId).name;
      return (!chain || t.chainId === chain) &&
        (!q || t.symbol.toLowerCase().includes(q) || t.name?.toLowerCase().includes(q) ||
          network.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q));
    });
  }, [tokens, query, chain]);

  function close() {
    setOpen(false);
    setQuery("");
    setChain(0);
  }

  return (
    <>
      <button
        type="button"
        className="swap-token-trigger"
        disabled={disabled}
        aria-label={`Choose ${label} asset`}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <TokenIcon token={value} />
        <span className="swap-token-current">
          <strong>{value.symbol}</strong>
          <small>{getChain(value.chainId).name}</small>
        </span>
        <ChevronDown className="swap-token-chevron" size={19} />
      </button>

      {open && (
        <div className="swap-picker-backdrop" onMouseDown={close}>
          <section
            className="swap-picker"
            role="dialog"
            aria-modal="true"
            aria-label={`Select ${label} asset`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="swap-picker-grip" />
            <header className="swap-picker-header">
              <div>
                <h2>Select asset</h2>
                <p>Choose a token to {label === "From" ? "swap from" : "receive"}.</p>
              </div>
              <button type="button" className="swap-picker-close" aria-label="Close" onClick={close}>
                <X size={19} />
              </button>
            </header>

            <label className="swap-picker-search">
              <Search size={18} />
              <input
                autoFocus
                type="search"
                placeholder="Search token or paste address"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X size={16} />
                </button>
              )}
            </label>

            <div className="swap-picker-networks" aria-label="Filter by network">
              <button
                type="button"
                className={!chain ? "active" : ""}
                onClick={() => setChain(0)}
              >
                All networks
              </button>
              {CHAINS.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  className={chain === c.id ? "active" : ""}
                  onClick={() => setChain(c.id)}
                >
                  <ChainIcon id={c.id} />
                  {c.name}
                </button>
              ))}
            </div>

            <div className="swap-picker-list">
              <div className="swap-picker-count">
                <span>Available assets</span>
                <span>{shown.length.toLocaleString()}</span>
              </div>
              {shown.slice(0, 20).map((t) => {
                const selected = tokenKey(t) === tokenKey(value);
                return (
                  <button
                    type="button"
                    key={tokenKey(t)}
                    className={`swap-picker-item${selected ? " selected" : ""}`}
                    onClick={() => {
                      onChange(t);
                      close();
                    }}
                  >
                    <TokenIcon token={t} />
                    <span className="swap-picker-token-info">
                      <strong>{t.symbol}</strong>
                      <small>{getChain(t.chainId).name}</small>
                    </span>
                    {selected && <Check className="swap-picker-check" size={19} />}
                  </button>
                );
              })}
              {shown.length === 0 && (
                <div className="swap-picker-empty">
                  <Search size={25} />
                  <strong>No assets found</strong>
                  <span>Try another token name or network.</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
