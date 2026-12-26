import { useState } from "react";
import { useWallet } from "../wallet/context";
import { getChain } from "../utils/chains";

/** Shown when the user has none of a network's fee coin. */
export function GasHelp({ chainId }: { chainId: number }) {
  const { address } = useWallet();
  const [copied, setCopied] = useState(false);
  const chain = getChain(chainId);
  const symbol = chain.nativeCurrency.symbol;

  if (!address) return null;
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  return (
    <p className="note">Receive a little {symbol} on {chain.name} to your wallet.
      <button type="button" className="link" onClick={copy}>{copied ? "Address copied" : "Copy my address"}</button>
    </p>
  );
}
