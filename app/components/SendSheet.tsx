import { Suspense, lazy, useEffect, useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, isAddress } from "viem";
import { Sheet } from "./Sheet";
import { GasHelp } from "./GasHelp";
import { AssetSelect } from "./AssetSelect";
import { useWallet } from "../wallet/context";
import { NATIVE, TOKENS, explorerUrl, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { SOLANA_ASSETS, SOLANA_ID } from "../utils/solana";
import { errorMessage, pretty, toUnits } from "../utils/amount";

// Loaded when first needed, so Solana signing code does not slow the first screen.
const SolanaSendForm = lazy(() => import("./SolanaSendForm").then((m) => ({ default: m.SolanaSendForm })));

export function SendSheet({ balances, solanaAddress, extraTokens, onClose, onSent, onSolanaSent }: {
  balances: Record<string, bigint>; solanaAddress?: string; extraTokens: Token[];
  onClose(): void; onSent(): void; onSolanaSent(): void;
}) {
  const [picked, setPicked] = useState<Token>();
  const [busy, setBusy] = useState(false);
  const all = [...TOKENS, ...SOLANA_ASSETS, ...extraTokens];
  const held = all.filter((t) => (balances[tokenKey(t)] ?? 0n) > 0n);
  const token = picked ?? held[0];
  const owned = all.filter((t) => held.includes(t) || (token && tokenKey(t) === tokenKey(token)));
  // Keep the asset fixed while sending, even if its balance drops to zero.
  const lock = (next: boolean) => { if (next) setPicked(token); setBusy(next); };

  return (
    <Sheet title="Send" onClose={onClose}>
      {!token ? <p className="note">No assets to send yet.</p> : <>
        <label className="field">Asset</label>
        <AssetSelect tokens={owned} balances={balances} value={token} disabled={busy} onChange={setPicked} />
        {token.chainId !== SOLANA_ID
          ? <EvmSendForm token={token} balances={balances} busy={busy} setBusy={lock} onSent={onSent} />
          : solanaAddress && <Suspense fallback={<p className="note">Loading…</p>}>
              <SolanaSendForm token={token} address={solanaAddress}
                balances={balances} busy={busy} setBusy={lock} onSent={onSolanaSent} />
            </Suspense>}
      </>}
    </Sheet>
  );
}

function EvmSendForm({ token, balances, busy, setBusy, onSent }:
  { token: Token; balances: Record<string, bigint>; busy: boolean; setBusy(busy: boolean): void; onSent(): void }) {
  const wallet = useWallet();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; hash?: string; error?: boolean }>();
  useEffect(() => { setAmount(""); setStatus(undefined); }, [tokenKey(token)]); // eslint-disable-line react-hooks/exhaustive-deps

  const balance = balances[tokenKey(token)];
  const gas = balances[`${token.chainId}:${NATIVE}`];
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  // Tokens sent to a token's own contract are usually lost for good.
  const toTokenContract = [token, ...TOKENS].some((t) =>
    t.chainId === token.chainId && t.address !== NATIVE && t.address.toLowerCase() === recipient.toLowerCase());
  const problem =
    recipient && !isAddress(recipient) ? "That is not a valid wallet address." :
    recipient && recipient.toLowerCase() === NATIVE ? "You cannot send to the empty address." :
    toTokenContract ? "That is a token contract, not a wallet. Use the recipient's wallet address." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    gas === 0n ? `You need a little ${getChain(token.chainId).nativeCurrency.symbol} on ${getChain(token.chainId).name} for the network fee.` :
    undefined;
  const canSend = Boolean(units && isAddress(recipient) && !problem && balance !== undefined && !busy);

  async function setMax() {
    if (!balance) return;
    if (token.address !== NATIVE) return setAmount(formatUnits(balance, token.decimals));
    try {
      // Keep about five simple transfers' worth of gas back for the fee.
      const reserve = (await publicClient(token.chainId).getGasPrice()) * 105000n;
      if (balance <= reserve) return setStatus({ text: "Balance is too small to cover the network fee.", error: true });
      setAmount(formatUnits(balance - reserve, token.decimals));
    } catch {
      setStatus({ text: "Could not check the network fee. Try again.", error: true });
    }
  }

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
    <>
      <label className="field" htmlFor="send-to">To address</label>
      <input id="send-to" className="text-input" placeholder="0x…" autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
      <label className="field" htmlFor="send-amount">Amount
        <span>Balance {balance === undefined ? "--" : pretty(balance, token.decimals)}
          {balance ? <button type="button" className="max-button" disabled={busy} onClick={setMax}>Max</button> : null}
        </span>
      </label>
      <input id="send-amount" className="text-input" inputMode="decimal" placeholder="0.0" value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      {problem && <p className="error">{problem}</p>}
      {gas === 0n && <GasHelp key={token.chainId} chainId={token.chainId} />}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? "Sending…" : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.hash && <a href={explorerUrl(token.chainId, `tx/${status.hash}`)} target="_blank" rel="noreferrer">View</a>}</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </>
  );
}
