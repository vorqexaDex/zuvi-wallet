import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { ArrowDownUp } from "lucide-react";
import { convertQuoteToRoute, executeRoute, getQuote, type LiFiStep, type RouteExtended } from "@lifi/sdk";
import { EthereumProvider } from "@lifi/sdk-provider-ethereum";
import { SolanaProvider } from "@lifi/sdk-provider-solana";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { useSolana } from "../wallet/useSolana";
import { TokenSelect } from "../components/TokenSelect";
import { ConnectButton } from "../components/ConnectPrompt";
import { GasHelp } from "../components/GasHelp";
import { NATIVE, TOKENS, explorerUrl, getChain, tokenKey, type Token } from "../utils/chains";
import { lifi } from "../utils/lifi";
import { SOLANA_ASSETS, SOLANA_ID } from "../utils/solana";
import { lifiSolanaWallet } from "../utils/solana-wallet";
import { getPlatformFeeRate } from "../utils/runtime-config";
import { errorMessage, pretty, toUnits } from "../utils/amount";

// Lamports kept back for Solana fees and for opening a token account.
const SOL_RESERVE = 3_000_000n;

export function SwapPage() {
  const wallet = useWallet();
  const { address } = wallet;
  const { balances: evmBalances, refresh: refreshEvm } = useBalances(address);
  const sol = useSolana();
  const balances: Record<string, bigint> = { ...evmBalances };
  SOLANA_ASSETS.forEach((t, i) => { if (sol.balances) balances[tokenKey(t)] = sol.balances[i]; });
  const refresh = () => Promise.all([refreshEvm(), sol.refresh()]);
  const [from, setFrom] = useState<Token>(TOKENS[1]);
  const [to, setTo] = useState<Token>(TOKENS[0]);
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<{ key: string; step: LiFiStep }>();
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; link?: string; error?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const [slippage, setSlippage] = useState("0.5");
  const [custom, setCustom] = useState(false);
  const slip = Number(slippage);
  const slipOk = slip >= 0.1 && slip <= 5;

  const units = toUnits(amount, from.decimals);
  const fromSolana = from.chainId === SOLANA_ID;
  const fromAddress = fromSolana ? sol.address : address;
  const toAddress = to.chainId === SOLANA_ID ? sol.address : address;
  const balance = address ? balances[tokenKey(from)] : undefined;
  const gas = address && !fromSolana ? balances[`${from.chainId}:${NATIVE}`] : undefined;
  const solBalance = sol.balances?.[0];
  const same = tokenKey(from) === tokenKey(to);
  const key = `${fromAddress}|${toAddress}|${tokenKey(from)}|${tokenKey(to)}|${units}|${slip}`;
  const step = quote?.key === key ? quote.step : undefined;

  useEffect(() => {
    setQuote(undefined);
    if (!fromAddress || !toAddress || !units || same || !slipOk) { setQuoting(false); return; }
    const controller = new AbortController();
    setQuoting(true);
    const timer = setTimeout(async () => {
      try {
        const result = await getQuote(lifi, {
          fromAddress, toAddress, fromChain: from.chainId, toChain: to.chainId,
          fromToken: from.address, toToken: to.address, fromAmount: units.toString(), slippage: slip / 100
        }, { signal: controller.signal });
        if (!controller.signal.aborted) { setQuote({ key, step: result }); setStatus(undefined); }
      } catch (error) {
        if (!controller.signal.aborted) setStatus({ text: errorMessage(error), error: true });
      } finally {
        if (!controller.signal.aborted) setQuoting(false);
      }
    }, 600);
    return () => { clearTimeout(timer); controller.abort(); };
    // `key` covers address, tokens and amount.
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quotes go stale: fetch a fresh one every 60 seconds while idle.
  useEffect(() => {
    if (!step || busy) return;
    const timer = setTimeout(() => setAttempt((n) => n + 1), 60_000);
    return () => clearTimeout(timer);
  }, [step, busy]);

  const problem =
    !slipOk ? "Slippage must be between 0.1% and 5%." :
    same ? "Choose two different assets." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${from.symbol}.` :
    address && !sol.address && (fromSolana || to.chainId === SOLANA_ID) ? "Your Solana wallet is not ready yet. Open the Wallet tab." :
    fromSolana && units && solBalance !== undefined && solBalance < SOL_RESERVE + (from.symbol === "SOL" ? units : 0n) ? "Keep about 0.003 SOL for Solana fees." :
    gas === 0n ? `You need a little ${getChain(from.chainId).nativeCurrency.symbol} on ${getChain(from.chainId).name} for the network fee.` :
    undefined;

  async function swap() {
    if (!step || problem) return;
    setBusy(true);
    setStatus({ text: "Confirm in the wallet window…" });
    let link: string | undefined;
    try {
      let chainId = from.chainId;
      const solanaOwner = sol.address;
      lifi.setProviders([...(solanaOwner ? [SolanaProvider({
        getWallet: async () => lifiSolanaWallet(solanaOwner, wallet.signSolanaTransaction)
      })] : []), EthereumProvider({
        getWalletClient: () => wallet.getWalletClient(chainId),
        switchChain: (next) => { chainId = next; return wallet.getWalletClient(next); },
        disableMessageSigning: true
      })]);
      await executeRoute(lifi, convertQuoteToRoute(step), {
        updateRouteHook(route: RouteExtended) {
          const actions = route.steps.flatMap((s) => s.execution?.actions ?? []);
          const latest = actions[actions.length - 1];
          link = [...actions].reverse().find((a) => a.txLink)?.txLink ?? link;
          if (latest) setStatus({ text: latest.message ?? "Swap in progress…", link });
        },
        acceptExchangeRateUpdateHook: async ({ toToken, oldToAmount, newToAmount }) =>
          window.confirm(`The rate changed. You would get ${pretty(BigInt(newToAmount), toToken.decimals)} ${toToken.symbol} instead of ${pretty(BigInt(oldToAmount), toToken.decimals)}. Continue?`)
      });
      setStatus({ text: "Swap complete.", link });
      setAmount("");
    } catch (error) {
      setStatus({ text: link ? `Check the transaction before trying again. ${errorMessage(error)}` : errorMessage(error), link, error: true });
    } finally { setBusy(false); void refresh(); }
  }

  const fee = getPlatformFeeRate();
  const gasUsd = step?.estimate.gasCosts?.reduce((sum, g) => sum + Number(g.amountUSD ?? 0), 0);
  // Total cost = value paid minus value received, plus costs charged on top.
  const paidUsd = Number(step?.estimate.fromAmountUSD ?? 0);
  const receivedUsd = Number(step?.estimate.toAmountUSD ?? 0);
  const extraUsd = step?.estimate.feeCosts?.filter((f) => !f.included).reduce((sum, f) => sum + Number(f.amountUSD ?? 0), 0) ?? 0;
  const totalCost = paidUsd > 0 && receivedUsd > 0
    ? `$${Math.max(0, paidUsd - receivedUsd + (gasUsd ?? 0) + extraUsd).toFixed(2)}`
    : "--";

  return (
    <section className="screen">
      <h1>Swap</h1>
      <div className="card">
        <div className="field">From <span>Balance {balance === undefined ? "--" : pretty(balance, from.decimals)}
          {from.address !== NATIVE && balance ? <button type="button" className="link" disabled={busy} onClick={() => setAmount(formatUnits(balance, from.decimals))}>Max</button> : null}
        </span></div>
        <TokenSelect label="From" value={from} onChange={setFrom} disabled={busy} />
        <input className="amount" inputMode="decimal" placeholder="0.0" aria-label="Amount to swap" value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
        <button type="button" className="flip-button" aria-label="Flip assets" disabled={busy} onClick={() => { setFrom(to); setTo(from); setAmount(""); }}><ArrowDownUp size={18} /></button>
        <div className="field">To (estimate)</div>
        <TokenSelect label="To" value={to} onChange={setTo} disabled={busy} />
        <input className="amount" readOnly placeholder={quoting ? "…" : "0.0"} aria-label="Estimated output" value={step ? pretty(BigInt(step.estimate.toAmount), to.decimals) : ""} />
      </div>

      <div className="slippage" role="group" aria-label="Maximum slippage">
        <span>Slippage</span>
        {["0.1", "0.5", "1"].map((v) => (
          <button key={v} type="button" disabled={busy} aria-pressed={!custom && slippage === v} onClick={() => { setCustom(false); setSlippage(v); }}>{v}%</button>
        ))}
        <button type="button" disabled={busy} aria-pressed={custom} onClick={() => setCustom(true)}>Custom</button>
      </div>
      {custom && <input className="text-input slippage-input" inputMode="decimal" aria-label="Custom slippage percent" placeholder="0.1 to 5" value={slippage} disabled={busy} onChange={(e) => setSlippage(e.target.value.replace(",", "."))} />}
      {slipOk && slip > 1 && <p className="error">High slippage: you could receive noticeably less.</p>}
      {slipOk && slip < 0.5 && <p className="note">Low slippage: the swap may fail if the price moves.</p>}

      {step && <dl className="details">
        <div><dt>Minimum received</dt><dd>{pretty(BigInt(step.estimate.toAmountMin), to.decimals)} {to.symbol}</dd></div>
        <div><dt>Network fee (estimate)</dt><dd>${gasUsd?.toFixed(2)}</dd></div>
        <div><dt>Swap and bridge fees</dt><dd>${(step.estimate.feeCosts ?? []).reduce((sum, f) => sum + Number(f.amountUSD ?? 0), 0).toFixed(2)}</dd></div>
        <div><dt><strong>Total cost (estimate)</strong></dt><dd><strong>{totalCost}</strong></dd></div>
        <div><dt>Route</dt><dd>{step.toolDetails.name}</dd></div>
      </dl>}
      {step && from.address !== NATIVE && <p className="note">Your wallet may also ask for an approval first, with its own small network fee.</p>}
      {problem && <p className="error">{problem}</p>}
      {(fromSolana ? solBalance !== undefined && solBalance < SOL_RESERVE : gas === 0n) && <GasHelp key={from.chainId} chainId={from.chainId} />}
      {!address ? <ConnectButton label="Create wallet" /> :
        <button type="button" className="primary-button" disabled={!step || Boolean(problem) || busy} onClick={swap}>
          {busy ? "Swapping…" : quoting ? "Getting best rate…" : "Swap"}
        </button>}
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.link ? <a href={status.link} target="_blank" rel="noreferrer">View</a> : null}
        {status.error && !busy && !step && units ? <button type="button" className="link" onClick={() => { setStatus(undefined); setAttempt((n) => n + 1); }}>Retry</button> : null}
      </p>}
      <p className="note">Service fee · {(fee * 100 + 0.25).toFixed(2)}% ({fee > 0 ? `Zuvi ${(fee * 100).toFixed(2)}% + ` : ""}LI.FI 0.25%)</p>
      <p className="note">Powered by LI.FI · <a href={fromSolana ? `https://explorer.solana.com/address/${sol.address ?? ""}` : explorerUrl(from.chainId, address ? `address/${address}` : "")} target="_blank" rel="noreferrer">Explorer</a></p>
    </section>
  );
}
