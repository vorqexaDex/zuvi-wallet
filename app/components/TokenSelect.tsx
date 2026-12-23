import { CHAINS, tokensOn, type Token } from "../utils/chains";
import { SOLANA_ASSETS, SOLANA_ID, networkName } from "../utils/solana";

const listOn = (chainId: number) => chainId === SOLANA_ID ? SOLANA_ASSETS : tokensOn(chainId);

export function TokenSelect({ label, value, onChange, disabled }:
  { label: string; value: Token; onChange(t: Token): void; disabled?: boolean }) {
  return (
    <div className="selects">
      <select aria-label={`${label} token`} disabled={disabled} value={value.address}
        onChange={(e) => onChange(listOn(value.chainId).find((t) => t.address === e.target.value)!)}>
        {listOn(value.chainId).map((t) => <option key={t.address} value={t.address}>{t.symbol}</option>)}
      </select>
      <select aria-label={`${label} network`} disabled={disabled} value={value.chainId}
        onChange={(e) => {
          const list = listOn(Number(e.target.value));
          onChange(list.find((t) => t.symbol === value.symbol) ?? list[0]);
        }}>
        {[...CHAINS.map((c) => c.id as number), SOLANA_ID].map((id) => <option key={id} value={id}>on {networkName(id)}</option>)}
      </select>
    </div>
  );
}
