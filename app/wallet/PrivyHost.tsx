import { memo, useEffect, useMemo, useState } from "react";
import {
  PrivyProvider, useExportWallet, useImportWallet, usePrivy, useSendTransaction, useWallets, type PrivyClientConfig
} from "@privy-io/react-auth";
import { createWalletClient, custom, type Address } from "viem";
import { getRuntimeConfig } from "../utils/runtime-config";
import { LAST_ADDRESS, clearWalletCache, readCache, writeCache } from "../utils/cache";
import { CHAINS, getChain } from "../utils/chains";
import type { Wallet } from "./context";

const REMOVED = "zuvi-removed-wallets";

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { ready, authenticated, login, logout, getAccessToken } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { exportWallet } = useExportWallet();
  const { importWallet } = useImportWallet();
  const [selected, setSelected] = useState(() => localStorage.getItem("zuvi-wallet-address"));
  const [removed, setRemoved] = useState(() => readCache<string[]>(REMOVED) ?? []);
  const all = wallets.filter((w) => w.walletClientType === "privy");
  const kept = all.filter((w) => !removed.includes(w.address));
  // Never leave a signed-in user with no wallet at all.
  const owned = kept.length ? kept : all;
  const saveRemoved = (next: string[]) => { writeCache(REMOVED, next); setRemoved(next); };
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
      removed: authenticated ? all.filter((w) => !owned.includes(w)).map((w) => w.address as Address) : [],
      removeWallet: (gone) => { if (owned.some((w) => w.address !== gone)) saveRemoved([...removed, gone]); },
      restoreWallets: () => saveRemoved(removed.filter((a) => !all.some((w) => w.address === a))),
      async importKey(privateKey) {
        const imported = await importWallet({ privateKey });
        saveRemoved(removed.filter((a) => a !== imported.address));
        localStorage.setItem("zuvi-wallet-address", imported.address);
        setSelected(imported.address);
      },
      login: () => login(),
      logout: () => void logout(),
      // Private key only: it opens exactly this wallet. A seed phrase can open a different address elsewhere.
      exportKey: () => void exportWallet({ address: need().address, uiOptions: { seedPhraseDisplayMode: "hidden" } }),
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
  }, [loaded, authenticated, address, embedded, login, logout, getAccessToken, sendTransaction, exportWallet, importWallet, wallets, removed]);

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
