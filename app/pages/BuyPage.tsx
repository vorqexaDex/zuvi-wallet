import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useWallet } from "../wallet/context";
import { ConnectButton } from "../components/ConnectPrompt";
import { errorMessage, toUnits } from "../utils/amount";

const COUNTRIES = [
  { code: "NG", name: "Nigeria", currency: "NGN", method: "bank transfer" },
  { code: "GH", name: "Ghana", currency: "GHS", method: "mobile money" },
  { code: "SN", name: "Senegal", currency: "XOF", method: "mobile money" },
  { code: "CI", name: "Côte d'Ivoire", currency: "XOF", method: "mobile money" },
  { code: "BJ", name: "Benin", currency: "XOF", method: "mobile money" }
];
const ASSETS = [
  { id: "celo-usdt", label: "USDT on Celo", symbol: "USDT" },
  { id: "base-usdc", label: "USDC on Base", symbol: "USDC" },
  { id: "celo-native", label: "CELO (for network fees)", symbol: "CELO" },
  { id: "solana-usdc", label: "USDC on Solana", symbol: "USDC" },
  { id: "solana-usdt", label: "USDT on Solana", symbol: "USDT" }
];

export function BuyPage() {
  const wallet = useWallet();
  const [flow, setFlow] = useState<"buy" | "sell">("buy");
  const [code, setCode] = useState("NG");
  const [params] = useSearchParams();
  const [assetId, setAssetId] = useState(() => (ASSETS.find((a) => a.id === params.get("asset")) ?? ASSETS[0]).id);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [link, setLink] = useState<string>();

  const country = COUNTRIES.find((c) => c.code === code)!;
  const asset = ASSETS.find((a) => a.id === assetId)!;
  const receiver = assetId.startsWith("solana-") ? wallet.solanaAddress : wallet.address;
  const badAmount = amount !== "" && !toUnits(amount, 6);
  const reset = () => { setError(undefined); setLink(undefined); };

  async function start() {
    reset(); setBusy(true);
    // Open the tab during the tap, otherwise mobile browsers block it.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const token = await wallet.getAccessToken();
      const response = await fetch("/api/fonbnk-url", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ flow, country: code, asset: assetId, amount, address: receiver })
      });
      const data = await response.json().catch(() => ({})) as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not reach the payment service.");
      setLink(data.url);
      if (tab) tab.location.replace(data.url);
    } catch (e) { tab?.close(); setError(errorMessage(e)); }
    finally { setBusy(false); }
  }

  return (
    <section className="screen">
      <h1>Buy / Sell</h1>
      <div className="segmented" role="group" aria-label="Buy or sell">
        {(["buy", "sell"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={flow === f} onClick={() => { setFlow(f); setAmount(""); reset(); }}>{f === "buy" ? "Buy" : "Sell"}</button>
        ))}
      </div>
      <div className="card">
        <label className="field" htmlFor="country">Country</label>
        <select id="country" className="text-input" value={code} onChange={(e) => { setCode(e.target.value); setAmount(""); reset(); }}>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name} · {c.method}</option>)}
        </select>
        <label className="field" htmlFor="asset">{flow === "buy" ? "You get" : "You sell"}</label>
        <select id="asset" className="text-input" value={assetId} onChange={(e) => { setAssetId(e.target.value); reset(); }}>
          {ASSETS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
        <label className="field" htmlFor="fiat">{flow === "buy" ? `You pay (${country.currency})` : `Amount (${asset.symbol})`}</label>
        <input id="fiat" className="text-input" inputMode="decimal" placeholder={flow === "buy" && country.currency === "NGN" ? "10000" : "0"} value={amount} onChange={(e) => { setAmount(e.target.value); reset(); }} />
      </div>
      {badAmount && <p className="error">Enter a valid amount.</p>}
      {!wallet.address ? <ConnectButton label="Create wallet" /> :
        <button type="button" className={`primary-button ${flow === "buy" ? "green" : ""}`} disabled={busy || badAmount || !receiver} onClick={start}>
          {busy ? "Opening…" : `Continue to ${flow} with ${country.method}`}
        </button>}
      {error && <p className="error" role="alert">{error}</p>}
      {link && <p className="note"><a href={link} target="_blank" rel="noreferrer">Open the payment page</a> if it did not open.</p>}
      <p className="note">
        {flow === "buy"
          ? `Rate, limits and payment details are shown by Fonbnk, our payment partner.${code === "NG" ? " Buying in Nigeria requires your BVN." : ""}`
          : "Fonbnk shows a deposit address. Copy it, then send from your Wallet tab on the same network."}
      </p>
    </section>
  );
}
