// Vercel function. On another host, call handleSolanaRpc(request, process.env) from your own route.
import { handleSolanaRpc } from "../server/solana-rpc.js";

export function POST(request: Request) {
  return handleSolanaRpc(request, process.env);
}
