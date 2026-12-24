import { handleHistory } from "../server/history.js";

export function POST(request: Request) {
  return handleHistory(request, process.env);
}
