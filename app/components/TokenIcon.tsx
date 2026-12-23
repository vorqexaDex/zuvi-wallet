import { useEffect, useState, type SyntheticEvent } from "react";
import { ChainType, getChains, getTokens } from "@lifi/sdk";
import { lifi } from "../utils/lifi";
import { SOLANA_ASSETS, SOLANA_ID, networkName } from "../utils/solana";
import { CHAINS, TOKENS, tokenKey, type Token } from "../utils/chains";
import { readCache, writeCache } from "../utils/cache";

const savedLogos = () => readCache<Record<string, string>>("zuvi-logos") ?? {};

let cache: Promise<Record<string, string>> | undefined;

function loadLogos() {
  cache ??= Promise.all([getTokens(lifi, { chains: CHAINS.map((c) => c.id) }), getChains(lifi, { chainTypes: [ChainType.EVM, ChainType.SVM] }),
    // Separate and optional, so a Solana failure never hides the other logos.
    getTokens(lifi, { chains: [SOLANA_ID] }).catch(() => undefined)])
    .then(([{ tokens }, chains, solana]) => {
      const logos: Record<string, string> = {};
      for (const t of TOKENS) {
        const url = tokens[t.chainId]?.find((x) => x.address.toLowerCase() === t.address.toLowerCase())?.logoURI;
        if (url) logos[tokenKey(t)] = url;
      }
      for (const t of SOLANA_ASSETS) {
        const url = solana?.tokens[SOLANA_ID]?.find((x) => x.address === t.address)?.logoURI;
        if (url) logos[tokenKey(t)] = url;
      }
      for (const c of chains) if (c.logoURI) logos[`chain:${c.id}`] = c.logoURI;
      writeCache("zuvi-logos", logos);
      return logos;
    })
    .catch(() => { cache = undefined; return savedLogos(); });
  return cache;
}

const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = "none"; };

export function ChainIcon({ id }: { id: number }) {
  const [logos, setLogos] = useState(savedLogos);
  useEffect(() => { void loadLogos().then(setLogos); }, []);
  const url = logos[`chain:${id}`];
  return url ? <img className="chain-icon" src={url} alt="" onError={hide} /> : null;
}

export function TokenIcon({ token }: { token: Token }) {
  const [logos, setLogos] = useState(savedLogos);
  useEffect(() => { void loadLogos().then(setLogos); }, []);
  const logo = token.logo ?? logos[tokenKey(token)];
  const chain = logos[`chain:${token.chainId}`];

  return (
    <i className="token-icon" aria-hidden="true">
      {token.symbol.slice(0, 1)}
      {logo && <img key={logo} className="token-logo" src={logo} alt="" onError={hide} />}
      {chain && <img key={chain} className="chain-badge" src={chain} alt="" title={networkName(token.chainId)} onError={hide} />}
    </i>
  );
}
