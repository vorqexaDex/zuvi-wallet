import { memo, useEffect, useMemo, useState } from "react";
import {
  PrivyProvider, useExportWallet, useImportWallet, usePrivy, useSendTransaction, useWallets, type PrivyClientConfig
} from "@privy-io/react-auth";
import { createWalletClient, custom, type Address } from "viem";
import { getRuntimeConfig } from "../utils/runtime-config";
import { LAST_ADDRESS, clearWalletCache, writeCache } from "../utils/cache";
import { CHAINS, getChain } from "../utils/chains";
import type { Wallet } from "./context";

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { ready, authenticated, login, logout, getAccessToken } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { exportWallet } = useExportWallet();
  const { importWallet } = useImportWallet();
  const [selected, setSelected] = useState(() => localStorage.getItem("zuvi-wallet-address"));
  const owned = wallets.filter((w) => w.walletClientType === "privy");
  const embedded = owned.find((w) => w.address === selected) ?? owned[0];
  const address = authenticated ? (embedded?.address as Address | undefined) : undefined;

  // Signed-in users are not "ready" until their wallet is, so saved balances stay on screen.
  const loaded = ready && (!authenticated || walletsReady);

  useEffect(() => {
    if (address) writeCache(LAST_ADDRESS, address);
    else if (ready && !authenticated) clearWalletCache();
  }, [address, ready, authenticated]);

  const value = useMemo<Wallet>(() => {
    const need = () => {
      if (!embedded || !address) throw new Error("Your wallet is still loading. Try again in a moment.");
      return { embedded, address };
    };
    return {
      configured: true, ready: loaded, authenticated, address, getAccessToken,
      addresses: authenticated ? owned.map((w) => w.address as Address) : [],
      selectAddress: (next) => { localStorage.setItem("zuvi-wallet-address", next); setSelected(next); },
      async importKey(privateKey) {
        const imported = await importWallet({ privateKey });
        localStorage.setItem("zuvi-wallet-address", imported.address);
        setSelected(imported.address);
      },
      login: () => login(),
      logout: () => void logout(),
      exportKey: () => void exportWallet({ address: need().address }),
      async sendTransaction(tx) {
        const { address: from } = need();
        const { hash } = await sendTransaction(tx, { address: from });
        return hash;
      },
      async getWalletClient(chainId) {
        const { embedded, address } = need();
        await embedded.switchChain(chainId);
        return createWalletClient({
          account: address,
          chain: getChain(chainId),
          transport: custom(await embedded.getEthereumProvider())
        });
      }
    };
  }, [loaded, authenticated, address, embedded, login, logout, getAccessToken, sendTransaction, exportWallet, importWallet, wallets]);

  useEffect(() => { onWallet(value); }, [value, onWallet]);
  return null;
}

// Sits beside the app, not around it, so screens draw before Privy has downloaded.
function PrivyHost({ dark, onWallet }: { dark: boolean; onWallet(wallet: Wallet): void }) {
  const config = getRuntimeConfig();
  const loginMethods = config.VITE_PRIVY_LOGIN_METHODS
    .split(",").map((m) => m.trim()).filter(Boolean) as PrivyClientConfig["loginMethods"];
  return (
    <PrivyProvider
      appId={config.VITE_PRIVY_APP_ID}
      config={{
        loginMethods,
        appearance: { theme: dark ? "dark" : "light", accentColor: "#800000", logo: "/brand/zuvi-favicon.svg" },
        supportedChains: CHAINS,
        defaultChain: CHAINS[0],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } }
      }}
    >
      <PrivyBridge onWallet={onWallet} />
    </PrivyProvider>
  );
}

export default memo(PrivyHost);
