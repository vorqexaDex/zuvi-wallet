import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Address } from "viem";
import type { Env } from "./fonbnk.js";

const NETWORKS = [
  { id: 8453, name: "Base", explorer: "https://basescan.org", nativeSymbol: "ETH", tatumChain: "base-mainnet" },
  { id: 42220, name: "Celo", explorer: "https://celoscan.io", nativeSymbol: "CELO", tatumChain: "celo-mainnet" },
  { id: 137, name: "Polygon", explorer: "https://polygonscan.com", nativeSymbol: "POL", tatumChain: "polygon-mainnet" },
  { id: 56, name: "BNB Chain", explorer: "https://bscscan.com", nativeSymbol: "BNB", tatumChain: "bsc-mainnet" },
  { id: 42161, name: "Arbitrum", explorer: "https://arbiscan.io", nativeSymbol: "ETH", tatumChain: "arb-one-mainnet" },
  { id: 10, name: "Optimism", explorer: "https://optimistic.etherscan.io", nativeSymbol: "ETH", tatumChain: "optimism-mainnet" },
  { id: 1, name: "Ethereum", explorer: "https://etherscan.io", nativeSymbol: "ETH", tatumChain: "ethereum-mainnet" }
] as const;

// Cache Privy's remote signing keys so they can be reused and rotated.
const privyJwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getPrivyJwks(appId: string) {
  const url = `https://auth.privy.io/api/v1/apps/${encodeURIComponent(appId)}/jwks.json`;
  let jwks = privyJwksCache.get(url);

  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(url));
    privyJwksCache.set(url, jwks);
  }

  return jwks;
}

type EtherscanResponse<T> = {
  status: string;
  message: string;
  result: T[] | string;
};

type NormalTx = {
  blockNumber: string;
  timeStamp: string;
  hash: string;
  from: string;
  to: string;
  value: string;
  isError: string;
  txreceipt_status?: string;
};

type TokenTx = {
  blockNumber: string;
  timeStamp: string;
  hash: string;
  from: string;
  to: string;
  value: string;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimal: string;
  logIndex: string;
};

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
  contractAddress?: string;
  displayAmount?: string;
};

const json = (status: number, body: object) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

// Keep requests below Etherscan's free-tier 3 requests/second limit.
let lastEtherscanRequestAt = 0;

async function fetchAccount<T>(
  chainId: number,
  action: "txlist" | "tokentx",
  address: Address,
  apiKey: string
): Promise<T[]> {
  const url = new URL("https://api.etherscan.io/v2/api");
  const params: Record<string, string> = {
    chainid: String(chainId),
    module: "account",
    action,
    address,
    startblock: "0",
    endblock: "99999999",
    page: "1",
    offset: "25",
    sort: "desc",
    apikey: apiKey
  };

  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  const scheduledAt = Math.max(Date.now(), lastEtherscanRequestAt + 450);
  lastEtherscanRequestAt = scheduledAt;
  await new Promise((resolve) => setTimeout(resolve, scheduledAt - Date.now()));

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Etherscan HTTP ${response.status}`);

  const data = await response.json() as EtherscanResponse<T>;
  if (data.status === "0") {
    const message = typeof data.result === "string" ? data.result : data.message;
    if (/no transactions found/i.test(message)) return [];
    throw new Error(message || "Etherscan request failed");
  }

  if (!Array.isArray(data.result)) throw new Error("Unexpected Etherscan response");
  return data.result;
}

type TatumTransaction = {
  hash: string;
  address: string;
  counterAddress?: string;
  transactionType: "native" | "fungible" | "nft" | "multitoken";
  transactionSubtype: "incoming" | "outgoing" | "zero-transfer";
  amount: string;
  timestamp?: number;
  tokenAddress?: string;
};

type TatumResponse = {
  result?: TatumTransaction[];
  message?: string;
  error?: string;
};

async function fetchTatumHistory(
  network: typeof NETWORKS[number],
  address: Address,
  apiKey: string
): Promise<HistoryItem[]> {
  const url = new URL("https://api.tatum.io/v4/data/transaction/history");
  url.searchParams.set("chain", network.tatumChain);
  url.searchParams.set("addresses", address);
  url.searchParams.set("transactionTypes", "native,fungible");
  url.searchParams.set("pageSize", "25");
  url.searchParams.set("sort", "DESC");

  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "x-api-key": apiKey
    }
  });

  const data = await response.json().catch(() => null) as TatumResponse | null;

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || `Tatum HTTP ${response.status}`
    );
  }

  if (!Array.isArray(data?.result)) {
    throw new Error(data?.message || "Unexpected Tatum response");
  }

  return data.result
    .filter((tx) =>
      (tx.transactionType === "native" || tx.transactionType === "fungible") &&
      tx.transactionSubtype !== "zero-transfer" &&
      typeof tx.hash === "string" &&
      typeof tx.amount === "string"
    )
    .map((tx, index) => {
      const incoming = tx.transactionSubtype === "incoming";
      const native = tx.transactionType === "native";
      const symbol = native ? network.nativeSymbol : "TOKEN";

      return {
        id: `${network.id}:${tx.hash}:tatum:${index}`,
        hash: tx.hash,
        chainId: network.id,
        network: network.name,
        explorer: network.explorer,
        timestamp: Math.floor(Number(tx.timestamp || 0) / 1000),
        from: incoming ? (tx.counterAddress || "") : tx.address,
        to: incoming ? tx.address : (tx.counterAddress || ""),
        value: "0",
        symbol,
        decimals: 0,
        kind: native ? "native" as const : "token" as const,
        status: "success" as const,
        contractAddress: tx.tokenAddress,
        displayAmount: `${tx.amount} ${symbol}`
      };
    });
}

export async function handleHistory(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });

  const { ETHERSCAN_API_KEY, PRIVY_APP_ID, TATUM_API_KEY } = env;
  if (!ETHERSCAN_API_KEY || !PRIVY_APP_ID) {
    return json(503, { error: "Transaction history is not configured yet." });
  }

  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const jwks = getPrivyJwks(PRIVY_APP_ID);
    await jwtVerify(token, jwks, {
      issuer: "privy.io",
      audience: PRIVY_APP_ID,
      algorithms: ["ES256"],
      typ: "JWT"
    });
  } catch {
    return json(401, { error: "Please sign in again." });
  }

  const body = await request.json().catch(() => null) as { address?: string } | null;
  const address = body?.address ?? "";
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return json(400, { error: "Invalid wallet address." });
  }

  const owner = address as Address;
  const items: HistoryItem[] = [];
  const errors: string[] = [];

  // Fetch chains one at a time to avoid exhausting the free API rate limit.
  await Promise.all(NETWORKS.map(async (network) => {
    try {
      let normal: NormalTx[];
      let transfers: TokenTx[];

      try {
        [normal, transfers] = await Promise.all([
          fetchAccount<NormalTx>(network.id, "txlist", owner, ETHERSCAN_API_KEY),
          fetchAccount<TokenTx>(network.id, "tokentx", owner, ETHERSCAN_API_KEY)
        ]);
      } catch (etherscanError) {
        if (!TATUM_API_KEY) throw etherscanError;

        const fallbackItems = await fetchTatumHistory(network, owner, TATUM_API_KEY);
        items.push(...fallbackItems);
        return;
      }

      for (const tx of normal) {
        items.push({
          id: `${network.id}:${tx.hash}:native`,
          hash: tx.hash,
          chainId: network.id,
          network: network.name,
          explorer: network.explorer,
          timestamp: Number(tx.timeStamp),
          from: tx.from,
          to: tx.to,
          value: tx.value,
          symbol: "",
          decimals: 18,
          kind: "native",
          status: tx.isError === "1" || tx.txreceipt_status === "0" ? "failed" : "success"
        });
      }

      for (const tx of transfers) {
        items.push({
          id: `${network.id}:${tx.hash}:${tx.logIndex}`,
          hash: tx.hash,
          chainId: network.id,
          network: network.name,
          explorer: network.explorer,
          timestamp: Number(tx.timeStamp),
          from: tx.from,
          to: tx.to,
          value: tx.value,
          symbol: tx.tokenSymbol,
          decimals: Math.min(36, Math.max(0, Number(tx.tokenDecimal) || 0)),
          kind: "token",
          status: "success",
          contractAddress: tx.contractAddress
        });
      }
    } catch (error) {
      errors.push(`${network.name}: ${error instanceof Error ? error.message : "Request failed"}`);
    }
  }));

  items.sort((a, b) => b.timestamp - a.timestamp);
  return json(200, { items, errors });
}
