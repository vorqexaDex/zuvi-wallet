import { useState } from "react";
import { Sheet } from "./Sheet";
import { WalletTypeSwitch, type WalletType } from "./WalletTypeSwitch";
import { useWallet } from "../wallet/context";

// EVM keys are 64 hex characters. Solana keys are 64 bytes written in base58.
const KEY_FORMAT: Record<WalletType, RegExp> = {
  evm: /^(0x)?[0-9a-fA-F]{64}$/,
  solana: /^[1-9A-HJ-NP-Za-km-z]{86,88}$/
};

export function ImportSheet({ onClose }: { onClose(): void }) {
  const wallet = useWallet();
  const [type, setType] = useState<WalletType>("evm");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const valid = KEY_FORMAT[type].test(key.trim());

  async function submit() {
    if (!valid || busy) return;
    const privateKey = key.trim();
    setKey("");
    setBusy(true);
    setFailed(false);
    try {
      if (type === "solana") await wallet.importSolanaKey(privateKey);
      else await wallet.importKey(privateKey);
      onClose();
    } catch {
      // Never show or log the raw error: it may contain the key.
      setFailed(true);
    } finally { setBusy(false); }
  }

  return (
    <Sheet title="Import wallet" onClose={onClose}>
      <WalletTypeSwitch value={type} disabled={busy} onChange={(t) => { setType(t); setKey(""); setFailed(false); }} />
      <label className="field" htmlFor="import-key">{type === "solana" ? "Solana private key" : "EVM private key"}</label>
      <input id="import-key" type="password" className="text-input" autoComplete="off" spellCheck={false} value={key} disabled={busy} onChange={(e) => setKey(e.target.value)} />
      <p className="note">Only import a key you own. Zuvi support will never ask for it.</p>
      {failed && <p className="error">Import failed. Check the key. You can only import one wallet of each type.</p>}
      <button type="button" className="primary-button" disabled={!valid || busy} onClick={submit}>{busy ? "Importing…" : "Import wallet"}</button>
    </Sheet>
  );
}
