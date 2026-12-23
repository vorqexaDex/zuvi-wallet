import { useState } from "react";
import { Link } from "react-router-dom";
import { celo } from "viem/chains";
import { useWallet } from "../wallet/context";
import { getChain } from "../utils/chains";

/** Shown when the user has none of a network's fee coin. Only CELO can be bought in the app. */
export function GasHelp({ chainId }: { chainId: number }) {
  const { address } = useWallet();
  const [copied, setCopied] = useState(false);
  const chain = getChain(chainId);
  const symbol = chain.nativeCurrency.symbol;

  if (chainId === celo.id) return <p className="note"><Link className="link" to="/buy?asset=celo-native">Get CELO</Link></p>;
  if (!address) return null;
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  return (
    <p className="note">Receive a little {symbol} on {chain.name} to your wallet.
      <button type="button" className="link" onClick={copy}>{copied ? "Address copied" : "Copy my address"}</button>
    </p>
  );
}
