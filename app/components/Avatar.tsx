import { UserRound } from "lucide-react";

export function Avatar({ photo }: { photo?: string }) {
  return <span className="avatar">{photo ? <img src={photo} alt="" /> : <UserRound size={34} />}</span>;
}
