import { useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, isAddress } from "viem";
import { Sheet } from "./Sheet";
import { TokenSelect } from "./TokenSelect";
import { useWallet } from "../wallet/context";
import { NATIVE, TOKENS, explorerUrl, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { errorMessage, pretty, toUnits } from "../utils/amount";

export function SendSheet({ balances, onClose, onSent }:
  { balances: Record<string, bigint>; onClose(): void; onSent(): void }) {
  const wallet = useWallet();
  const [token, setToken] = useState<Token>(() => TOKENS.find((t) => (balances[tokenKey(t)] ?? 0n) > 0n) ?? TOKENS[1]);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; hash?: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);

  const balance = balances[tokenKey(token)];
  const gas = balances[`${token.chainId}:${NATIVE}`];
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  const problem =
    recipient && !isAddress(recipient) ? "That is not a valid wallet address." :
    recipient && recipient.toLowerCase() === NATIVE ? "You cannot send to the empty address." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    gas === 0n ? `You need a little ${getChain(token.chainId).nativeCurrency.symbol} on ${getChain(token.chainId).name} for the network fee.` :
    undefined;
  const canSend = Boolean(units && isAddress(recipient) && !problem && balance !== undefined && !busy);

  async function send() {
    if (!canSend || !units || !isAddress(recipient)) return;
    setBusy(true);
    setStatus({ text: "Confirm in the wallet window…" });
    let hash: `0x${string}` | undefined;
    try {
      hash = await wallet.sendTransaction(token.address === NATIVE
        ? { chainId: token.chainId, to: recipient, value: units }
        : { chainId: token.chainId, to: token.address, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [recipient, units] }) });
      setStatus({ text: "Sent. Waiting for confirmation…", hash });
      const receipt = await publicClient(token.chainId).waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction failed on the network.");
      setStatus({ text: "Confirmed.", hash });
      setAmount("");
    } catch (error) {
      // Once there is a hash the money may have moved, so never suggest simply retrying.
      setStatus(hash
        ? { text: `Submitted, but not confirmed here. Check the explorer before sending again. ${errorMessage(error)}`, hash, error: true }
        : { text: errorMessage(error), error: true });
    } finally { setBusy(false); onSent(); }
  }

  return (
    <Sheet title="Send" onClose={onClose}>
      <label className="field">Asset</label>
      <TokenSelect label="Send" value={token} onChange={(t) => { setToken(t); setAmount(""); setStatus(undefined); }} disabled={busy} />
      <label className="field" htmlFor="send-to">To address</label>
      <input id="send-to" className="text-input" placeholder="0x…" autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
      <label className="field" htmlFor="send-amount">Amount
        <span>Balance {balance === undefined ? "--" : pretty(balance, token.decimals)}
          {token.address !== NATIVE && balance ? <button type="button" className="link" onClick={() => setAmount(formatUnits(balance, token.decimals))}>Max</button> : null}
        </span>
      </label>
      <input id="send-amount" className="text-input" inputMode="decimal" placeholder="0.0" value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      {problem && <p className="error">{problem}</p>}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? "Sending…" : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.hash && <a href={explorerUrl(token.chainId, `tx/${status.hash}`)} target="_blank" rel="noreferrer">View</a>}</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </Sheet>
  );
}
