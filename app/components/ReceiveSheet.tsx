import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { Sheet } from "./Sheet";
import { CHAINS } from "../utils/chains";
import type { Address } from "viem";

export function ReceiveSheet({ address: evmAddress, solanaAddress, startOnSolana, onClose }:
  { address: Address; solanaAddress?: string; startOnSolana?: boolean; onClose(): void }) {
  const [copied, setCopied] = useState(false);
  const [solana, setSolana] = useState(Boolean(startOnSolana && solanaAddress));
  const address = solana && solanaAddress ? solanaAddress : evmAddress;
  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); } catch { setCopied(false); }
  }
  return (
    <Sheet title="Receive" onClose={onClose}>
      {solanaAddress && <div className="segmented" role="group" aria-label="Network type">
        {[false, true].map((s) => <button key={String(s)} type="button" aria-pressed={solana === s} onClick={() => { setSolana(s); setCopied(false); }}>{s ? "Solana" : "Other networks"}</button>)}
      </div>}
      <div className="qr"><QRCodeSVG value={address} size={184} marginSize={2} /></div>
      <p className="address">{address}</p>
      <button type="button" className="primary-button" onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy address"}</button>
      <p className="note">{solana
        ? "Only send on the Solana network. Funds sent from other networks will be lost."
        : `Only send on ${CHAINS.map((c) => c.name).join(", ")}. Funds sent from Tron, Solana or Bitcoin will be lost.`}</p>
    </Sheet>
  );
}
