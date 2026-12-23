import { useState } from "react";
import { Link } from "react-router-dom";
import { celo } from "viem/chains";
import { useWallet } from "../wallet/context";
import { getChain } from "../utils/chains";
import { SOLANA_ID, networkName } from "../utils/solana";

/** Shown when the user has none of a network's fee coin. Only CELO can be bought in the app. */
export function GasHelp({ chainId }: { chainId: number }) {
  const wallet = useWallet();
  const address = chainId === SOLANA_ID ? wallet.solanaAddress : wallet.address;
  const [copied, setCopied] = useState(false);
  const symbol = chainId === SOLANA_ID ? "SOL" : getChain(chainId).nativeCurrency.symbol;

  if (chainId === celo.id) return <p className="note"><Link className="link" to="/buy?asset=celo-native">Get CELO</Link></p>;
  if (!address) return null;
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  return (
    <p className="note">Receive a little {symbol} on {networkName(chainId)} to your wallet.
      <button type="button" className="link" onClick={copy}>{copied ? "Address copied" : "Copy my address"}</button>
    </p>
  );
}
