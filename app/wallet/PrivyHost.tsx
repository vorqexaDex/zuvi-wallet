import { memo, useEffect, useMemo, useState } from "react";
import {
  PrivyProvider, useExportWallet, useImportWallet, usePrivy, useSendTransaction, useWallets, type PrivyClientConfig
} from "@privy-io/react-auth";
import { useCreateWallet as useCreateSolanaWallet, useExportWallet as useExportSolanaWallet, useImportWallet as useImportSolanaWallet, useSignTransaction as useSignSolanaTransaction, useWallets as useSolanaWallets } from "@privy-io/react-auth/solana";
import { createWalletClient, custom, type Address } from "viem";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";
import { getRuntimeConfig } from "../utils/runtime-config";
import { LAST_ADDRESS, clearWalletCache, writeCache } from "../utils/cache";
import { CHAINS, getChain } from "../utils/chains";
import type { Wallet } from "./context";

// One creation at a time, and one automatic attempt per account.
let creating: Promise<unknown> | undefined;
let autoCreatedFor: string | undefined;

function PrivyBridge({ onWallet }: { onWallet(wallet: Wallet): void }) {
  const { ready, authenticated, user, login, logout, getAccessToken } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { exportWallet } = useExportWallet();
  const { importWallet } = useImportWallet();
  const { createWallet: createSolana } = useCreateSolanaWallet();
  const { exportWallet: exportSolana } = useExportSolanaWallet();
  const { wallets: solanaWallets } = useSolanaWallets();
  const { signTransaction: signSolana } = useSignSolanaTransaction();
  const { importWallet: importSolana } = useImportSolanaWallet();
  const solanaOwned = (user?.linkedAccounts ?? []).flatMap((a) =>
    a.type === "wallet" && a.chainType === "solana" && a.walletClientType === "privy" ? [a.address] : []);
  const [selectedSolana, setSelectedSolana] = useState(() => localStorage.getItem("zuvi-solana-address"));
  const solanaAddress = authenticated ? (solanaOwned.find((a) => a === selectedSolana) ?? solanaOwned[0]) : undefined;
  const chooseSolana = (next: string) => { localStorage.setItem("zuvi-solana-address", next); setSelectedSolana(next); };
  const createSolanaOnce = () => {
    creating ??= createSolana().finally(() => { creating = undefined; });
    return creating;
  };
  const [selected, setSelected] = useState(() => localStorage.getItem("zuvi-wallet-address"));
  const owned = wallets.filter((w) => w.walletClientType === "privy");
  const embedded = owned.find((w) => w.address === selected) ?? owned[0];
  const address = authenticated ? (embedded?.address as Address | undefined) : undefined;

  // Wait for both embedded wallet providers before exposing the live wallet.
  const loaded = ready && (!authenticated || walletsReady);

  useEffect(() => {
    if (address) writeCache(LAST_ADDRESS, address);
    else if (ready && !authenticated) clearWalletCache();
  }, [address, ready, authenticated]);


  // A new account gets both wallets: once the EVM one exists, create the Solana one.
  useEffect(() => {
    if (!loaded || !address || solanaAddress || autoCreatedFor === address) return;
    autoCreatedFor = address;
    createSolanaOnce().catch(() => { /* the wallet page offers a retry */ });
  }, [loaded, address, solanaAddress]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<Wallet>(() => {
    const need = () => {
      if (!embedded || !address) throw new Error("Your wallet is still loading. Try again in a moment.");
      return { embedded, address };
    };
    return {
      configured: true, ready: loaded, authenticated, address, getAccessToken,
      addresses: authenticated ? owned.map((w) => w.address as Address) : [],
      solanaAddress,
      async createSolanaWallet() { await createSolana(); },
      solanaAddresses: authenticated ? solanaOwned : [],
      selectSolanaAddress: chooseSolana,
      async importSolanaKey(privateKey) {
        const imported = await importSolana({ privateKey });
        chooseSolana(imported.address);
      },
      async exportSolanaKey() {
        if (!solanaAddress) throw new Error("Create your Solana address first.");
        await exportSolana({ address: solanaAddress });
      },
      async signSolanaTransaction(transaction) {
        const signer = solanaWallets.find((w) => w.address === solanaAddress);
        if (!signer) throw new Error("Your Solana wallet is still loading. Try again in a moment.");
        const { signedTransaction } = await signSolana({ transaction, wallet: signer, chain: "solana:mainnet" });
        return signedTransaction;
      },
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
  }, [loaded, authenticated, address, embedded, login, logout, getAccessToken, sendTransaction, exportWallet, importWallet, wallets, solanaAddress, solanaOwned.join(), importSolana, createSolana, exportSolana, solanaWallets, signSolana]);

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
        // Privy's confirmation window reads from this to show what is being signed.
        solana: { rpcs: { "solana:mainnet": {
          rpc: createSolanaRpc(config.VITE_SOLANA_RPC),
          rpcSubscriptions: createSolanaRpcSubscriptions("wss://api.mainnet-beta.solana.com") // our server route has no WebSocket
        } } },
        defaultChain: CHAINS[0],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } }
      }}
    >
      <PrivyBridge onWallet={onWallet} />
    </PrivyProvider>
  );
}

export default memo(PrivyHost);
