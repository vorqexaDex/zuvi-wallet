// Vercel function. On another host, call handleFonbnk(request, process.env) from your own route.
import { handleFonbnk } from "../server/fonbnk.js";

export function POST(request: Request) {
  return handleFonbnk(request, process.env);
}
