import { address, getAddressEncoder } from "@solana/kit";
import type { Wallet, WalletAccount } from "@wallet-standard/base";

/**
 * The shape LI.FI signs with. Every signature goes through `sign`, which is the
 * same Privy call Send uses, so Privy's confirmation window always appears.
 */
export function lifiSolanaWallet(owner: string, sign: (transaction: Uint8Array) => Promise<Uint8Array>): Wallet {
  const account: WalletAccount = {
    address: owner,
    publicKey: getAddressEncoder().encode(address(owner)),
    chains: ["solana:mainnet"],
    features: ["solana:signTransaction"]
  };
  return {
    version: "1.0.0",
    name: "Zuvi",
    icon: "data:image/svg+xml;base64,PHN2Zy8+",
    chains: ["solana:mainnet"],
    accounts: [account],
    features: {
      "solana:signTransaction": {
        version: "1.0.0",
        supportedTransactionVersions: ["legacy", 0],
        async signTransaction(...inputs: { transaction: Uint8Array }[]) {
          const outputs: { signedTransaction: Uint8Array }[] = [];
          // One at a time, so each approval window is shown in turn.
          for (const input of inputs) outputs.push({ signedTransaction: await sign(input.transaction) });
          return outputs;
        }
      }
    }
  };
}
