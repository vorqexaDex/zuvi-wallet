import { Suspense, lazy, useEffect, useState, type PropsWithChildren } from "react";
import { getRuntimeConfig } from "../utils/runtime-config";
import { WalletContext, unconfiguredWallet, type Wallet } from "./context";

const PrivyHost = lazy(() => import("./PrivyHost"));
const loadingWallet: Wallet = { ...unconfiguredWallet, configured: true, ready: false };

export function WalletProvider({ children, dark }: PropsWithChildren<{ dark: boolean }>) {
  const configured = Boolean(getRuntimeConfig().VITE_PRIVY_APP_ID);
  const [wallet, setWallet] = useState<Wallet>(configured ? loadingWallet : unconfiguredWallet);

  // index.html shows a spinner until this point.
  useEffect(() => { if (wallet.ready) document.getElementById("splash")?.remove(); }, [wallet.ready]);

  return (
    <WalletContext.Provider value={wallet}>
      {children}
      {configured && <Suspense fallback={null}><PrivyHost dark={dark} onWallet={setWallet} /></Suspense>}
    </WalletContext.Provider>
  );
}
