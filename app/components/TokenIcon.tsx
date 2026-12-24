import { useEffect, useState, type SyntheticEvent } from "react";
import { getChains } from "@lifi/sdk";
import { allTokens, lifi } from "../utils/lifi";
import { CHAINS, TOKENS, getChain, tokenKey, type Token } from "../utils/chains";
import { readCache, writeCache } from "../utils/cache";

const savedLogos = () => readCache<Record<string, string>>("zuvi-logos") ?? {};

const requests: Partial<Record<"chains" | "tokens", Promise<void>>> = {};

function keep(found: Record<string, string>) {
  writeCache("zuvi-logos", { ...savedLogos(), ...found });
}

// Network icons are loaded on their own: their list is tiny, the token list is not.
function loadChainLogos() {
  return requests.chains ??= getChains(lifi).then((chains) => {
    const logos: Record<string, string> = {};
    for (const c of chains) {
      if (!c.logoURI || !CHAINS.some((own) => own.id === c.id)) continue;
      logos[`chain:${c.id}`] = c.logoURI;
      new Image().src = c.logoURI; // ready before the network menu opens
    }
    keep(logos);
  }).catch(() => { delete requests.chains; });
}

function loadTokenLogos() {
  return requests.tokens ??= allTokens().then(({ tokens }) => {
    const logos: Record<string, string> = {};
    for (const t of TOKENS) {
      const url = tokens[t.chainId]?.find((x) => x.address.toLowerCase() === t.address.toLowerCase())?.logoURI;
      if (url) logos[tokenKey(t)] = url;
    }
    keep(logos);
  }).catch(() => { delete requests.tokens; });
}

/** Saved logos at once, then fresh ones as each list arrives. */
function useLogos(withTokens: boolean) {
  const [logos, setLogos] = useState(savedLogos);
  useEffect(() => {
    const update = () => setLogos(savedLogos());
    void loadChainLogos().then(update);
    if (withTokens) void loadTokenLogos().then(update);
  }, [withTokens]);
  return logos;
}

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

export function ChainIcon({ id }: { id: number }) {
  const logos = useLogos(false);
  const url = logos[`chain:${id}`];
  return url ? <img className="chain-icon" src={url} alt="" onError={hide} /> : null;
}

export function TokenIcon({ token }: { token: Token }) {
  const logos = useLogos(true);
  const logo = logos[tokenKey(token)] ?? token.logo;
  const chain = logos[`chain:${token.chainId}`];

  return (
    <i className="token-icon" aria-hidden="true">
      {token.symbol.slice(0, 1)}
      {logo && <img key={logo} className="token-logo" src={logo} alt="" onError={hide} />}
      {chain && <img key={chain} className="chain-badge" src={chain} alt="" title={getChain(token.chainId).name} onError={hide} />}
    </i>
  );
}
