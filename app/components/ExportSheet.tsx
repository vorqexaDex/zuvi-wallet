import { useState } from "react";
import { Sheet } from "./Sheet";
import { WalletTypeSwitch, type WalletType } from "./WalletTypeSwitch";
import { useWallet } from "../wallet/context";
import { errorMessage } from "../utils/amount";

export function ExportSheet({ onClose }: { onClose(): void }) {
  const wallet = useWallet();
  const [type, setType] = useState<WalletType>("evm");
  const [error, setError] = useState<string>();
  const address = type === "solana" ? wallet.solanaAddress : wallet.address;

  async function open() {
    setError(undefined);
    // The key is shown only inside Privy's own window.
    try {
      if (type === "solana") await wallet.exportSolanaKey();
      else wallet.exportKey();
    } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <Sheet title="Export private key" onClose={onClose}>
      <WalletTypeSwitch value={type} onChange={(t) => { setType(t); setError(undefined); }} />
      {address ? <p className="address">{address}</p> : <p className="note">This wallet is still being set up.</p>}
      <p className="note">Anyone with this key can take your funds. Never share it.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="primary-button" disabled={!address} onClick={() => void open()}>Show {type === "evm" ? "EVM" : "Solana"} key</button>
    </Sheet>
  );
}
