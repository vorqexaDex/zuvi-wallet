// The one rule for sharing a Zuvi fee with a referrer. Every paid feature should use it.
import { readPayTo } from "./referral";
import { getPlatformFeeRate } from "./runtime-config";

export const REFERRAL_SHARE = 0.5; // the referrer's part of Zuvi's fee

/** `fee` is Zuvi's part; `referrer`, when set, receives `referrerRate` of the same amount. Rates are fractions. */
export function splitFee(payer: string, rate = getPlatformFeeRate()) {
  const referrer = readPayTo(payer);
  if (!referrer || rate <= 0) return { fee: rate, referrer: undefined, referrerRate: 0 };
  const referrerRate = Number((rate * REFERRAL_SHARE).toFixed(6));
  return { fee: Number((rate - referrerRate).toFixed(6)), referrer, referrerRate };
}

/** The same split in the form LI.FI's quote expects. */
export function lifiFee(payer: string): Record<string, string | number> {
  const { fee, referrer, referrerRate } = splitFee(payer);
  if (!referrer) return {};
  return { fee, "distributionFees[0][receiver]": referrer.toLowerCase(), "distributionFees[0][percentage]": referrerRate };
}
