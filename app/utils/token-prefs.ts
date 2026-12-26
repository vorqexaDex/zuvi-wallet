// Which tokens the user switched on or off. Public data only, synced between devices.
import { readCache, writeCache } from "./cache";
import { markChanged } from "./pending";
import { TOKENS, tokenKey, type Token } from "./chains";

export type TokenPrefs = Record<string, { on: boolean; token: Token }>;

const KEY = "zuvi-token-prefs";
const builtIn = new Set(TOKENS.map(tokenKey));

export const readTokenPrefs = () => readCache<TokenPrefs>(KEY) ?? {};

export function saveTokenPref(token: Token, on: boolean): TokenPrefs {
  const next = { ...readTokenPrefs(), [tokenKey(token)]: { on, token } };
  writeCache(KEY, next);
  markChanged("tokens", tokenKey(token));
  return next;
}

/** A token the user has not touched is listed only while they hold some. */
export const isListed = (prefs: TokenPrefs, token: Token, amount: bigint) => prefs[tokenKey(token)]?.on ?? amount > 0n;

/** Switched-on tokens beyond the built-in list. Their balances must be read even when zero. */
export const pinnedTokens = (prefs: TokenPrefs) =>
  Object.values(prefs).filter((p) => p.on && !builtIn.has(tokenKey(p.token))).map((p) => p.token);
