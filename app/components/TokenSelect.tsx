import { useMemo, useState } from "react";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react";
import { CHAINS, getChain, tokenKey, type Token } from "../utils/chains";
import { TokenIcon, ChainIcon } from "./TokenIcon";

const PAGE = 50;

export function TokenSelect({ label, value, onChange, disabled, tokens }:
  { label: string; value: Token; onChange(t: Token): void; disabled?: boolean; tokens: Token[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [chain, setChain] = useState(0);
  // The catalog has thousands of tokens, so draw them a page at a time.
  const [limit, setLimit] = useState(PAGE);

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
    setLimit(PAGE);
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
          <small>{getChain(value.chainId).name}{value.unverified ? " · Unverified" : ""}</small>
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
                onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); setLimit(PAGE); }}>
                  <X size={16} />
                </button>
              )}
            </label>

            <div className="chain-select swap-picker-chain-select">
              <button
                type="button"
                className="chain-pill"
                aria-expanded={false}
                onClick={(e) => {
                  const menu = e.currentTarget.nextElementSibling;
                  if (menu) {
                    menu.toggleAttribute("hidden");
                    e.currentTarget.setAttribute(
                      "aria-expanded",
                      String(!menu.hasAttribute("hidden"))
                    );
                  }
                }}
              >
                {chain ? <ChainIcon id={chain} /> : <Globe size={18} />}
                {chain ? getChain(chain).name : "All networks"}
                <ChevronDown size={14} />
              </button>
              <div className="chain-menu" hidden>
                {[{ id: 0, name: "All networks" }, ...CHAINS.map((c) => ({ id: c.id, name: getChain(c.id).name }))].map((network) => (
                  <button
                    key={network.id}
                    type="button"
                    aria-pressed={network.id === chain}
                    onClick={(e) => {
                      setChain(network.id);
                      setLimit(PAGE);
                      const menu = e.currentTarget.parentElement;
                      menu?.setAttribute("hidden", "");
                      menu?.previousElementSibling?.setAttribute("aria-expanded", "false");
                    }}
                  >
                    {network.id ? <ChainIcon id={network.id} /> : <Globe size={18} />}
                    {network.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="swap-picker-list">
              <div className="swap-picker-count">
                <span>Available assets</span>
                <span>{shown.length.toLocaleString()}</span>
              </div>
              {shown.slice(0, limit).map((t) => {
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
                      <small>{getChain(t.chainId).name}{t.unverified ? " · Unverified" : ""}</small>
                    </span>
                    {selected && <Check className="swap-picker-check" size={19} />}
                  </button>
                );
              })}
              {shown.length > limit && (
                <button type="button" className="secondary-button" onClick={() => setLimit((n) => n + PAGE)}>
                  Show more
                </button>
              )}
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
