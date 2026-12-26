import { handleProfile } from "../server/profile.js";

export function POST(request: Request) {
  return handleProfile(request, process.env);
}
