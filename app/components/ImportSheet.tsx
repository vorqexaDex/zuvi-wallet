import { Spinner } from "./Spinner";
import { useState } from "react";
import { Sheet } from "./Sheet";
import { useWallet } from "../wallet/context";

export function ImportSheet({ onClose }: { onClose(): void }) {
  const wallet = useWallet();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const valid = /^(0x)?[0-9a-fA-F]{64}$/.test(key.trim());

  async function submit() {
    if (!valid || busy) return;
    const privateKey = key.trim();
    setKey("");
    setBusy(true);
    setFailed(false);
    try {
      await wallet.importKey(privateKey);
      onClose();
    } catch {
      // Never show or log the raw error: it may contain the key.
      setFailed(true);
    } finally { setBusy(false); }
  }

  return (
    <Sheet title="Import wallet" onClose={onClose}>
      <label className="field" htmlFor="import-key">Private key</label>
      <input id="import-key" type="password" className="text-input" autoComplete="off" spellCheck={false} value={key} disabled={busy} onChange={(e) => setKey(e.target.value)} />
      <p className="note">Only import a key you own. Zuvi support will never ask for it.</p>
      {failed && <p className="error">Import failed. Check the key. You can only import one wallet.</p>}
      <button type="button" className="primary-button" disabled={!valid || busy} onClick={submit}>{busy ? <Spinner label="Importing" /> : "Import wallet"}</button>
    </Sheet>
  );
}
