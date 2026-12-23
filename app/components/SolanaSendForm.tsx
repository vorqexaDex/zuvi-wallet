import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { GasHelp } from "./GasHelp";
import { useWallet } from "../wallet/context";
import { SOLANA_ID, SOL_NATIVE } from "../utils/solana";
import { tokenKey, type Token } from "../utils/chains";
import { SOL_FEE, buildSolanaTransfer, recipientProblem, signatureOf, submitSolanaTransaction } from "../utils/solana-send";
import { errorMessage, pretty, toUnits } from "../utils/amount";

export function SolanaSendForm({ token, address, balances, busy, setBusy, onSent }:
  { token: Token; address: string; balances: Record<string, bigint>; busy: boolean; setBusy(busy: boolean): void; onSent(): void }) {
  const wallet = useWallet();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; signature?: string; error?: boolean }>();
  useEffect(() => { setAmount(""); setStatus(undefined); }, [tokenKey(token)]); // eslint-disable-line react-hooks/exhaustive-deps

  const mint = (token.address as string) === SOL_NATIVE ? undefined : token.address as string;
  const balance = balances[tokenKey(token)];
  // Missing when the list is filtered to assets you hold, so no SOL means zero.
  const sol = balances[`${SOLANA_ID}:${SOL_NATIVE}`] ?? 0n;
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  const problem =
    (recipient ? recipientProblem(address, recipient) : undefined) ??
    (amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    (sol < SOL_FEE || (!mint && units !== null && units !== undefined && units + SOL_FEE > sol))
      ? "You need a little SOL for the network fee." : undefined);
  const canSend = Boolean(units && recipient && !problem && balance !== undefined && !busy);

  function setMax() {
    if (!balance) return;
    const max = mint ? balance : balance > SOL_FEE ? balance - SOL_FEE : 0n;
    setAmount(formatUnits(max, token.decimals));
  }

  async function send() {
    if (!canSend || !units) return;
    setBusy(true);
    setStatus({ text: "Checking the transfer…" });
    let signature: string | undefined;
    try {
      const unsigned = await buildSolanaTransfer(address, recipient, { mint, decimals: token.decimals, program: token.program }, units);
      setStatus({ text: "Confirm in the wallet window…" });
      const signed = await wallet.signSolanaTransaction(unsigned);
      signature = signatureOf(signed);
      setStatus({ text: "Sending. Waiting for confirmation…", signature });
      const result = await submitSolanaTransaction(signed);
      if (result === "failed") setStatus({ text: "The transaction failed on the network.", signature, error: true });
      else if (result === "unknown") setStatus({ text: "Not confirmed yet. Check the explorer before sending again.", signature, error: true });
      else { setStatus({ text: "Confirmed.", signature }); setAmount(""); }
    } catch (error) {
      // Once signed and submitted the money may have moved, so never suggest simply retrying.
      setStatus(signature
        ? { text: "Submitted, but not confirmed here. Check the explorer before sending again.", signature, error: true }
        : { text: errorMessage(error), error: true });
    } finally { setBusy(false); onSent(); }
  }

  return (
    <>
      <label className="field" htmlFor="sol-to">To address</label>
      <input id="sol-to" className="text-input" placeholder="Solana address" autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
      <label className="field" htmlFor="sol-amount">Amount
        <span>Balance {balance === undefined ? "--" : pretty(balance, token.decimals)}
          {balance ? <button type="button" className="max-button" disabled={busy} onClick={setMax}>Max</button> : null}
        </span>
      </label>
      <input id="sol-amount" className="text-input" inputMode="decimal" placeholder="0.0" value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      {problem && <p className="error">{problem}</p>}
      {sol < SOL_FEE && <GasHelp chainId={SOLANA_ID} />}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? "Sending…" : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.signature && <a href={`https://explorer.solana.com/tx/${status.signature}`} target="_blank" rel="noreferrer">View</a>}</p>}
      {mint && <p className="note">If the recipient has never held {token.symbol} on Solana, about 0.002 SOL of yours also goes to open their account.</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </>
  );
}
