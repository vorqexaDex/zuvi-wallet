import { handleSolanaRpc } from "../server/solana-rpc.js";

export function POST(request: Request) {
  return handleSolanaRpc(request, process.env);
}
