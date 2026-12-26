import { Link } from "react-router-dom";
import { Spinner } from "./Spinner";
import { useWallet } from "../wallet/context";

export function ConnectButton({ label = "Create wallet" }: { label?: string }) {
  const wallet = useWallet();
  return (
    <>
      <button className="primary-button" type="button" disabled={!wallet.configured || !wallet.ready || wallet.authenticated} onClick={wallet.login}>
        {!wallet.configured ? "Create wallet" : wallet.authenticated ? <Spinner label="Preparing your wallet" /> : label}
      </button>
      {!wallet.configured && <p className="note">Sign-in is unavailable right now.</p>}
      {wallet.configured && !wallet.authenticated && <p className="note">By continuing, you agree to the <Link className="link" to="/profile/terms">Terms of Use</Link>.</p>}
    </>
  );
}
