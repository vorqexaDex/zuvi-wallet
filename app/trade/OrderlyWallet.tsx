import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { WalletConnectorContext, type WalletConnectorContextState } from "@orderly.network/hooks";
import { ChainNamespace } from "@orderly.network/types";
import { useWallet } from "../wallet/context";

export const TRADE_CHAINS = [8453, 42161, 10, 1];

/** Hands Zuvi's Privy wallet to Orderly, so there is one sign-in and one session. */
export function OrderlyWallet({ children }: PropsWithChildren) {
  const wallet = useWallet();
  const [chainId, setChainId] = useState(TRADE_CHAINS[0]);
  const [provider, setProvider] = useState<{ request(args: any): Promise<any>; on(): void; removeListener(): void }>();

  useEffect(() => {
    let stale = false;
    setProvider(undefined);
    if (!wallet.address) return;
    wallet.getWalletClient(chainId).then((client) => {
      if (!stale) setProvider({ request: (args) => client.request(args), on: () => {}, removeListener: () => {} });
    }).catch(() => {});
    return () => { stale = true; };
  }, [wallet.address, chainId]); // eslint-disable-line react-hooks/exhaustive-deps

  const state = useMemo(() => wallet.address && provider ? {
    label: "Zuvi Wallet", icon: "/brand/zuvi-favicon.svg", provider,
    accounts: [{ address: wallet.address }],
    chains: [{ id: chainId, namespace: ChainNamespace.evm }]
  } : null, [wallet.address, provider, chainId]);

  const connect = useCallback(async () => {
    if (!wallet.authenticated) wallet.login();
    return state ? [state] : [];
  }, [wallet.authenticated, wallet.login, state]);

  const value = {
    connect,
    disconnect: async () => { wallet.logout(); return []; },
    connecting: !wallet.ready,
    wallet: state,
    connectedChain: state ? state.chains[0] : null,
    setChain: async ({ chainId: next }: { chainId: string | number }) => {
      if (!TRADE_CHAINS.includes(Number(next))) return false;
      setChainId(Number(next));
      return true;
    },
    settingChain: false,
    chains: TRADE_CHAINS.map((id) => ({ id })),
    namespace: state ? ChainNamespace.evm : null
  } as unknown as WalletConnectorContextState;

  return <WalletConnectorContext.Provider value={value}>{children}</WalletConnectorContext.Provider>;
}
