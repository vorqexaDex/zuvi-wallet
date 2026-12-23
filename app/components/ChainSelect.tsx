import { useState } from "react";
import { ChevronDown, Globe } from "lucide-react";
import { ChainIcon } from "./TokenIcon";
import { CHAINS, getChain } from "../utils/chains";
import { SOLANA_ID } from "../utils/solana";

export function ChainSelect({ value, onChange }: { value: number; onChange(id: number): void }) {
  const [open, setOpen] = useState(false);
  const options = [{ id: 0, name: "All networks" }, ...CHAINS.map((c) => ({ id: c.id as number, name: getChain(c.id).name })), { id: SOLANA_ID, name: "Solana" }];

  return (
    <div className="chain-select">
      <button type="button" className="chain-pill" aria-expanded={open} onClick={() => setOpen(!open)}>
        {value ? <ChainIcon id={value} /> : <Globe size={18} />}{options.find((o) => o.id === value)?.name}<ChevronDown size={14} />
      </button>
      {open && <div className="chain-menu">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => { onChange(o.id); setOpen(false); }}>{o.id ? <ChainIcon id={o.id} /> : <Globe size={18} />}{o.name}</button>
        ))}
      </div>}
    </div>
  );
}
