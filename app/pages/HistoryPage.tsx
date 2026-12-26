import { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ExternalLink, History, X } from "lucide-react";
import { Link } from "react-router-dom";
import { formatUnits } from "viem";
import { ChainSelect } from "../components/ChainSelect";
import { useWallet } from "../wallet/context";
import { TOKENS, getChain, tokenKey } from "../utils/chains";
import { errorMessage } from "../utils/amount";
import { getVerifiedKeys } from "../utils/lifi";

type HistoryItem = {
  id: string;
  hash: string;
  chainId: number;
  network: string;
  explorer: string;
  timestamp: number;
  from: string;
  to: string;
  value: string;
  symbol: string;
  decimals: number;
  kind: "native" | "token";
  status: "success" | "failed";
  displayAmount?: string;
  contractAddress?: string;
};

function formatAmount(item: HistoryItem) {
  if (item.displayAmount) return item.displayAmount;

  try {
    const amount = formatUnits(BigInt(item.value), item.decimals);
    const [whole, fraction = ""] = amount.split(".");
    const trimmed = fraction.slice(0, 6).replace(/0+$/, "");
    const symbol = item.kind === "native"
      ? getChain(item.chainId).nativeCurrency.symbol
      : item.symbol || "TOKEN";

    return `${whole}${trimmed ? `.${trimmed}` : ""} ${symbol}`;
  } catch {
    return `Unknown ${item.symbol || "token"}`;
  }
}

export function HistoryPage() {
  const wallet = useWallet();
  const address = wallet.address;
  const live = Boolean(address);

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [chain, setChain] = useState(0);
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [hidden] = useState(() => localStorage.getItem("zuvi-hide-balance") === "1");

  const [verified, setVerified] = useState<Set<string>>();
  const [listFailed, setListFailed] = useState(false);
  const [showUnverified, setShowUnverified] = useState(false);

  useEffect(() => {
    let active = true;
    getVerifiedKeys()
      .then((keys) => { if (active) setVerified(keys); })
      .catch(() => { if (active) { setVerified(new Set(TOKENS.map(tokenKey))); setListFailed(true); } });
    return () => { active = false; };
  }, []);

  // Anyone can send a token with a copied name, so check the contract, not the symbol.
  const isUnverified = (item: HistoryItem) => item.kind === "token" &&
    !verified?.has(`${item.chainId}:${item.contractAddress?.toLowerCase()}`);

  const loadHistory = useCallback(async () => {
    if (!live || !address) {
      setItems([]);
      setWarnings([]);
      setError("");
      setLoading(false);
      return;
    }

    const cacheKey = `zuvi-history:${address.toLowerCase()}`;
    let cachedItems: HistoryItem[] = [];
    let cachedWarnings: string[] = [];
    let hasCache = false;

    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          items?: HistoryItem[];
          warnings?: string[];
        };
        if (Array.isArray(parsed.items)) {
          cachedItems = parsed.items;
          cachedWarnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
          hasCache = true;
        }
      }
    } catch {
      // Ignore unavailable or invalid cached data.
    }

    setItems(cachedItems);
    setWarnings(cachedWarnings);
    setLoading(!hasCache);
    setError("");

    try {
      const accessToken = await wallet.getAccessToken();
      if (!accessToken) throw new Error("Please sign in again to view transaction history.");

      const response = await fetch("/api/history", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ address })
      });

      const data = await response.json() as {
        items?: HistoryItem[];
        errors?: string[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          response.status === 401 ? "Please sign in again." :
          response.status === 429 ? "Too many tries. Wait a minute, then refresh." :
          "History is unavailable right now. Try again shortly.");
      }

      const freshItems = Array.isArray(data.items) ? data.items : [];
      const freshWarnings = Array.isArray(data.errors) ? data.errors : [];

      setItems(freshItems);
      setWarnings(freshWarnings);

      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({
          items: freshItems,
          warnings: freshWarnings
        }));
      } catch {
        // Continue if session storage is unavailable.
      }
    } catch (err) {
      if (!hasCache) {
        setItems([]);
        setWarnings([]);
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [address, live, wallet.getAccessToken]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const onChain = items.filter((item) => !chain || item.chainId === chain);
  // If the token list failed, show everything (labelled) rather than hide real tokens.
  const filtered = onChain.filter((item) => showUnverified || listFailed || !isUnverified(item));
  const unverifiedCount = onChain.filter(isUnverified).length;

  return (
    <section className="screen history-page">
      <div className="section-title">
        <h2><History size={19} />Transactions</h2>
        <button
          type="button"
          className="icon-button"
          onClick={() => void loadHistory()}
          disabled={!live || loading}
          aria-label="Refresh transactions"
        >
          <History size={16} />
        </button>
      </div>

      <Link to="/wallet" className="history-back">← Back to wallet</Link>

      {address && <ChainSelect value={chain} onChange={setChain} />}

      {!live
        ? <div className="empty-state">Connect your wallet to view transaction history.</div>
        : error
          ? <p className="error">{error}</p>
          : <>
              {warnings.length > 0 && (
                <p className="note">
                  Some transactions may be missing. Try refreshing shortly.
                </p>
              )}

              {!verified || (loading && items.length === 0)
                ? <div className="empty-state">Loading transactions…</div>
                : filtered.length === 0
                  ? <div className="empty-state">
                      {loading ? "Checking transactions…" : "No transactions found on this network."}
                    </div>
                  : <div className="history-cards">
                      {filtered.map((item) => {
                        const outgoing = item.from.toLowerCase() === address!.toLowerCase();

                        return (
                          <button
                            type="button"
                            className="history-card"
                            key={item.id}
                            onClick={() => setSelected(item)}
                          >
                            <span className="history-direction">
                              {outgoing ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}
                            </span>
                            <span className="history-description">
                              <strong>{outgoing ? "Sent" : "Received"} {item.kind === "token" ? item.symbol : getChain(item.chainId).nativeCurrency.symbol}</strong>
                              <small>{isUnverified(item) ? "Unverified token · " : ""}{item.network} · {new Date(item.timestamp * 1000).toLocaleString()}</small>
                            </span>
                            <span className="history-amount">
                              <strong>{hidden ? "••••" : `${outgoing ? "−" : "+"}${formatAmount(item)}`}</strong>
                              <small className={item.status === "failed" ? "history-failed" : ""}>
                                {item.status === "failed" ? "Failed" : "Completed"}
                              </small>
                            </span>
                          </button>
                        );
                      })}
                    </div>}

              {verified && !listFailed && unverifiedCount > 0 && (
                <button type="button" className="link" onClick={() => setShowUnverified((v) => !v)}>
                  {showUnverified ? "Hide" : "Show"} unverified tokens ({unverifiedCount})
                </button>
              )}
            </>}

      {selected && (
        <div className="history-detail-backdrop" onClick={() => setSelected(null)}>
          <div
            className="history-detail"
            role="dialog"
            aria-modal="true"
            aria-label="Transaction details"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="section-title">
              <h2>Transaction details</h2>
              <button type="button" className="icon-button" onClick={() => setSelected(null)} aria-label="Close details">
                <X size={18} />
              </button>
            </div>

            <div className="history-detail-amount">
              {hidden ? "••••" : formatAmount(selected)}
            </div>

            {isUnverified(selected) && <p className="error">Unverified token. It may be fake. Do not visit links in its name.</p>}

            <p className="history-detail-status">
              {selected.status === "failed" ? "Failed" : "Completed"}
            </p>

            <div className="history-detail-row">
              <span>Network</span><strong>{selected.network}</strong>
            </div>
            <div className="history-detail-row">
              <span>Type</span><strong>{selected.kind === "native" ? "Native transfer" : "Token transfer"}</strong>
            </div>
            <div className="history-detail-row">
              <span>From</span><strong>{selected.from || "Not available"}</strong>
            </div>
            <div className="history-detail-row">
              <span>To</span><strong>{selected.to || "Not available"}</strong>
            </div>
            <div className="history-detail-row">
              <span>Date</span><strong>{new Date(selected.timestamp * 1000).toLocaleString()}</strong>
            </div>
            <div className="history-detail-row">
              <span>Transaction hash</span><strong className="history-hash">{selected.hash}</strong>
            </div>

            <a
              className="history-explorer-link"
              href={`${selected.explorer}/tx/${selected.hash}`}
              target="_blank"
              rel="noreferrer"
            >
              View on block explorer <ExternalLink size={15} />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
