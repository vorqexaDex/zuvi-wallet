import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isAddress, type Address } from "viem";
import { Sheet } from "./Sheet";

export const MAX_SLIPPAGE = 5; // percent

interface Props {
  slippage?: number;          // percent chosen by the user; undefined means Smart
  onSlippage(value?: number): void;
  applied?: number;           // percent used by the current quote
  minReceived: string;
  owner?: Address;
  recipient?: Address;        // only set when it is not the user's own wallet
  onRecipient(value?: Address): void;
  provider: string;
  fee: string;
  onClose(): void;
}

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function SwapSettings(props: Props) {
  const { slippage, applied, owner, recipient, onClose } = props;
  const [view, setView] = useState<"main" | "slippage" | "recipient">("main");
  const [custom, setCustom] = useState(slippage !== undefined);
  const [percent, setPercent] = useState(slippage?.toString() ?? "0.5");
  const [to, setTo] = useState<string>(recipient ?? "");

  const value = Number(percent);
  const validPercent = value > 0 && value <= MAX_SLIPPAGE;
  const validAddress = to.trim() === "" || isAddress(to.trim());
  const smart = `Smart${slippage === undefined && applied !== undefined ? ` (${applied}%)` : ""}`;
  const back = <button type="button" className="link swap-back" onClick={() => setView("main")}><ChevronLeft size={16} />Back</button>;

  if (view === "slippage") return (
    <Sheet title="Slippage" onClose={onClose}>
      {back}
      <button type="button" className="swap-option" aria-pressed={!custom} onClick={() => setCustom(false)}>
        <strong>{smart}</strong>
        <span>Uses the recommended slippage for this pair.</span>
      </button>
      <button type="button" className="swap-option" aria-pressed={custom} onClick={() => setCustom(true)}>
        <strong>Custom</strong>
        <span>Higher slippage makes success more likely, but you may receive less.</span>
      </button>
      {custom && <>
        <input className="text-input" inputMode="decimal" aria-label="Slippage percent" value={percent} onChange={(e) => setPercent(e.target.value)} />
        {!validPercent ? <p className="error">Enter a number above 0 and up to {MAX_SLIPPAGE}.</p>
          : value > 1 && <p className="error">High slippage: you could receive noticeably less.</p>}
      </>}
      <button type="button" className="primary-button" disabled={custom && !validPercent}
        onClick={() => { props.onSlippage(custom ? value : undefined); setView("main"); }}>Confirm</button>
    </Sheet>
  );

  if (view === "recipient") return (
    <Sheet title="Receiving address" onClose={onClose}>
      {back}
      <input className="text-input" aria-label="Receiving address" placeholder="Leave empty for my wallet" value={to} onChange={(e) => setTo(e.target.value)} />
      {!validAddress && <p className="error">Enter a valid 0x address.</p>}
      <p className="error">Funds sent to a wrong address cannot be recovered.</p>
      <button type="button" className="primary-button" disabled={!validAddress} onClick={() => {
        const next = to.trim();
        props.onRecipient(next && next.toLowerCase() !== owner?.toLowerCase() ? next as Address : undefined);
        setView("main");
      }}>Confirm</button>
    </Sheet>
  );

  const receiving = recipient ?? owner;
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="swap-group">
        <button type="button" className="swap-row" onClick={() => setView("slippage")}>
          <span>Slippage</span>
          <strong>{slippage === undefined ? smart : `${slippage}%`}<ChevronRight size={15} /></strong>
        </button>
        <div className="swap-row"><span>Min amount received</span><strong>{props.minReceived}</strong></div>
      </div>
      <div className="swap-group">
        <button type="button" className="swap-row" disabled={!owner} onClick={() => setView("recipient")}>
          <span>Receiving address</span>
          <strong>{receiving ? short(receiving) : "--"}<ChevronRight size={15} /></strong>
        </button>
        <div className="swap-row"><span>Provider</span><strong>{props.provider}</strong></div>
      </div>
      <div className="swap-group">
        <div className="swap-row"><span>TX fee (estimate)</span><strong>{props.fee}</strong></div>
      </div>
    </Sheet>
  );
}
