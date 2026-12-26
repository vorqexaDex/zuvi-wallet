import { formatUnits, parseUnits } from "viem";

/** Returns base units, or null for anything that is not a positive amount the token can hold. */
export function toUnits(value: string, decimals: number): bigint | null {
  const v = value.trim();
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(v)) return null;
  if ((v.split(".")[1]?.length ?? 0) > decimals) return null;
  const units = parseUnits(v, decimals);
  return units > 0n ? units : null;
}

/** Truncates (never rounds up) so a displayed balance is never more than the real one. */
export function pretty(units: bigint, decimals: number, places = 6): string {
  const [whole, fraction = ""] = formatUnits(units, decimals).split(".");
  const cut = fraction.slice(0, places).replace(/0+$/, "");
  if (!cut && whole === "0" && units > 0n) return `<0.${"0".repeat(places - 1)}1`;
  return `${BigInt(whole).toLocaleString("en-US")}${cut ? `.${cut}` : ""}`;
}

/** A short message for people. Technical details from libraries and servers are not shown. */
export function errorMessage(error: unknown): string {
  const e = error as { shortMessage?: string; message?: string };
  const text = e?.shortMessage ?? e?.message ?? "";
  if (/reject|denied|cancell?ed/i.test(text)) return "You cancelled the request.";
  if (/insufficient/i.test(text)) return "Not enough balance for the amount and network fee.";
  if (/failed to fetch|network|timeout|timed out|load failed/i.test(text)) return "Connection problem. Try again.";
  if (/no (available )?(quote|route)/i.test(text)) return "No route found. Try another amount or token.";
  // Our own messages are short plain sentences.
  const plain = text.length > 0 && text.length <= 100 && !/[{}\[\]<>_]|https?:|0x[0-9a-f]{6}|\b(HTTP|RPC|API|JSON)\b|\n/i.test(text);
  return plain ? text : "Something went wrong. Please try again.";
}

/** For sorting only: biggest USD value first, then holdings without a price, then empty. */
export function holdingRank(units: bigint | undefined, decimals: number, price: number | undefined): number {
  if (!units) return -2;
  return price === undefined ? -1 : Number(formatUnits(units, decimals)) * price;
}
