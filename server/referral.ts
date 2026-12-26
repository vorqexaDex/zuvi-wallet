// Invite codes, who invited whom, and where each user's earnings are paid.
// The user ID always comes from the verified Privy token.

type Db = (path: string, init?: RequestInit) => Promise<Response>;
interface Row { code: string; referred_by: string | null; wallet: string | null; can_enter: boolean; created_at: string }

export const CODE = /^[0-9a-f]{8}$/;
const ADDRESS = /^0x[0-9a-f]{40}$/;
const NEW_FOR = 7 * 24 * 60 * 60_000; // how long a new user can still enter a code

export async function referral(db: Db, user: string, isNewUser: boolean, ref: unknown, wallet: unknown) {
  const id = encodeURIComponent(user);
  const read = async <T>(query: string) => {
    const response = await db(`/rest/v1/referrals?${query}`);
    if (!response.ok) throw new Error(`Referral read failed: ${response.status}`);
    return (await response.json()) as T[];
  };
  const write = async (method: string, query: string, body: object) => {
    const response = await db(`/rest/v1/referrals${query}`, {
      method, headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(body)
    });
    if (!response.ok && response.status !== 409) throw new Error(`Referral save failed: ${response.status}`);
  };
  const mine = async () => (await read<Row>(`user_id=eq.${id}&select=code,referred_by,wallet,can_enter,created_at`))[0];

  let row = await mine();
  // Retries cover the rare case of two users getting the same code.
  for (let attempt = 0; !row && attempt < 3; attempt++) {
    await write("POST", "", { user_id: user, code: crypto.randomUUID().slice(0, 8), can_enter: isNewUser });
    row = await mine();
  }
  if (!row) throw new Error("Referral code not created");

  const open = () => row.can_enter && !row.referred_by && Date.now() - Date.parse(row.created_at) < NEW_FOR;
  if (open() && typeof ref === "string" && CODE.test(ref)) {
    const found = (await read<{ user_id: string; referred_by: string | null }>(`code=eq.${ref}&select=user_id,referred_by`))[0];
    // Never yourself, and never two people inviting each other.
    if (found && found.user_id !== user && found.referred_by !== user) {
      await write("PATCH", `?user_id=eq.${id}&referred_by=is.null`, { referred_by: found.user_id });
      row = await mine();
    }
  }

  const address = typeof wallet === "string" ? wallet.toLowerCase() : "";
  if (ADDRESS.test(address) && address !== row.wallet) await write("PATCH", `?user_id=eq.${id}`, { wallet: address });

  const payTo = row.referred_by
    ? (await read<{ wallet: string | null }>(`user_id=eq.${encodeURIComponent(row.referred_by)}&select=wallet`))[0]?.wallet ?? null
    : null;

  const counted = await db(`/rest/v1/referrals?referred_by=eq.${id}&select=user_id`, {
    method: "HEAD",
    headers: { Prefer: "count=exact" }
  });
  if (!counted.ok) throw new Error(`Referral count failed: ${counted.status}`);
  const invited = Number(counted.headers.get("content-range")?.split("/")[1]) || 0;
  return { code: row.code, invited, canEnter: open(), referred: Boolean(row.referred_by), payTo };
}
