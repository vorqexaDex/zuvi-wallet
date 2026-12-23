import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { Sheet } from "./Sheet";
import { WalletTypeSwitch, type WalletType } from "./WalletTypeSwitch";
import { CHAINS } from "../utils/chains";
import type { Address } from "viem";

export function ReceiveSheet({ address: evmAddress, solanaAddress, startOnSolana, onClose }:
  { address: Address; solanaAddress?: string; startOnSolana?: boolean; onClose(): void }) {
  const [copied, setCopied] = useState(false);
  const [type, setType] = useState<WalletType>(startOnSolana ? "solana" : "evm");
  const solana = type === "solana";
  const address = solana ? solanaAddress : evmAddress;
  async function copy() {
    if (!address) return;
    try { await navigator.clipboard.writeText(address); setCopied(true); } catch { setCopied(false); }
  }
  return (
    <Sheet title="Receive" onClose={onClose}>
      <WalletTypeSwitch value={type} onChange={(t) => { setType(t); setCopied(false); }} />
      {!address ? <p className="note">Your Solana address is still being set up.</p> : <>
        <div className="qr"><QRCodeSVG value={address} size={184} marginSize={2} /></div>
        <p className="address">{address}</p>
        <button type="button" className="primary-button" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy address"}</button>
        <p className="note">{solana
          ? "Only send on the Solana network. Funds sent from other networks will be lost."
          : `Only send on ${CHAINS.map((c) => c.name).join(", ")}. Funds sent from Tron, Solana or Bitcoin will be lost.`}</p>
      </>}
    </Sheet>
  );
}
