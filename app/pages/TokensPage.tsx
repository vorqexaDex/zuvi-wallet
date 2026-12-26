import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { formatUnits, type Address } from "viem";
import { ChainSelect } from "../components/ChainSelect";
import { TokenIcon } from "../components/TokenIcon";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { useEvmExtra } from "../wallet/useEvmExtra";
import { CHAINS, NATIVE, NATIVE_ALIASES, TOKENS, getChain, tokenKey, type Token } from "../utils/chains";
import { allTokens } from "../utils/lifi";
import { useSynced } from "../wallet/useSynced";
import { isListed, pinnedTokens, readTokenPrefs, saveTokenPref } from "../utils/token-prefs";
import { holdingRank, pretty } from "../utils/amount";

interface Entry { token: Token; name: string; price?: number }

/** Rows drawn at once. The full list has thousands of tokens. */
const LIMIT = 80;

/** Built-in tokens, then every token LI.FI marks verified and has a price for. */
async function loadCatalog(): Promise<Entry[]> {
  const { tokens } = await allTokens();
  const entries = new Map<string, Entry>(TOKENS.map((token) => [tokenKey(token), { token, name: token.symbol }]));
  for (const chain of CHAINS) {
    for (const t of tokens[chain.id] ?? []) {
      const key = `${chain.id}:${t.address.toLowerCase()}`;
      if (NATIVE_ALIASES.has(key)) continue;
      const known = entries.get(key);
      const price = Number(t.priceUSD) || undefined;
      if (known) entries.set(key, { token: known.token, name: t.name, price });
      else if (t.verificationStatus === "verified" && price && !/^0x0{40}$/.test(t.address))
        entries.set(key, { name: t.name, price, token: { chainId: chain.id, symbol: t.symbol, decimals: t.decimals, address: t.address as Address, logo: t.logoURI } });
    }
  }
  return [...entries.values()];
}

export function TokensPage() {
  const wallet = useWallet();
  const { address } = wallet;
  const [prefs, setPrefs] = useState(readTokenPrefs);
  useSynced(() => setPrefs(readTokenPrefs()));
  const [catalog, setCatalog] = useState<Entry[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [chain, setChain] = useState(0);
  const { balances } = useBalances(address);
  const pinned = useMemo(() => pinnedTokens(readTokenPrefs()), []);
  const { extra } = useEvmExtra(address, pinned);

  useEffect(() => {
    setError(false);
    loadCatalog().then(setCatalog).catch(() => setError(true));
  }, [attempt]);

  const amounts = { ...balances };
  extra.forEach((h) => { amounts[tokenKey(h.token)] = h.amount; });

  // While sign-in loads, stay here. Guests have no assets to manage.
  if (wallet.ready && !address) return <Navigate to="/wallet" replace />;

  const list = catalog ?? TOKENS.map((token) => ({ token, name: token.symbol }) as Entry);
  const query = search.trim().toLowerCase();
  const matches = list.filter(({ token, name }) =>
    (!chain || token.chainId === chain) &&
    (!query || token.symbol.toLowerCase().includes(query) || name.toLowerCase().includes(query) ||
      (token.address !== NATIVE && token.address.toLowerCase().includes(query))));
  // Order by money held, never by the switches, so rows do not jump when tapped.
  const worth = ({ token, price }: Entry) => holdingRank(amounts[tokenKey(token)], token.decimals, price);
  const rows = [...matches].sort((a, b) => worth(b) - worth(a)).slice(0, LIMIT);

  return (
    <section className="screen">
      <Link to="/wallet" className="back-link"><ArrowLeft size={18} />Wallet</Link>
      <h1>Manage tokens</h1>
      <div className="search">
        <Search size={18} />
        <input type="search" aria-label="Search by name or contract" placeholder="Token name or contract" autoComplete="off" spellCheck={false}
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <ChainSelect value={chain} onChange={setChain} />
      {error && <p className="error">Could not load the full token list. <button type="button" className="link" onClick={() => setAttempt((n) => n + 1)}>Retry</button></p>}
      {!catalog && !error && <p className="note">Loading all tokens…</p>}
      <ul className="manage-list">
        {rows.map(({ token, name, price }) => {
          const key = tokenKey(token);
          const amount = amounts[key];
          const on = isListed(prefs, token, amount ?? 0n);
          return (
            <li key={key}>
              <label>
                <TokenIcon token={token} />
                <span className="manage-name">
                  <strong>{token.symbol}</strong>
                  <small>{name !== token.symbol ? `${name} · ` : ""}{getChain(token.chainId).name}</small>
                  {token.address !== NATIVE && <small>{token.address.slice(0, 6)}…{token.address.slice(-4)}</small>}
                </span>
                {amount !== undefined && amount > 0n && <span className="manage-amount">
                  <strong>{pretty(amount, token.decimals)}</strong>
                  {price !== undefined && <small>${(Number(formatUnits(amount, token.decimals)) * price).toFixed(2)}</small>}
                </span>}
                <input type="checkbox" role="switch" className="switch" aria-label={`Show ${token.symbol} on ${getChain(token.chainId).name} in assets`}
                  checked={on} onChange={(e) => setPrefs(saveTokenPref(token, e.target.checked))} />
              </label>
            </li>
          );
        })}
      </ul>
      {catalog && matches.length === 0 && <p className="note">No supported token matches that.</p>}
      {matches.length > LIMIT && <p className="note">Showing {LIMIT} of {matches.length.toLocaleString("en-US")}. Search to find more.</p>}
    </section>
  );
}
