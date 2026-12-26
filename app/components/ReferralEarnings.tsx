import { useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, type Address, type Hex } from "viem";
import { useWallet } from "../wallet/context";
import { usePortfolio } from "../wallet/usePortfolio";
import { CHAINS, NATIVE, getChain, publicClient, tokenKey } from "../utils/chains";
import { errorMessage, pretty } from "../utils/amount";
import { AddressChip } from "./AddressChip";

const MINIMUM_USD = 1;

export function ReferralEarnings({ from }: { from: Address }) {
  const { address, sendFromReferral } = useWallet();
  const { held, allBalances, allPrices, total, loading, refreshAll } = usePortfolio(from);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const value = (key: string, decimals: number) => Number(formatUnits(allBalances[key] ?? 0n, decimals)) * (allPrices[key] ?? 0);

  // Each transfer is confirmed in Privy's window. The user pays the network fee from this wallet.
  /** Claims one network. Returns false if a transfer failed, so no more are started, or a note if gas is missing. */
  async function claimChain(chainId: number) {
    if (!address) return false as const;
    const chain = getChain(chainId);
    const coin = chain.nativeCurrency.symbol;
    const client = publicClient(chainId);
    const tokens = held.filter((t) => t.chainId === chainId);
    setMessage("Confirm in the wallet window…");
    let sent: Hex | undefined;
    const send = async (tx: { to: Address; value?: bigint; data?: Hex }) => {
      sent = await sendFromReferral({ chainId, ...tx });
      setMessage("Claim in progress…");
      const receipt = await client.waitForTransactionReceipt({ hash: sent });
      if (receipt.status !== "success") throw new Error("The transfer failed.");
    };
    try {
      const others = tokens.filter((t) => t.address !== NATIVE);
      // A rough allowance per transfer, with a floor for chains that also charge a data fee.
      const estimate = (await client.getGasPrice()) * 100_000n;
      const reserve = estimate > 10n ** 13n ? estimate : 10n ** 13n;
      if (await client.getBalance({ address: from }) < reserve * BigInt(others.length || 1)) {
        return `Send a little ${coin} on ${chain.name} to your referral wallet to pay the network fee, then claim.`;
      }
      for (const token of others) {
        const amount = await client.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [from] });
        if (amount > 0n) await send({ to: token.address, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [address, amount] }) });
      }
      // The fee coin goes last, keeping enough back to send it.
      if (tokens.some((t) => t.address === NATIVE)) {
        const left = await client.getBalance({ address: from });
        if (left > reserve) await send({ to: address, value: left - reserve });
      }
      setMessage("Claimed to your main wallet.");
      return true;
    } catch (error) {
      setMessage(sent ? `Check the transaction before trying again. ${errorMessage(error)}` : errorMessage(error));
      return false;
    }
  }

  const networks = CHAINS.map((chain) => {
    const tokens = held.filter((t) => t.chainId === chain.id);
    const usd = tokens.reduce((sum, t) => sum + value(tokenKey(t), t.decimals), 0);
    const unpriced = tokens.some((t) => allPrices[tokenKey(t)] === undefined);
    return { chain, tokens, usd, ready: tokens.length > 0 && (unpriced || usd >= MINIMUM_USD) };
  }).filter((n) => n.tokens.length > 0);
  const ready = networks.filter((n) => n.ready);

  async function claim() {
    setBusy(true);
    let gasShort = "";
    for (const { chain } of ready) {
      const result = await claimChain(chain.id);
      if (result === false) break;
      if (typeof result === "string") gasShort = result;
    }
    if (gasShort) setMessage(gasShort);
    setBusy(false); refreshAll();
  }

  return (
    <>
      <div className="balance-card">
        <div className="referral-head">
          <span>{loading ? "Checking earnings…" : "Referral earnings"}</span>
          <AddressChip address={from} />
        </div>
        <strong>${total.toFixed(2)}</strong>
        {networks.map(({ chain, tokens, usd }) => (
          <small key={chain.id}>{chain.name}: {tokens.map((t) => `${pretty(allBalances[tokenKey(t)] ?? 0n, t.decimals)} ${t.symbol}`).join(", ")} (${usd.toFixed(2)})</small>
        ))}
        <button type="button" className="primary-button" disabled={busy || !ready.length} onClick={() => void claim()}>
          {busy ? "Claiming…" : "Claim"}
        </button>
        <small>Claim from ${MINIMUM_USD} per network. You pay the network fee.</small>
      </div>
      {message && <p className="note" role="status">{message}</p>}
    </>
  );
}
