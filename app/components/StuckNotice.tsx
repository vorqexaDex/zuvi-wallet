import { useEffect, useState } from "react";
import { useWallet } from "../wallet/context";

const WAIT_MS = 20_000;

// Privy does not retry a failed start-up, so only a page reload can recover.
export function StuckNotice() {
  const { configured, ready } = useWallet();
  const [stuck, setStuck] = useState(false);
  const waiting = configured && !ready;

  useEffect(() => {
    if (!waiting) { setStuck(false); return; }
    const timer = setTimeout(() => setStuck(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  useEffect(() => {
    if (!stuck) return;
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [stuck]);

  if (!waiting || !stuck) return null;
  return (
    <div className="card" role="alert" style={{ marginBottom: 16 }}>
      <p className="note">Your wallet is taking too long to connect. Check your internet and try again.</p>
      <button type="button" className="primary-button" onClick={() => window.location.reload()}>Retry</button>
    </div>
  );
}
