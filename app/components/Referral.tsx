import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { useWallet } from "../wallet/context";
import { fetchReferral, type ReferralInfo } from "../utils/sync";
import { ReferralEarnings } from "./ReferralEarnings";
import { ConnectButton } from "./ConnectPrompt";
import { Spinner } from "./Spinner";
import { Toast, type ToastState } from "./Toast";

export function Referral() {
  const { authenticated, getAccessToken, addresses, referralAddress, createReferralWallet } = useWallet();
  const [code, setCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [data, setData] = useState<ReferralInfo>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<ToastState>();

  useEffect(() => {
    if (!authenticated) { setData(undefined); return; }
    let live = true;
    setFailed(false);
    fetchReferral(getAccessToken, addresses, { wallet: referralAddress })
      .then((next) => { if (live) setData(next); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [authenticated, referralAddress, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!authenticated) return <ConnectButton />;
  if (failed) return (
    <div className="empty-state">
      Couldn't load your referral details.
      <button type="button" className="secondary-button" onClick={() => setAttempt(attempt + 1)}>Try again</button>
    </div>
  );
  if (!data) return <Spinner />;

  async function setUp() {
    setCreating(true);
    try { await createReferralWallet(); }
    catch { setToast({ kind: "error", text: "Couldn't create the wallet" }); }
    finally { setCreating(false); }
  }

  async function apply() {
    try {
      const next = await fetchReferral(getAccessToken, addresses, { ref: code.trim().toLowerCase(), wallet: referralAddress });
      setData(next);
      setToast(next.referred ? { kind: "done", text: "Code applied" } : { kind: "error", text: "That code didn't work" });
    } catch { setToast({ kind: "error", text: "Couldn't apply the code" }); }
  }

  const copy = () => navigator.clipboard.writeText(data.code)
    .then(() => setToast({ kind: "done", text: "Code copied" }))
    .catch(() => setToast({ kind: "error", text: "Couldn't copy" }));

  return (
    <div className="referral">
      {referralAddress ? <ReferralEarnings from={referralAddress} /> : (
        <div className="balance-card">
          <span>Referral earnings</span>
          <strong>$0.00</strong>
          <small>Set up your referral wallet to get your code and receive earnings.</small>
          <button type="button" className="primary-button" disabled={creating} onClick={() => void setUp()}>{creating ? "Setting up…" : "Set up"}</button>
        </div>
      )}

      {referralAddress && (
        <div className="card">
          <div className="field"><span>Your code</span><span>{data.invited} {data.invited === 1 ? "friend" : "friends"} joined</span></div>
          <strong className="referral-code">{data.code.toUpperCase()}</strong>
          <button type="button" className="secondary-button" onClick={copy}><Copy size={15} /> Copy code</button>
          <p className="note">You get 50% of Zuvi's fee when friends who use your code swap.</p>
        </div>
      )}

      <div className="card">
        <div className="field"><span>Friend's code</span></div>
        {data.referred ? <p className="note">You joined with a friend's code.</p> : (
          <>
            <input className="text-input" aria-label="Friend's code" placeholder="Paste code" maxLength={8} autoCapitalize="off" autoCorrect="off" spellCheck={false}
              disabled={!data.canEnter} value={code} onChange={(e) => setCode(e.target.value.trim())} />
            <button type="button" className="primary-button" disabled={!data.canEnter || code.length !== 8} onClick={() => void apply()}>Apply code</button>
            {!data.canEnter && <p className="note">Only new accounts can use a code, within 7 days of joining.</p>}
          </>
        )}
      </div>
      {toast && <Toast toast={toast} onClose={() => setToast(undefined)} />}
    </div>
  );
}
