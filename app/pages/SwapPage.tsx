import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { erc20Abi, formatUnits } from "viem";
import { ArrowDownUp } from "lucide-react";
import { convertQuoteToRoute, executeRoute, getQuote, type LiFiStep, type RouteExtended } from "@lifi/sdk";
import { EthereumProvider } from "@lifi/sdk-provider-ethereum";
import { useWallet } from "../wallet/context";
import { useBalances } from "../wallet/useBalances";
import { TokenSelect } from "../components/TokenSelect";
import { ConnectButton } from "../components/ConnectPrompt";
import { GasHelp } from "../components/GasHelp";
import { CHAINS, NATIVE, TOKENS, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { allTokens, lifi } from "../utils/lifi";
import { errorMessage, pretty, toUnits } from "../utils/amount";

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
  // useBalances only reads built-in coins, so read any other "From" token here.
  const builtIn = TOKENS.some((token) => tokenKey(token) === tokenKey(from));
  const balanceKey = `${address}|${tokenKey(from)}`;
  const [other, setOther] = useState<{ key: string; value: bigint }>();
  const [balanceRead, setBalanceRead] = useState(0);

  useEffect(() => {
    if (!address || builtIn) return;
    let active = true;
    publicClient(from.chainId)
      .readContract({ address: from.address, abi: erc20Abi, functionName: "balanceOf", args: [address] })
      .then((value) => { if (active) setOther({ key: balanceKey, value }); })
      .catch(() => { if (active) setOther(undefined); }); // shows "--"
    return () => { active = false; };
  }, [balanceKey, builtIn, balanceRead]); // eslint-disable-line react-hooks/exhaustive-deps

  const balance = !address ? undefined :
    builtIn ? balances[tokenKey(from)] :
    other?.key === balanceKey ? other.value : undefined;
  const gas = address ? balances[`${from.chainId}:${NATIVE}`] : undefined;
  const same = tokenKey(from) === tokenKey(to);
  const key = `${address}|${tokenKey(from)}|${tokenKey(to)}|${units}`;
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
          fromToken: from.address, toToken: to.address, fromAmount: units.toString()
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

  return (
    <section className="screen">
      <h1>Swap</h1>
      {tokensLoading && <p className="note">Loading supported swap assets…</p>}
      {tokensError && <p className="note">Some LI.FI assets could not be loaded. Showing the built-in assets instead.</p>}
      <div className="card swap-card">
        <section className="swap-entry">
          <div className="field">
            From
            <span>Balance {balance === undefined ? "--" : pretty(balance, from.decimals)}
              <button type="button" className="link" disabled={!balance || busy || maxing} onClick={fillMax}>Max</button>
            </span>
          </div>
          <div className="swap-entry-row">
            <TokenSelect label="From" value={from} onChange={setFrom} disabled={busy} tokens={supportedTokens} />
            <input
              className="amount swap-entry-amount"
              inputMode="decimal"
              placeholder="0.0"
              aria-label="Amount to swap"
              value={amount}
              disabled={busy}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </section>

        <button type="button" className="flip-button" aria-label="Flip assets" disabled={busy} onClick={() => { setFrom(to); setTo(from); setAmount(""); }}>
          <ArrowDownUp size={18} />
        </button>

        <section className="swap-entry">
          <div className="field">To (estimate)</div>
          <div className="swap-entry-row">
            <TokenSelect label="To" value={to} onChange={setTo} disabled={busy} tokens={supportedTokens} />
            <input
              className="amount swap-entry-amount"
              readOnly
              placeholder={quoting ? "…" : "0.0"}
              aria-label="Estimated output"
              value={step ? pretty(BigInt(step.estimate.toAmount), to.decimals) : ""}
            />
          </div>
        </section>
      </div>

      {step && (
        <div className="card swap-summary">
          <h3>Swap details</h3>
          <dl className="details">
            <div>
              <dt>Minimum received</dt>
              <dd>{pretty(BigInt(step.estimate.toAmountMin), to.decimals)} {to.symbol}</dd>
            </div>
            <div>
              <dt>Total fees (estimate)</dt>
              <dd>{totalFeesUsd === undefined ? "--" : `$${totalFeesUsd.toFixed(2)}`}</dd>
            </div>
            <div>
              <dt>Route</dt>
              <dd>{step.toolDetails.name}</dd>
            </div>
          </dl>
        </div>
      )}
      {problem && <p className="error">{problem}</p>}
      {gas === 0n && <GasHelp key={from.chainId} chainId={from.chainId} />}
      {!address ? <ConnectButton label="Create wallet" /> :
        <button type="button" className="primary-button" disabled={!step || Boolean(problem) || busy} onClick={swap}>
          {busy ? "Swapping…" : quoting ? "Getting best rate…" : "Swap"}
        </button>}
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.link ? <a href={status.link} target="_blank" rel="noreferrer">View</a> : null}
        {status.error && !busy && !step && units ? <button type="button" className="link" onClick={() => { setStatus(undefined); setAttempt((n) => n + 1); }}>Retry</button> : null}
      </p>}
    </section>
  );
}
