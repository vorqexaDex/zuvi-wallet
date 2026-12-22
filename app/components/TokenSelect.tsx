import { CHAINS, getChain, tokensOn, type Token } from "../utils/chains";

export function TokenSelect({ label, value, onChange, disabled }:
  { label: string; value: Token; onChange(t: Token): void; disabled?: boolean }) {
  return (
    <div className="selects">
      <select aria-label={`${label} token`} disabled={disabled} value={value.address}
        onChange={(e) => onChange(tokensOn(value.chainId).find((t) => t.address === e.target.value)!)}>
        {tokensOn(value.chainId).map((t) => <option key={t.address} value={t.address}>{t.symbol}</option>)}
      </select>
      <select aria-label={`${label} network`} disabled={disabled} value={value.chainId}
        onChange={(e) => {
          const list = tokensOn(Number(e.target.value));
          onChange(list.find((t) => t.symbol === value.symbol) ?? list[0]);
        }}>
        {CHAINS.map((c) => <option key={c.id} value={c.id}>on {getChain(c.id).name}</option>)}
      </select>
    </div>
  );
}
