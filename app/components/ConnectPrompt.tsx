import { useWallet } from "../wallet/context";

export function ConnectButton({ label = "Create or open wallet" }: { label?: string }) {
  const wallet = useWallet();
  return (
    <>
      <button className="primary-button" type="button" disabled={!wallet.configured || !wallet.ready || wallet.authenticated} onClick={wallet.login}>
        {!wallet.configured ? "Sign-in not set up" : wallet.authenticated ? "Preparing your wallet…" : label}
      </button>
      {!wallet.configured && <p className="note">Add your Privy app ID in <code>public/config.js</code> to turn on social sign-in.</p>}
    </>
  );
}
