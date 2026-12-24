import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

export function AddressChip({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = () => navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));

  return (
    <button type="button" className="balance-chip" onClick={copy} aria-label="Copy wallet address">
      {copied ? "Copied" : `EVM: ${address.slice(0, 6)}…${address.slice(-4)}`}{copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}
