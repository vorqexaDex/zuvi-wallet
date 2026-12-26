# Zuvi Wallet

Read this whole file before changing anything. It assumes you know nothing about the project.

## 1. What this is
A mobile-first, responsive non-custodial crypto **wallet** web app for users worldwide.
It also has a Trade page (`app/trade/`): Orderly perpetual futures with trading, portfolio and markets,
using the same Privy wallet (broker ID `vorqexa`, chains Base, Arbitrum, Optimism, Ethereum).

Users can:
- Create a wallet with a social login (Google, X, email)
- Send and receive
- Swap and bridge
- Buy crypto by card (Privy onramp, not yet tested with a real purchase). Selling is not available

It used to be a spot trading app called "Vorqexa Dex". Do not bring back that name.
Keep trading screens inside `app/trade/`.

## 2. Status (22 December 2026)
- Type-check and production build passed.
- Layout checked from 320px to 1440px wide.
- **Not yet tested with real accounts:** login, send, swap, buy and sell. Do not claim they work.
- There are no automated tests.

## 3. Rules that must not be broken
1. Never put a secret in `app/`, `public/`, or any `VITE_` variable. The browser can read all of these.
2. Never commit `.env` or `.env.local`.
3. Never log, store, or transmit private keys or seed phrases. Key export happens only inside Privy's window. The one exception is Import wallet, which passes the key straight to Privy's `importWallet`.
4. Do not hide or skip Privy's transaction confirmation window.
5. Money amounts are `bigint` base units. Parse with `toUnits`, show with `pretty` (it rounds down).
   Never do transaction maths with JavaScript floats. Floats are only for the USD display.
6. Once a transaction has a hash, never suggest a blind retry. The money may already have moved.
7. Never add or change a token address from memory. Verify it on the chain's block explorer,
   including decimals (BNB Chain USDT and USDC use 18, the others here use 6).
8. Ask the owner before changing the fee, supported chains, countries, providers, or brand.
9. Ask before adding a dependency.
10. Zuvi is a global product. Do not describe or design it as built for one country or region.

## 4. Tech stack
- React 18, TypeScript (strict), Vite 6, React Router
- Plain CSS. No Tailwind, no UI library.
- Privy (`@privy-io/react-auth`): login, embedded EVM wallet, signing
- LI.FI (`@lifi/sdk` v4, `@lifi/sdk-provider-ethereum`): swaps, bridges, token prices
- Buy: Privy `useFiatOnramp` (providers set in the Privy dashboard). Sell: not decided. `server/fonbnk.ts` is an early trial that the app no longer calls
- `viem`: chain reads and encoding. `jose`: server JWTs. `qrcode.react`, `lucide-react`. `jsqr`: QR scanning where the browser has no detector (iPhone).
- There is no wagmi and no database. Do not add them without a reason the owner accepts.

## 5. Run it
Needs Node.js 20 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm run build        # type-check and production build
npm run preview
```

Without a Privy app ID the app still loads and shows a disabled "Create wallet" button. This is expected.

## 6. Configuration
### Public: `public/config.js` (visible to everyone)
| Key | Meaning |
| --- | --- |
| `VITE_PRIVY_APP_ID` | Privy app ID. Turns on login. |
| `VITE_PRIVY_LOGIN_METHODS` | Comma list. Each must also be enabled in the Privy dashboard. |
| `VITE_RPC_<NETWORK>` | Optional RPC URL per network (`BASE`, `CELO`, `POLYGON`, `BNB`, `ARBITRUM`, `OPTIMISM`, `ETHEREUM`). Public RPC is the backup. Keys must be domain-restricted. |
| `VITE_LIFI_INTEGRATOR` | Name registered at portal.li.fi (`zuvi`) |
| `VITE_LIFI_FEE_RATE` | `0.01` is 1%. Values outside 0 to 0.05 fall back to 0.01. `0` disables the fee. |

Defaults are in `app/utils/runtime-config.ts`. A new key must be added there too.

### Secret: `.env.local`, or the host's settings (server only)
| Key | Meaning |
| --- | --- |
| `FONBNK_ENV` | `sandbox` (default) or `production` |
| `FONBNK_SOURCE` | From the Fonbnk dashboard |
| `FONBNK_URL_SECRET` | Fonbnk URL signing secret |
| `PRIVY_APP_ID` | Same app ID as above |
| `PRIVY_VERIFICATION_KEY` | Privy public key, on one line with `\n` for line breaks |
| `ETHERSCAN_API_KEY` | Server-only Etherscan API V2 key for EVM transaction history |
| `TATUM_API_KEY` | Optional server-only Tatum key, used for a network when Etherscan fails |

Copy `.env.example` to start. History needs `ETHERSCAN_API_KEY` and `PRIVY_APP_ID`. Never put `ETHERSCAN_API_KEY` or `TATUM_API_KEY` in `public/config.js` or a `VITE_` variable.

**Sync.** Wallet names, pictures, removed wallets, asset choices, theme and hide balance sync (`app/utils/sync.ts`). `server/profile.ts` (`POST /api/profile`) keeps each signed-in user's
settings and pictures in Supabase. It needs `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `PRIVY_APP_ID`;
run `supabase/setup.sql` once, then `supabase/referrals.sql` and `supabase/referral-wallet.sql` once each. The secret key gives full database access: server only, never `VITE_`.

## 7. File map
```
index.html                  Page shell; loads config.js before the app
public/config.js            Public settings
public/brand/               Logo, wordmark, favicon (owner's files, do not redraw)
public/icons/               Built-in coin and network icons (from @web3icons/core, MIT)
app/main.tsx                Entry; imports index.css then responsive.css
app/App.tsx                 Theme state and routes
app/layouts/AppShell.tsx    Header and navigation
app/pages/WalletPage.tsx    Balances, send, receive, export key, sign out
app/pages/TokensPage.tsx    Manage tokens: search and switch assets on or off
app/utils/token-prefs.ts    Saved token switches (this device only)
app/pages/SwapPage.tsx      LI.FI quote and swap
app/pages/BuyPage.tsx       Card purchase of USDC on Base; selling is a placeholder
app/components/             Logo, Sheet (pop-up), SendSheet, ReceiveSheet, TokenSelect, ConnectPrompt
app/components/AddressChip.tsx  Wallet address with tap to copy
app/components/ProfileDrawer.tsx    Side panel: header picture or swipe right from the left side
app/utils/profile-menu.ts           Menu shared by the panel and the Profile page
app/components/SecurityPrivacy.tsx  Security and privacy text
app/components/TermsOfUse.tsx   Terms of Use text
app/components/Referral.tsx     Invite link and friend count
app/utils/fees.ts               Fee split with the referrer
app/components/ReferralEarnings.tsx  Earnings balance and Claim
app/utils/referral.ts           Saves where the referrer is paid
server/referral.ts              SERVER ONLY: invite codes and counts
app/components/RemoveSheet.tsx  Warning and confirmation before removing a wallet
app/components/AssetCard.tsx  Draggable card that shows AssetDetails over the wallet
app/wallet/context.ts       Wallet interface used by all screens, plus the "not configured" stand-in
app/wallet/WalletProvider.tsx  Holds wallet state; loads Privy after the first paint
app/wallet/PrivyHost.tsx       Connects Privy to that interface
app/wallet/useBalances.ts   Reads balances on every chain
app/utils/chains.ts         Chains, tokens, RPC clients, explorer links
app/utils/amount.ts         Amount parsing, formatting, error text
app/utils/lifi.ts           LI.FI client and prices
app/utils/runtime-config.ts Reads public settings
app/utils/cache.ts          Saved public data (address, balances, prices, logos) for instant loading
app/styles/index.css        Phone layout, colours, themes
app/styles/responsive.css   Tablet, desktop, small and sideways phones
app/styles/polish.css       Shared design tokens: type, shape, spacing, motion (loaded last)
server/fonbnk.ts            SERVER ONLY: verifies the user and signs the Fonbnk link
api/fonbnk-url.ts           Vercel function wrapping server/fonbnk.ts
vite.config.ts              Also serves /api/fonbnk-url during development
vercel.json                 Sends page routes to index.html
```

## 8. How it works
Routes: `/wallet`, `/tokens`, `/swap`, `/buy`, `/history`, `/profile`. Anything else redirects to `/wallet`.

**Wallet.** Screens use `useWallet()` only. Do not call Privy hooks in pages or components:
they crash when Privy is not configured. Add new wallet actions to `context.ts` (both the
interface and `unconfiguredWallet`) and implement them in `WalletProvider.tsx`.

**Asset details.** `/wallet/:asset` shows the wallet with a draggable card on top. Drag its top up to
expand, down to close. It is non-modal for the same reason as `Sheet`.

**Manage tokens.** `/tokens` (the + on Assets) lists the built-in tokens and LI.FI verified tokens.
Both this list and Assets put the biggest USD holding first.
A switch only changes what Assets lists. The total balance and Send still include everything held.

**Profile.** `/profile` holds Manage account (picture, wallet name, import, export, remove, restore)
(synced between devices), the Terms of Use (`components/TermsOfUse.tsx`, a draft not reviewed by a lawyer), Security and privacy (`components/SecurityPrivacy.tsx`), and a placeholder page for support. Update the terms when data handling, fees or providers change.

**Invite friends.** `/profile/referral` shows the user's code, a box for a friend's code, earnings and Claim.
`server/referral.ts` handles it through `/api/profile`. A friend counts only if they have no saved data
when they first sign in, and can enter a code for 7 days.

The referrer gets 50% of Zuvi's swap fee, paid on chain by LI.FI (`distributionFees`) into a second Privy
wallet (index 1), and claims it to the main wallet, paying gas (minimum $1 per network). Any new paid
feature must use `splitFee` in `app/utils/fees.ts`.

**Remove wallet.** Hides a wallet on all of the user's devices (Privy cannot delete it). There is no
restore button: importing its private key brings it back. Never word this as permanent deletion.

**Export.** Only the private key is offered (`seedPhraseDisplayMode: "hidden"`). Do not turn the seed
phrase back on: other wallets can open a different address from it.

**Send.** `SendSheet` checks the address, amount, balance and gas, calls `wallet.sendTransaction`,
then waits for the receipt.
If the user has no fee coin, `GasHelp` offers to copy the address so they can receive some.

**Swap.** A quote is requested 600ms after input stops and refreshed every 60s. It is tied to a
`key` of address, tokens and amount, so an old quote cannot be executed for new input. Keep this.
`executeRoute` runs it, and the user is asked again if the rate changes.
The row under the button opens Settings: slippage (Smart or custom up to 5%) and receiving address.
A custom receiving address is shown on the Swap screen and applies to the current wallet only.

**Buy/Sell.** `/buy` opens Privy's card onramp for USDC on Base (`buyCrypto` in the wallet context). The dev server uses the provider sandbox; the built app uses real money. Selling is a "Coming soon" note.

**Transaction history (in progress).** The wallet will show EVM activity for the connected
address across the supported networks. The server-side history endpoint will verify the
Privy access token and use Etherscan API V2 to retrieve native transactions and ERC-20
transfers. The API key must remain server-side. Chain availability and request limits depend
on the Etherscan plan. Until in-app history is implemented, users can view activity through
the relevant block explorer.

Networks: Base (default), Celo, Polygon, BNB Chain, Arbitrum, Optimism, Ethereum.
EVM only. No Tron, Solana or Bitcoin.

## 9. Common changes
**Add a token:** add it to `TOKENS` in `chains.ts`. Do not reorder the first two entries:
`TOKENS[0]` and `TOKENS[1]` are screen defaults.

**Add a chain:** add it to `CHAINS` and add its tokens to `TOKENS`. Confirm Privy and LI.FI support it.

**Add a page:** create it in `app/pages/`, add the route in `App.tsx` and the menu item in `AppShell.tsx`.

## 10. Design
- Maroon `#800000` (primary), green `#0B3D2E` (buy), black `#000000` (dark background).
- Use the CSS variables, not hard-coded colours. Check both light and dark (`body.dark`).
- Mobile first: phone styles go in `index.css`, larger screens in `responsive.css` with `min-width`.
- Breakpoints: 700px tablet, 1024px desktop (side menu, two-column wallet).
- The pop-up `Sheet` is deliberately non-modal so Privy's window can appear above it.

## 11. Deploy
Vercel works as is: set the server variables in project settings.
On another host, route
`POST /api/history` to `handleHistory` in `server/history.ts`.
Static-only hosting runs everything except history and sync.

## 12. Open items
- [ ] Privy app ID, login methods and allowed origins
- [ ] Decide how buy and sell will work and which provider to use
- [ ] Register the LI.FI integrator and fee wallet
- [ ] Private RPC endpoints (public ones are rate limited)
- [ ] Gas help: users need each chain's native coin (consider Privy gas sponsorship)
- [ ] Rate limiting on the server endpoint
- [ ] In-app EVM transaction history using Etherscan API V2 (today it links to the block explorer)
- [ ] Verify Etherscan API plan access and rate limits for all seven supported networks
- [ ] Values in the user's local currency (today USD)
- [ ] Smaller JavaScript bundle (build warns about large chunks)
- [ ] Automated tests

## 13. Before you say a change is done
1. `npm run build` passes.
2. Check `/wallet`, `/swap`, `/buy` at 320px, 390px, 768px and 1440px, light and dark.
3. No sideways scrolling and no console errors caused by your change.
4. If money flows changed, ask the owner to test with a small amount. Say what you did not test.
5. Update this README if behaviour, files or settings changed.
