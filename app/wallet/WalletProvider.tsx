import { useMemo, useState, type PropsWithChildren } from "react";
import {
  PrivyProvider, useExportWallet, useImportWallet, usePrivy, useSendTransaction, useWallets, type PrivyClientConfig
} from "@privy-io/react-auth";
import { createWalletClient, custom, type Address } from "viem";
import { getRuntimeConfig } from "../utils/runtime-config";
import { CHAINS, getChain } from "../utils/chains";
import { WalletContext, unconfiguredWallet, type Wallet } from "./context";

function PrivyBridge({ children }: PropsWithChildren) {
  const { ready, authenticated, login, logout, getAccessToken } = usePrivy();
  const { wallets } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { exportWallet } = useExportWallet();
  const { importWallet } = useImportWallet();
  const [selected, setSelected] = useState(() => localStorage.getItem("zuvi-wallet-address"));
  const owned = wallets.filter((w) => w.walletClientType === "privy");
  const embedded = owned.find((w) => w.address === selected) ?? owned[0];
  const address = authenticated ? (embedded?.address as Address | undefined) : undefined;

  const value = useMemo<Wallet>(() => {
    const need = () => {
      if (!embedded || !address) throw new Error("Your wallet is still loading. Try again in a moment.");
      return { embedded, address };
    };
    return {
      configured: true, ready, authenticated, address, getAccessToken,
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
  }, [ready, authenticated, address, embedded, login, logout, getAccessToken, sendTransaction, exportWallet, importWallet, wallets]);

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function WalletProvider({ children, dark }: PropsWithChildren<{ dark: boolean }>) {
  const config = getRuntimeConfig();
  if (!config.VITE_PRIVY_APP_ID) {
    return <WalletContext.Provider value={unconfiguredWallet}>{children}</WalletContext.Provider>;
  }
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
      <PrivyBridge>{children}</PrivyBridge>
    </PrivyProvider>
  );
}
