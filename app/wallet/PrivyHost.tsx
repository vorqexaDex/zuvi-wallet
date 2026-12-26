/// <reference types="vite/client" />
import { memo, useEffect, useMemo, useState } from "react";
import {
  PrivyProvider, useCreateWallet, useExportWallet, useFiatOnramp, useImportWallet, usePrivy, useSendTransaction, useWallets, type PrivyClientConfig
} from "@privy-io/react-auth";
import { createWalletClient, custom, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { REMOVED_CHANGED, readRemoved, setRemovedFlag } from "../utils/removed";
import { getRuntimeConfig } from "../utils/runtime-config";
import { LAST_ADDRESS, clearWalletCache, writeCache } from "../utils/cache";
import { CHAINS, getChain } from "../utils/chains";
import type { Wallet } from "./context";

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { user, ready, authenticated, login, logout, getAccessToken } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { exportWallet } = useExportWallet();
  const { importWallet } = useImportWallet();
  const { createWallet } = useCreateWallet();
  const { fund } = useFiatOnramp();
  const [selected, setSelected] = useState(() => localStorage.getItem("zuvi-wallet-address"));
  const [removed, setRemoved] = useState(readRemoved);
  useEffect(() => {
    const changed = () => setRemoved(readRemoved());
    window.addEventListener(REMOVED_CHANGED, changed);
    return () => window.removeEventListener(REMOVED_CHANGED, changed);
  }, []);
  // The referral wallet is the second one Privy derives for the account (index 1).
  const referralAddress = user?.linkedAccounts.flatMap((a) =>
    a.type === "wallet" && a.walletClientType === "privy" && a.chainType === "ethereum" && !a.imported && a.walletIndex === 1
      ? [a.address as Address] : [])[0];
  const all = wallets.filter((w) => w.walletClientType === "privy" && w.address !== referralAddress);
  const kept = all.filter((w) => !removed.includes(w.address.toLowerCase()));
  // Never leave a signed-in user with no wallet at all.
  const owned = kept.length ? kept : all;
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
      removeWallet: (gone) => { if (owned.some((w) => w.address !== gone)) setRemovedFlag(gone, true); },
      async importKey(privateKey) {
        // A removed wallet is still in the account, so its key just brings it back.
        const key = (privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`) as Hex;
        const target = privateKeyToAccount(key).address.toLowerCase();
        const existing = all.find((w) => w.address.toLowerCase() === target);
        const { address: found } = existing ?? await importWallet({ privateKey });
        setRemovedFlag(found, false);
        localStorage.setItem("zuvi-wallet-address", found);
        setSelected(found);
      },
      login: () => login(),
      logout: () => void logout(),
      // Private key only: it opens exactly this wallet. A seed phrase can open a different address elsewhere.
      exportKey: () => void exportWallet({ address: need().address, uiOptions: { seedPhraseDisplayMode: "hidden" } }),
      async buyCrypto({ chainId, asset }) {
        await fund({
          source: { defaultAsset: "usd" },
          destination: { asset, chain: `eip155:${chainId}`, address: need().address },
          // Test purchases while developing; real money only in the built app.
          environment: import.meta.env.DEV ? "sandbox" : "production",
          defaultAmount: "20"
        });
      },
      async sendTransaction(tx) {
        const { address: from } = need();
        const { hash } = await sendTransaction(tx, { address: from });
        return hash;
      },
      referralAddress: authenticated ? referralAddress : undefined,
      async createReferralWallet() { await createWallet({ createAdditional: true }); },
      async sendFromReferral(tx) {
        if (!referralAddress) throw new Error("Your referral wallet is not ready.");
        const { hash } = await sendTransaction(tx, { address: referralAddress });
        return hash;
      },
      async getWalletClient(chainId) {
        const { embedded, address } = need();
        await embedded.switchChain(chainId);
        const provider = await embedded.getEthereumProvider();
        // The provider can still report the old network, so switch it directly too.
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: `0x${chainId.toString(16)}` }] });
        return createWalletClient({ account: address, chain: getChain(chainId), transport: custom(provider) });
      }
    };
  }, [loaded, authenticated, address, embedded, login, logout, getAccessToken, sendTransaction, exportWallet, importWallet, wallets, removed, referralAddress, createWallet, fund]);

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
