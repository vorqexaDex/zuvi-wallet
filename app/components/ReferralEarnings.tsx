import { useEffect, useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, type Address, type Hex } from "viem";
import { useWallet } from "../wallet/context";
import { usePortfolio } from "../wallet/usePortfolio";
import { CHAINS, NATIVE, explorerUrl, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { errorMessage, pretty } from "../utils/amount";
import { AddressChip } from "./AddressChip";

const MINIMUM_USD = 1;

export function ReferralEarnings({ from }: { from: Address }) {
  const { address, sendFromReferral, sendTransaction: sendFromMain } = useWallet();
  const { held, allBalances, allPrices, total, loading, refreshAll } = usePortfolio(from);
  const [busy, setBusy] = useState<number>();
  const [status, setStatus] = useState<{ chainId: number; text: string; hash?: Hex; receive?: boolean }>();
  const [gas, setGas] = useState<Record<number, bigint>>({});
  const value = (key: string, decimals: number) => Number(formatUnits(allBalances[key] ?? 0n, decimals)) * (allPrices[key] ?? 0);

  const chainIds = [...new Set(held.map((t) => t.chainId))].join();

  // A rough allowance per transfer, with a floor for chains that also charge a data fee.
  async function perTransfer(chainId: number) {
    const estimate = (await publicClient(chainId).getGasPrice()) * 100_000n;
    return estimate > 10n ** 13n ? estimate : 10n ** 13n;
  }

  useEffect(() => {
    let live = true;
    for (const id of chainIds.split(",").filter(Boolean).map(Number)) {
      perTransfer(id).then((fee) => { if (live) setGas((g) => ({ ...g, [id]: fee })); }).catch(() => {});
    }
    return () => { live = false; };
  }, [chainIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every transfer is confirmed in Privy's window. The user pays all network fees.
  async function claimChain(chainId: number) {
    if (!address) return;
    const chain = getChain(chainId);
    const coin = chain.nativeCurrency.symbol;
    const client = publicClient(chainId);
    const tokens = held.filter((t) => t.chainId === chainId);
    let sent: Hex | undefined;
    const say = (text: string, receive?: boolean) => setStatus({ chainId, text, hash: sent, receive });
    const wait = async (hash: Hex) => {
      sent = hash;
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transfer failed.");
    };
    setBusy(chainId);
    try {
      say("Checking the network fee…");
      const reserve = await perTransfer(chainId);
      const amounts: { token: Address; amount: bigint }[] = [];
      for (const token of tokens) {
        if (token.address === NATIVE) continue;
        const amount = await client.readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [from] });
        if (amount > 0n) amounts.push({ token: token.address, amount });
      }
      const needed = reserve * BigInt(amounts.length || 1);
      const balance = await client.getBalance({ address: from });
      if (balance < needed) {
        const missing = needed - balance;
        if (await client.getBalance({ address }) < missing + reserve) {
          say(`Your main wallet needs about ${pretty(missing + reserve, 18)} ${coin} on ${chain.name} for fees. Receive some, then claim.`, true);
          return;
        }
        say(`Adding gas: confirm ${pretty(missing, 18)} ${coin} in the wallet window…`);
        await wait(await sendFromMain({ chainId, to: from, value: missing }));
      }
      for (const { token, amount } of amounts) {
        say("Claiming: confirm in the wallet window…");
        await wait(await sendFromReferral({ chainId, to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [address, amount] }) }));
      }
      // The fee coin goes last, keeping enough back to send it.
      const left = await client.getBalance({ address: from });
      if (tokens.some((t) => t.address === NATIVE) && left > reserve) {
        say("Claiming: confirm in the wallet window…");
        await wait(await sendFromReferral({ chainId, to: address, value: left - reserve }));
      }
      say("Done. Claimed to your main wallet.");
    } catch (error) {
      say(sent ? `Check the transaction before trying again. ${errorMessage(error)}` : errorMessage(error));
    } finally {
      setBusy(undefined); refreshAll();
    }
  }

  const networks = CHAINS.map((chain) => {
    const tokens = held.filter((t) => t.chainId === chain.id);
    const usd = tokens.reduce((sum, t) => sum + value(tokenKey(t), t.decimals), 0);
    const unpriced = tokens.some((t) => allPrices[tokenKey(t)] === undefined);
    const nativeKey = tokenKey({ chainId: chain.id, address: NATIVE } as Token);
    const fee = gas[chain.id];
    const count = BigInt(tokens.filter((t) => t.address !== NATIVE).length || 1);
    const needsGas = fee !== undefined && (allBalances[nativeKey] ?? 0n) < fee * count;
    const feeUsd = fee !== undefined && allPrices[nativeKey] ? Number(formatUnits(fee * count, 18)) * allPrices[nativeKey]! : undefined;
    return { chain, tokens, usd, needsGas, feeUsd, ready: tokens.length > 0 && (unpriced || usd >= MINIMUM_USD) };
  }).filter((n) => n.tokens.length > 0 || status?.chainId === n.chain.id);

  return (
    <>
      <div className="balance-card">
        <div className="referral-head">
          <span>{loading ? "Checking earnings…" : "Referral earnings"}</span>
          <AddressChip address={from} />
        </div>
        <strong>${total.toFixed(2)}</strong>
        <small>Claim from ${MINIMUM_USD} per network. You pay the network fee.</small>
      </div>
      {networks.map(({ chain, tokens, usd, needsGas, feeUsd, ready }) => (
        <div className="card" key={chain.id}>
          <div className="field"><span>{chain.name}</span><span>${usd.toFixed(2)}</span></div>
          <p className="note">{tokens.map((t) => `${pretty(allBalances[tokenKey(t)] ?? 0n, t.decimals)} ${t.symbol}`).join(", ")}</p>
          {tokens.length > 0 && <p className="note">
            {!ready ? `$${(MINIMUM_USD - usd).toFixed(2)} more to claim` : needsGas ? "Needs gas from your main wallet" : "Ready to claim"}
            {feeUsd !== undefined && ` · Network fee up to about ${feeUsd < 0.01 ? "$0.01" : `$${feeUsd.toFixed(2)}`}`}
          </p>}
          {ready && <button type="button" className="primary-button" disabled={busy !== undefined} onClick={() => void claimChain(chain.id)}>
            {busy === chain.id ? "Working…" : needsGas ? "Add gas and claim" : "Claim"}
          </button>}
          {status?.chainId === chain.id && (
            <p className="note" role="status">
              {status.text}{status.hash && <> <a href={explorerUrl(chain.id, `tx/${status.hash}`)} target="_blank" rel="noreferrer">View</a></>}
            </p>
          )}
          {status?.chainId === chain.id && status.receive && address && <AddressChip address={address} />}
        </div>
      ))}
    </>
  );
}
