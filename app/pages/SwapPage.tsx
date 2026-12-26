import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { erc20Abi, formatUnits, type Address } from "viem";
import { ArrowDownUp, ArrowLeftRight, ChevronRight, History, SlidersHorizontal } from "lucide-react";
import { convertQuoteToRoute, executeRoute, getQuote, type LiFiStep, type RouteExtended } from "@lifi/sdk";
import { EthereumProvider } from "@lifi/sdk-provider-ethereum";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { TokenSelect } from "../components/TokenSelect";
import { SwapSettings } from "../components/SwapSettings";
import { ReceiveSheet } from "../components/ReceiveSheet";
import { ConnectButton } from "../components/ConnectPrompt";
import { GasHelp } from "../components/GasHelp";
import { CHAINS, NATIVE, TOKENS, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { allTokens, getPrices, lifi } from "../utils/lifi";
import { errorMessage, pretty, toUnits } from "../utils/amount";

// useBalances only reads built-in coins, so read any other token here.
function useTokenBalance(token: Token, address: Address | undefined, balances: Record<string, bigint>, reload: number) {
  const builtIn = TOKENS.some((t) => tokenKey(t) === tokenKey(token));
  const key = `${address}|${tokenKey(token)}`;
  const [other, setOther] = useState<{ key: string; value: bigint }>();

  useEffect(() => {
    if (!address || builtIn) return;
    let active = true;
    publicClient(token.chainId)
      .readContract({ address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [address] })
      .then((value) => { if (active) setOther({ key, value }); })
      .catch(() => { if (active) setOther(undefined); }); // shows "--"
    return () => { active = false; };
  }, [key, builtIn, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!address) return undefined;
  if (builtIn) return balances[tokenKey(token)];
  return other?.key === key ? other.value : undefined;
}

export function SwapPage() {
  const location = useLocation();
  const wallet = useWallet();
  const { address } = wallet;
  const { balances, refresh } = useBalances(address);
  const [from, setFrom] = useState<Token>(TOKENS[1]);
  const [to, setTo] = useState<Token>(TOKENS[0]);
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState<{ key: string; step: LiFiStep }>();
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; link?: string; error?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  const [slippage, setSlippage] = useState<number>();
  const [customRecipient, setRecipient] = useState<{ owner: Address; to: Address }>();
  const [sheet, setSheet] = useState<"settings" | "receive">();
  const [inverted, setInverted] = useState(false);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const closeSheet = useCallback(() => setSheet(undefined), []);
  // A custom receiving address never carries over to another wallet.
  const recipient = customRecipient && customRecipient.owner === address ? customRecipient.to : undefined;

  useEffect(() => {
    let active = true;
    getPrices([from, to]).then((p) => { if (active) setPrices(p); }).catch(() => { /* values show "--" */ });
    return () => { active = false; };
  }, [from, to]);
  const [supportedTokens, setSupportedTokens] = useState<Token[]>(TOKENS);
  const [tokensLoading, setTokensLoading] = useState(true);
  const [tokensError, setTokensError] = useState(false);

  // Prefill the From asset when navigating from a wallet asset's details.
  useEffect(() => {
    const initial = (location.state as { fromToken?: Token } | null)?.fromToken;
    if (!initial) return;

    setFrom(initial);
    // "To" defaults to Base ETH, so pick Base USDC when swapping from Base ETH.
    setTo(tokenKey(initial) === tokenKey(TOKENS[0]) ? TOKENS[1] : TOKENS[0]);
    setAmount("");
    setQuote(undefined);
    setStatus(undefined);
  }, [location.key]);

  // Load the complete LI.FI token catalog for every network supported by Zuvi.
  useEffect(() => {
    let active = true;

    allTokens().then(({ tokens }) => {
      const catalog = new Map<string, Token>(
        TOKENS.map((token) => [tokenKey(token), token])
      );

      for (const chain of CHAINS) {
        for (const item of tokens[chain.id] ?? []) {
          if (!item.address || !item.symbol || !Number.isInteger(item.decimals)) continue;

          const token: Token = {
            chainId: chain.id,
            symbol: item.symbol,
            ...(item.name ? { name: item.name } : {}),
            address: item.address as Token["address"],
            decimals: item.decimals,
            ...(item.logoURI ? { logo: item.logoURI } : {}),
            ...(item.verificationStatus !== "verified" && !TOKENS.some((t) => tokenKey(t) === `${chain.id}:${item.address.toLowerCase()}`)
              ? { unverified: true } : {})
          };

          catalog.set(tokenKey(token), token);
        }
      }

      if (active) setSupportedTokens([...catalog.values()]);
    }).catch(() => {
      if (active) setTokensError(true);
    }).finally(() => {
      if (active) setTokensLoading(false);
    });

    return () => { active = false; };
  }, []);

  const units = toUnits(amount, from.decimals);
  const [balanceRead, setBalanceRead] = useState(0);
  const balance = useTokenBalance(from, address, balances, balanceRead);
  const toBalance = useTokenBalance(to, address, balances, balanceRead);
  const gas = address ? balances[`${from.chainId}:${NATIVE}`] : undefined;
  const same = tokenKey(from) === tokenKey(to);
  const key = `${address}|${tokenKey(from)}|${tokenKey(to)}|${units}|${slippage}|${recipient}`;
  const step = quote?.key === key ? quote.step : undefined;

  useEffect(() => {
    setQuote(undefined);
    if (!address || !units || same) { setQuoting(false); return; }
    const controller = new AbortController();
    setQuoting(true);
    const timer = setTimeout(async () => {
      try {
        const result = await getQuote(lifi, {
          fromAddress: address, fromChain: from.chainId, toChain: to.chainId,
          fromToken: from.address, toToken: to.address, fromAmount: units.toString(),
          ...(slippage !== undefined ? { slippage: slippage / 100 } : {}),
          ...(recipient ? { toAddress: recipient } : {})
        }, { signal: controller.signal });
        if (!controller.signal.aborted) { setQuote({ key, step: result }); setStatus(undefined); }
      } catch (error) {
        if (!controller.signal.aborted) setStatus({ text: errorMessage(error), error: true });
      } finally {
        if (!controller.signal.aborted) setQuoting(false);
      }
    }, 600);
    return () => { clearTimeout(timer); controller.abort(); };
    // `key` covers address, tokens, amount, slippage and recipient.
  }, [key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quotes go stale: fetch a fresh one every 60 seconds while idle.
  useEffect(() => {
    if (!step || busy) return;
    const timer = setTimeout(() => setAttempt((n) => n + 1), 60_000);
    return () => clearTimeout(timer);
  }, [step, busy]);

  // Swapping the fee coin must leave enough of it to pay the network fee.
  const native = from.address === NATIVE;
  const quotedFee = step && native
    ? [
        ...(step.estimate.gasCosts ?? []),
        ...(step.estimate.feeCosts ?? []).filter((c) => !c.included)
      ]
        .filter((c) => c.token.chainId === from.chainId && c.token.address.toLowerCase() === NATIVE)
        .reduce((sum, c) => sum + BigInt(c.amount), 0n)
    : 0n;
  const reserve = quotedFee * 12n / 10n; // 20% margin for price changes

  const fromRef = useRef("");
  fromRef.current = tokenKey(from);
  const [maxing, setMaxing] = useState(false);

  async function fillMax() {
    if (balance === undefined) return;
    if (!native) { setAmount(formatUnits(balance, from.decimals)); return; }
    const picked = tokenKey(from);
    setMaxing(true);
    try {
      // No quote yet, so allow for a large swap (500,000 gas) with a 50% margin.
      const keep = await publicClient(from.chainId).getGasPrice() * 750_000n;
      if (fromRef.current !== picked) return;
      if (balance > keep) { setAmount(formatUnits(balance - keep, from.decimals)); setStatus(undefined); }
      else setStatus({ text: `Your ${from.symbol} balance is too low to swap after the network fee.`, error: true });
    } catch {
      setStatus({ text: "Could not estimate the network fee. Enter an amount instead.", error: true });
    } finally { setMaxing(false); }
  }

  const problem =
    same ? "Choose two different assets." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${from.symbol}.` :
    native && units && balance !== undefined && units + reserve > balance ? `Keep at least ${formatUnits(reserve, from.decimals)} ${from.symbol} for the network fee.` :
    gas === 0n ? `You need a little ${getChain(from.chainId).nativeCurrency.symbol} on ${getChain(from.chainId).name} for the network fee.` :
    undefined;

  async function swap() {
    if (!step || problem) return;
    setBusy(true);
    setStatus({ text: "Confirm in the wallet window…" });
    let link: string | undefined;
    try {
      let chainId = from.chainId;
      lifi.setProviders([EthereumProvider({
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
    } finally { setBusy(false); setBalanceRead((n) => n + 1); void refresh(); }
  }

  const totalFeesUsd = step
    ? [
        ...(step.estimate.gasCosts ?? []),
        ...(step.estimate.feeCosts ?? [])
      ].reduce((sum, item) => sum + Number(item.amountUSD ?? 0), 0)
    : undefined;

  const insufficient = units !== undefined && units !== null && balance !== undefined && units > balance;
  const usd = (token: Token, value: bigint | null | undefined) => {
    const price = prices[tokenKey(token)];
    return value && price !== undefined ? Number(formatUnits(value, token.decimals)) * price : value ? undefined : 0;
  };
  const fromUsd = step?.estimate.fromAmountUSD ? Number(step.estimate.fromAmountUSD) : usd(from, units);
  const toUnitsOut = step ? BigInt(step.estimate.toAmount) : undefined;
  const toUsd = step?.estimate.toAmountUSD ? Number(step.estimate.toAmountUSD) : usd(to, toUnitsOut);
  const impact = step && fromUsd && toUsd ? (toUsd / fromUsd - 1) * 100 : undefined;
  const money = (value: number | undefined) => value === undefined ? "$--" : `$${value.toFixed(2)}`;
  const applied = step?.action.slippage === undefined ? undefined : Number((step.action.slippage * 100).toFixed(2));
  // Price of one unit of the other token, in exact base units.
  const [base, quoteToken] = inverted ? [from, to] : [to, from];
  const baseAmount = inverted ? units : toUnitsOut;
  const quoteAmount = inverted ? toUnitsOut : units;
  const rate = step && baseAmount && quoteAmount ? quoteAmount * 10n ** BigInt(base.decimals) / baseAmount : undefined;

  return (
    <section className="screen swap-screen">
      <header className="swap-header">
        <h1>Swap</h1>
        <Link to="/history" className="icon-button" aria-label="Transaction history"><History size={17} /></Link>
      </header>
      {tokensLoading && <p className="note">Loading supported swap assets…</p>}
      {tokensError && <p className="note">Some LI.FI assets could not be loaded. Showing the built-in assets instead.</p>}

      <div className="swap-box">
        <div className="swap-box-row">
          <input className="swap-amount" inputMode="decimal" placeholder="0" aria-label="Amount to swap"
            value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
          <TokenSelect label="From" value={from} onChange={setFrom} disabled={busy} tokens={supportedTokens} />
        </div>
        <div className="swap-box-meta">
          <span>{money(fromUsd)}</span>
          <span className={insufficient ? "swap-short" : ""}>
            {balance === undefined ? "--" : pretty(balance, from.decimals)} {from.symbol}
            <button type="button" className="link" disabled={!balance || busy || maxing} onClick={fillMax}>Max</button>
          </span>
        </div>
      </div>

      <button type="button" className="swap-flip" aria-label="Flip assets" disabled={busy} onClick={() => { setFrom(to); setTo(from); setAmount(""); }}>
        <ArrowDownUp size={18} />
      </button>

      <div className="swap-box">
        <div className="swap-box-row">
          <input className="swap-amount" readOnly placeholder={quoting ? "…" : "0"} aria-label="Estimated output"
            value={step ? pretty(BigInt(step.estimate.toAmount), to.decimals) : ""} />
          <TokenSelect label="To" value={to} onChange={setTo} disabled={busy} tokens={supportedTokens} />
        </div>
        <div className="swap-box-meta">
          <span>{money(toUsd)} {impact === undefined ? "Price impact" : <em title="Price impact">{impact > 0 ? "+" : ""}{impact.toFixed(2)}%</em>}</span>
          <span>{toBalance === undefined ? "--" : pretty(toBalance, to.decimals)} {to.symbol}</span>
        </div>
        {rate !== undefined && (
          <button type="button" className="swap-rate" onClick={() => setInverted((v) => !v)}>
            1 {base.symbol} ≈ {pretty(rate, quoteToken.decimals)} {quoteToken.symbol}<ArrowLeftRight size={13} />
          </button>
        )}
      </div>

      {problem && !insufficient && <p className="error">{problem}</p>}
      {recipient && <p className="error">Sending to another address: {recipient}</p>}
      {gas === 0n && <GasHelp key={from.chainId} chainId={from.chainId} />}
      {!address ? <ConnectButton label="Create wallet" /> : insufficient && !busy ?
        <button type="button" className="primary-button swap-cta" onClick={() => setSheet("receive")}>Deposit now</button> :
        <button type="button" className="primary-button swap-cta" disabled={!step || Boolean(problem) || busy} onClick={swap}>
          {busy ? "Swapping…" : quoting ? "Getting best rate…" : "Trade"}
        </button>}

      <button type="button" className="swap-route" disabled={busy} onClick={() => setSheet("settings")}>
        <SlidersHorizontal size={15} />
        <span>{slippage ?? applied ?? "Smart"}{slippage !== undefined || applied !== undefined ? "%" : ""}</span>
        <strong>{step ? step.toolDetails.name : "Swap settings"}</strong>
        {step && <b>Best</b>}
        <ChevronRight size={15} />
      </button>

      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.link ? <a href={status.link} target="_blank" rel="noreferrer">View</a> : null}
        {status.error && !busy && !step && units ? <button type="button" className="link" onClick={() => { setStatus(undefined); setAttempt((n) => n + 1); }}>Retry</button> : null}
      </p>}

      {sheet === "settings" && <SwapSettings
        slippage={slippage} onSlippage={setSlippage} applied={applied}
        minReceived={step ? `${pretty(BigInt(step.estimate.toAmountMin), to.decimals)} ${to.symbol}` : "--"}
        owner={address} recipient={recipient}
        onRecipient={(next) => setRecipient(next && address ? { owner: address, to: next } : undefined)}
        provider={step?.toolDetails.name ?? "--"}
        fee={money(totalFeesUsd).replace("$--", "--")} onClose={closeSheet} />}
      {sheet === "receive" && address && <ReceiveSheet address={address} onClose={closeSheet} />}
    </section>
  );
}
