import { createContext, useContext } from "react";
import type { Address, Hex, WalletClient } from "viem";

export interface Wallet {
  configured: boolean;
  ready: boolean;
  authenticated: boolean;
  address?: Address;
  addresses: Address[];
  selectAddress(address: Address): void;
  /** Privy cannot delete a wallet, so this hides it until its private key is imported again. */
  removeWallet(address: Address): void;
  importKey(privateKey: string): Promise<void>;
  login(): void;
  logout(): void;
  exportKey(): void;
  sendTransaction(tx: { chainId: number; to: Address; value?: bigint; data?: Hex }): Promise<Hex>;
  getWalletClient(chainId: number): Promise<WalletClient>;
  getAccessToken(): Promise<string | null>;
  /** A second wallet that only receives referral earnings. Not listed in `addresses`. */
  referralAddress?: Address;
  createReferralWallet(): Promise<void>;
  /** Opens Privy's card purchase window. The coin is delivered to the selected wallet. */
  buyCrypto(to: { chainId: number; asset: string }): Promise<void>;
  sendFromReferral(tx: { chainId: number; to: Address; value?: bigint; data?: Hex }): Promise<Hex>;
}

const unavailable = async (): Promise<never> => { throw new Error("Sign-in is not configured yet"); };

export const unconfiguredWallet: Wallet = {
  configured: false, ready: true, authenticated: false, addresses: [], removeWallet: () => {},
  login: () => {}, logout: () => {}, exportKey: () => {}, selectAddress: () => {}, importKey: unavailable,
  sendTransaction: unavailable, getWalletClient: unavailable, getAccessToken: async () => null,
  createReferralWallet: unavailable, buyCrypto: unavailable, sendFromReferral: unavailable
};

export const WalletContext = createContext<Wallet>(unconfiguredWallet);
export const useWallet = () => useContext(WalletContext);
