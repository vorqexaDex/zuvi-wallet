import { createContext, useContext } from "react";
import type { Address, Hex, WalletClient } from "viem";

export interface Wallet {
  configured: boolean;
  ready: boolean;
  authenticated: boolean;
  address?: Address;
  login(): void;
  logout(): void;
  exportKey(): void;
  sendTransaction(tx: { chainId: number; to: Address; value?: bigint; data?: Hex }): Promise<Hex>;
  getWalletClient(chainId: number): Promise<WalletClient>;
  getAccessToken(): Promise<string | null>;
}

const unavailable = async (): Promise<never> => { throw new Error("Sign-in is not configured yet"); };

export const unconfiguredWallet: Wallet = {
  configured: false, ready: true, authenticated: false,
  login: () => {}, logout: () => {}, exportKey: () => {},
  sendTransaction: unavailable, getWalletClient: unavailable, getAccessToken: async () => null
};

export const WalletContext = createContext<Wallet>(unconfiguredWallet);
export const useWallet = () => useContext(WalletContext);
