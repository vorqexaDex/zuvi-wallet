import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { Address } from "viem";
import { Sheet } from "./Sheet";
import { useWallet } from "../wallet/context";

/** `balance` is the wallet's USD total, or undefined when it could not be checked. */
export function RemoveSheet({ address, balance, onClose }: { address: Address; balance?: number; onClose(): void }) {
  const wallet = useWallet();
  const [agreed, setAgreed] = useState(false);
  const holds = balance === undefined ? "We could not check everything this wallet holds."
    : balance > 0 ? `This wallet still holds about ${balance.toLocaleString("en-US", { style: "currency", currency: "USD" })}.` : undefined;

  return (
    <Sheet title="Remove wallet?" onClose={onClose}>
      <div className="warning" role="alert">
        <AlertTriangle size={20} />
        <div>
          {holds && <strong>{holds}</strong>}
          <p>Move your funds or back up the private key first. Removing does not move any money.</p>
        </div>
      </div>
      <p className="address">{address}</p>
      <button type="button" className="secondary-button" onClick={wallet.exportKey}>Back up private key</button>
      <label className="confirm">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        I have moved my funds or saved the private key.
      </label>
      <button type="button" className="primary-button danger" disabled={!agreed} onClick={() => { wallet.removeWallet(address); onClose(); }}>Remove wallet</button>
      <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
      <p className="note">The wallet is not erased. To get it back, you must import its private key. Without the key, you cannot bring it back in Zuvi.</p>
    </Sheet>
  );
}
