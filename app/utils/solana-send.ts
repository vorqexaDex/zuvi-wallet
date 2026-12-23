import {
  address, appendTransactionMessageInstructions, blockhash, compileTransaction, createNoopSigner,
  createTransactionMessage, getBase64Decoder, getSignatureFromTransaction, getTransactionDecoder,
  getTransactionEncoder, isAddress, isOffCurveAddress, pipe, setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash, type Instruction
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS, findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getTransferCheckedInstruction
} from "@solana-program/token";
import { SOL_NATIVE, rpc } from "./solana";

export interface SolanaToken { mint?: string; decimals: number; program?: string }

/** Network fee in lamports for a transaction with one signature and no priority fee. */
export const SOL_FEE = 5000n;

const base64 = (bytes: Uint8Array) => getBase64Decoder().decode(bytes);

export function recipientProblem(from: string, to: string): string | undefined {
  if (!isAddress(to)) return "That is not a valid Solana address.";
  if (to === from) return "That is your own address.";
  if (to === SOL_NATIVE || isOffCurveAddress(address(to))) return "Use the recipient's wallet address, not a token or program address.";
  return undefined;
}

/** Builds an unsigned transfer and rehearses it on the network, so failures show before approval. */
export async function buildSolanaTransfer(from: string, to: string, token: SolanaToken, units: bigint): Promise<Uint8Array> {
  const problem = recipientProblem(from, to);
  if (problem) throw new Error(problem);
  if (units <= 0n) throw new Error("Enter a valid amount.");

  // Tokens sent to a token account or program address can be lost for good.
  const { value: recipient } = await rpc<{ value: { owner: string } | null }>("getAccountInfo", [to, { encoding: "base64" }]);
  if (recipient && recipient.owner !== SOL_NATIVE) throw new Error("That address is not a normal wallet. Ask for the recipient's wallet address.");

  const owner = createNoopSigner(address(from));
  const instructions: Instruction[] = [];
  if (!token.mint) {
    instructions.push(getTransferSolInstruction({ source: owner, destination: address(to), amount: units }));
  } else {
    const mint = address(token.mint);
    const tokenProgram = token.program ? address(token.program) : TOKEN_PROGRAM_ADDRESS;
    const [source] = await findAssociatedTokenPda({ owner: owner.address, mint, tokenProgram });
    const [destination] = await findAssociatedTokenPda({ owner: address(to), mint, tokenProgram });
    instructions.push(
      // Opens the recipient's token account if they have none. The sender pays for it.
      getCreateAssociatedTokenIdempotentInstruction({ payer: owner, ata: destination, owner: address(to), mint, tokenProgram }),
      getTransferCheckedInstruction({ source, mint, destination, authority: owner, amount: units, decimals: token.decimals }, { programAddress: tokenProgram })
    );
  }

  const { value: latest } = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(owner.address, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash({ blockhash: blockhash(latest.blockhash), lastValidBlockHeight: BigInt(latest.lastValidBlockHeight) }, m),
    (m) => appendTransactionMessageInstructions(instructions, m)
  );
  const bytes = new Uint8Array(getTransactionEncoder().encode(compileTransaction(message)));

  const { value: rehearsal } = await rpc<{ value: { err: unknown } }>("simulateTransaction",
    [base64(bytes), { encoding: "base64", sigVerify: false, commitment: "confirmed" }]);
  if (rehearsal.err) {
    const reason = JSON.stringify(rehearsal.err);
    throw new Error(/Rent|InsufficientFundsForFee|"Custom":1\b/.test(reason)
      ? "Not enough funds. Keep a little SOL for fees. A new recipient also needs a small minimum amount."
      : "This transfer would fail, so it was not sent. Check the amount and your SOL balance.");
  }
  return bytes;
}

/** The transaction ID is known as soon as it is signed, before anything is sent. */
export function signatureOf(signed: Uint8Array): string {
  return getSignatureFromTransaction(getTransactionDecoder().decode(signed));
}

/** Sends a signed transaction and waits for confirmation. Once called, assume money may have moved. */
export async function submitSolanaTransaction(signed: Uint8Array, waitMs = 2000, tries = 30): Promise<"confirmed" | "failed" | "unknown"> {
  const signature = signatureOf(signed);
  await rpc("sendTransaction", [base64(signed), { encoding: "base64", preflightCommitment: "confirmed" }]);
  for (let i = 0; i < tries; i++) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    try {
      const { value } = await rpc<{ value: ({ err: unknown; confirmationStatus?: string } | null)[] }>("getSignatureStatuses", [[signature]]);
      const status = value[0];
      if (status?.err) return "failed";
      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return "confirmed";
    } catch { /* a missed check says nothing about the transfer; try again */ }
  }
  return "unknown";
}
