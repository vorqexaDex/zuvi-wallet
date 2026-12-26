/** The referrer's earnings wallet, saved per payer so quotes can use it straight away. */
export function readPayTo(payer: string): string | undefined {
  try { return localStorage.getItem(`zuvi-payto:${payer.toLowerCase()}`) ?? undefined; } catch { return undefined; }
}

export function writePayTo(payer: string, payTo: string | null) {
  const key = `zuvi-payto:${payer.toLowerCase()}`;
  try { if (payTo) localStorage.setItem(key, payTo); else localStorage.removeItem(key); }
  catch { /* storage blocked */ }
}
