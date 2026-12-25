import type { SyntheticEvent } from "react";
import { CHAINS, TOKENS, getChain, tokenKey, type Token } from "../utils/chains";

// Icons for the built-in coins and networks ship with the app, so they never wait on LI.FI.
// Matched by token address, not symbol, so a fake "USDT" never gets the real icon.
const bundled: Record<string, string> = Object.fromEntries([
  ...TOKENS.map((t) => [tokenKey(t), `/icons/${t.symbol.toLowerCase()}.svg`]),
  ...CHAINS.map((c) => [`chain:${c.id}`, `/icons/chain-${c.id}.svg`])
]);

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

export function ChainIcon({ id }: { id: number }) {
  const url = bundled[`chain:${id}`];
  return url ? <img className="chain-icon" src={url} alt="" onError={hide} /> : null;
}

export function TokenIcon({ token }: { token: Token }) {
  const logo = bundled[tokenKey(token)] ?? token.logo;
  const chain = bundled[`chain:${token.chainId}`];

  return (
    <i className="token-icon" aria-hidden="true">
      {token.symbol.slice(0, 1)}
      {logo && <img key={logo} className="token-logo" src={logo} alt="" onError={hide} />}
      {chain && <img key={chain} className="chain-badge" src={chain} alt="" title={getChain(token.chainId).name} onError={hide} />}
    </i>
  );
}
