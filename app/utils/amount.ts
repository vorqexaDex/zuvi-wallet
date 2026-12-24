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

export function errorMessage(error: unknown): string {
  const e = error as { shortMessage?: string; message?: string };
  const text = e?.shortMessage ?? e?.message ?? "Something went wrong";
  return text.length > 180 ? `${text.slice(0, 180)}…` : text;
}

/** For sorting only: biggest USD value first, then holdings without a price, then empty. */
export function holdingRank(units: bigint | undefined, decimals: number, price: number | undefined): number {
  if (!units) return -2;
  return price === undefined ? -1 : Number(formatUnits(units, decimals)) * price;
}
