// Buying uses Privy's card onramp; the providers are switched on in the Privy dashboard. Selling is not available yet.
import { useState } from "react";
import { ConnectButton } from "../components/ConnectPrompt";
import { useWallet } from "../wallet/context";
import { TOKENS, getChain } from "../utils/chains";
import { errorMessage } from "../utils/amount";

// USDC on Base. More coins can be added once a real purchase has been tested.
const COIN = TOKENS[1];

export function BuyPage() {
  const { authenticated, buyCrypto } = useWallet();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function buy() {
    setBusy(true); setMessage("");
    try {
      await buyCrypto({ chainId: COIN.chainId, asset: COIN.address });
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="screen">
      <h1>Buy / Sell</h1>
      <div className="card">
        <div className="field"><span>Buy</span><span>{COIN.symbol} on {getChain(COIN.chainId).name}</span></div>
        <p className="note">Pay with a supported card. The payment provider shows its price and fees, and may ask to verify your identity. Availability depends on your country.</p>
        {authenticated
          ? <button type="button" className="primary-button" disabled={busy} onClick={() => void buy()}>{busy ? "Opening…" : "Buy USDC"}</button>
          : <ConnectButton />}
        {message && <p className="note" role="status">{message}</p>}
      </div>
      <p className="note">Selling is coming soon.</p>
    </section>
  );
}
