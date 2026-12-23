export type WalletType = "evm" | "solana";

export function WalletTypeSwitch({ value, onChange, disabled }:
  { value: WalletType; onChange(type: WalletType): void; disabled?: boolean }) {
  return (
    <div className="segmented" role="group" aria-label="Wallet type">
      {(["evm", "solana"] as const).map((t) => (
        <button key={t} type="button" aria-pressed={value === t} disabled={disabled} onClick={() => onChange(t)}>{t === "evm" ? "EVM" : "Solana"}</button>
      ))}
    </div>
  );
}
