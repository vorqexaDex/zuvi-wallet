import { createPublicClient, fallback, http, type Address, type Chain } from "viem";
import { getRuntimeConfig } from "./runtime-config";
import { arbitrum, base, bsc, celo, mainnet, optimism, polygon } from "viem/chains";

export const NATIVE: Address = "0x0000000000000000000000000000000000000000";

export interface Token {
  chainId: number;
  symbol: string;
  name?: string;
  address: Address;
  decimals: number;
  logo?: string; // only for tokens found beyond the built-in list
  unverified?: boolean;
}

// Order matters: the first chain is the default.
export const CHAINS: Chain[] = [base, celo, polygon, bsc, arbitrum, optimism, mainnet];

const erc20 = (chainId: number, symbol: string, address: Address, decimals = 6): Token =>
  ({ chainId, symbol, address, decimals });
const native = (chain: Chain): Token =>
  ({ chainId: chain.id, symbol: chain.nativeCurrency.symbol, address: NATIVE, decimals: 18 });

// CELO's ERC-20 contract shares the native coin's balance, so listing both counts it twice.
// Verified on celoscan.io ("Celo native asset").
export const NATIVE_ALIASES = new Set([`${celo.id}:0x471ece3750da237f93b8e339c536989b8978a438`]);

export const TOKENS: Token[] = [
  native(base),
  erc20(base.id, "USDC", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"),
  erc20(base.id, "USDT", "0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2"),
  native(celo),
  erc20(celo.id, "USDT", "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e"),
  erc20(celo.id, "USDC", "0xcebA9300f2b948710d2653dD7B07f33A8B32118C"),
  native(polygon),
  erc20(polygon.id, "USDT", "0xc2132D05D31c914a87C6611C10748AEb04B58e8F"),
  erc20(polygon.id, "USDC", "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359"),
  native(bsc),
  erc20(bsc.id, "USDT", "0x55d398326f99059fF775485246999027B3197955", 18),
  erc20(bsc.id, "USDC", "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", 18),
  native(arbitrum),
  erc20(arbitrum.id, "USDC", "0xaf88d065e77c8cC2239327C5EDb3A432268e5831"),
  erc20(arbitrum.id, "USDT", "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9"),
  native(optimism),
  erc20(optimism.id, "USDC", "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85"),
  erc20(optimism.id, "USDT", "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58"),
  native(mainnet),
  erc20(mainnet.id, "USDC", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"),
  erc20(mainnet.id, "USDT", "0xdAC17F958D2ee523a2206206994597C13D831ec7")
];

export const tokenKey = (t: Token) => `${t.chainId}:${t.address.toLowerCase()}`;
export const getChain = (id: number) => CHAINS.find((c) => c.id === id)!;
export const tokensOn = (chainId: number) => TOKENS.filter((t) => t.chainId === chainId);
export const explorerUrl = (chainId: number, path: string) =>
  `${getChain(chainId).blockExplorers!.default.url}/${path}`;

const clients = new Map<number, ReturnType<typeof createPublicClient>>();
const RPC_SETTING: Record<number, `VITE_RPC_${string}` & keyof ReturnType<typeof getRuntimeConfig>> = {
  [base.id]: "VITE_RPC_BASE", [celo.id]: "VITE_RPC_CELO", [polygon.id]: "VITE_RPC_POLYGON", [bsc.id]: "VITE_RPC_BNB",
  [arbitrum.id]: "VITE_RPC_ARBITRUM", [optimism.id]: "VITE_RPC_OPTIMISM", [mainnet.id]: "VITE_RPC_ETHEREUM"
};

export function publicClient(chainId: number) {
  let client = clients.get(chainId);
  if (!client) {
    const own = getRuntimeConfig()[RPC_SETTING[chainId]]?.trim();
    // Your own server first; the public one is the backup.
    const transport = own?.startsWith("https://") ? fallback([http(own), http()]) : http();
    client = createPublicClient({ chain: getChain(chainId), transport });
    clients.set(chainId, client);
  }
  return client;
}
