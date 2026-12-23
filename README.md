# Zuvi Wallet

Read this whole file before changing anything. It assumes you know nothing about the project.

## 1. What this is
A mobile-first, responsive crypto **wallet** web app for West Africa, Nigeria first.
It is **not** a DEX or trading app.

Users can:
- Create a wallet with a social login (Google, X, email)
- Send and receive
- Swap and bridge
- Buy and sell crypto with local money

It used to be a spot trading app called "Vorqexa Dex". Do not bring back that name,
price charts, or trading screens.

## 2. Status (22 December 2026)
- Type-check and production build passed.
- Layout checked from 320px to 1440px wide.
- **Not yet tested with real accounts:** login, send, swap, buy and sell. Do not claim they work.
- There are no automated tests.

## 3. Rules that must not be broken
1. Never put a secret in `app/`, `public/`, or any `VITE_` variable. The browser can read all of these.
2. Never commit `.env` or `.env.local`.
3. Never log, store, or transmit private keys or seed phrases. Key export happens only inside Privy's window. The one exception is Import wallet, which passes the key (EVM or Solana) straight to Privy's `importWallet`.
4. Do not hide or skip Privy's transaction confirmation window.
5. Money amounts are `bigint` base units. Parse with `toUnits`, show with `pretty` (it rounds down).
   Never do transaction maths with JavaScript floats. Floats are only for the USD display.
6. Once a transaction has a hash, never suggest a blind retry. The money may already have moved.
7. Never add or change a token address from memory. Verify it on the chain's block explorer,
   including decimals (BNB Chain USDT and USDC use 18, the others here use 6).
8. Ask the owner before changing the fee, supported chains, countries, providers, or brand.
9. Ask before adding a dependency.

## 4. Tech stack
- React 18, TypeScript (strict), Vite 6, React Router
- Plain CSS. No Tailwind, no UI library.
- Privy (`@privy-io/react-auth`): login, embedded EVM wallet, signing
- LI.FI (`@lifi/sdk` v4, `@lifi/sdk-provider-ethereum`): swaps, bridges, token prices
- Fonbnk hosted widget: buy and sell
- `viem`: chain reads and encoding. `jose`: server JWTs. `qrcode.react`, `lucide-react`.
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
| `VITE_SOLANA_RPC` | Where the browser sends Solana calls: our `/api/solana-rpc` route. Never put a key here. |
| `VITE_LIFI_INTEGRATOR` | Name registered at portal.li.fi (`zuvi-wallet`) |
| `VITE_LIFI_FEE_RATE` | `0.005` is 0.5%. Values outside 0 to 0.05 fall back to 0.005. `0` disables the fee. |

Defaults are in `app/utils/runtime-config.ts`. A new key must be added there too.

### Secret: `.env.local`, or the host's settings (server only)
| Key | Meaning |
| --- | --- |
| `SOLANA_RPC_URL` | Full Solana RPC address with the provider key |
| `FONBNK_ENV` | `sandbox` (default) or `production` |
| `FONBNK_SOURCE` | From the Fonbnk dashboard |
| `FONBNK_URL_SECRET` | Fonbnk URL signing secret |
| `PRIVY_APP_ID` | Same app ID as above |
| `PRIVY_VERIFICATION_KEY` | Privy public key, on one line with `\n` for line breaks |

Copy `.env.example` to start.

## 7. File map
```
index.html                  Page shell and loading spinner; loads config.js before the app
public/config.js            Public settings
public/brand/               Logo, wordmark, favicon (owner's files, do not redraw)
app/main.tsx                Entry; imports index.css then responsive.css
app/App.tsx                 Theme state and routes
app/layouts/AppShell.tsx    Header and navigation
app/pages/WalletPage.tsx    Balances, send, receive, export key, sign out
app/pages/SwapPage.tsx      LI.FI quote and swap
app/pages/BuyPage.tsx       Buy and sell form
app/components/             Logo, Sheet (pop-up), SendSheet, ReceiveSheet, TokenSelect, ConnectPrompt, StuckNotice (Retry if sign-in never loads)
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
server/fonbnk.ts            SERVER ONLY: verifies the user and signs the Fonbnk link
api/fonbnk-url.ts           Vercel function wrapping server/fonbnk.ts
server/solana-rpc.ts        SERVER ONLY: forwards Solana calls so the key stays private
api/solana-rpc.ts           Vercel function wrapping server/solana-rpc.ts
vite.config.ts              Also serves both /api routes locally
vercel.json                 Sends page routes to index.html
```

## 8. How it works
Routes: `/wallet`, `/swap`, `/buy`. Anything else redirects to `/wallet`.

**Wallet.** Screens use `useWallet()` only. Do not call Privy hooks in pages or components:
they crash when Privy is not configured. Add new wallet actions to `context.ts` (both the
interface and `unconfiguredWallet`) and implement them in `WalletProvider.tsx`.

**Send.** `SendSheet` checks the address, amount, balance and gas, calls `wallet.sendTransaction`,
then waits for the receipt.
If the user has no fee coin, `GasHelp` links to buying CELO, or offers to copy the address on other networks.

**Swap.** A quote is requested 600ms after input stops and refreshed every 60s. It is tied to a
`key` of address, tokens and amount, so an old quote cannot be executed for new input. Keep this.
`executeRoute` runs it, and the user is asked again if the rate changes.

**Buy/Sell.** `BuyPage` posts to `/api/fonbnk-url` with the Privy access token. The server verifies
it, checks the input against its allow-lists, and returns a signed Fonbnk link. The wallet address
is locked into buy links. For sells, the user copies Fonbnk's deposit address and uses Send.
The blank tab is opened before the request on purpose, or mobile browsers block it.

| Country | Method |
| --- | --- |
| Nigeria (NG) | Bank transfer (buying needs BVN) |
| Ghana, Senegal, Côte d'Ivoire, Benin | Mobile money |

Assets offered: USDT on Celo, USDC on Base, CELO (for fees), USDC and USDT on Solana.

Networks: Base (default), Celo, Polygon, BNB Chain, Arbitrum, Optimism, Ethereum.
Solana: each account gets a Solana wallet automatically (`PrivyHost`); import and export ask EVM or Solana; receive, see SOL, USDC and USDT, and export the key (`wallet/useSolana.ts`,
`utils/solana.ts`). It is in the network switcher; its tokens list under Assets only when held. Send SOL, USDC and USDT (`SolanaSendForm` inside `SendSheet`, `utils/solana-send.ts`): the transfer is rehearsed,
Privy signs it, then Zuvi submits it. Swap and bridge use LI.FI (`utils/solana-wallet.ts` routes signing through Privy). Buy/sell offers USDC and USDT on Solana. Neither is tested with real funds yet. Other EVM tokens follow the same rule (`utils/evm-discover.ts`). Other Solana tokens are listed and can be sent only when LI.FI marks them verified and priced (`utils/solana-discover.ts`). No Tron or Bitcoin.

## 9. Common changes
**Add a token:** add it to `TOKENS` in `chains.ts`. Do not reorder the first two entries:
`TOKENS[0]` and `TOKENS[1]` are screen defaults.

**Add a chain:** add it to `CHAINS` and add its tokens to `TOKENS`. Confirm Privy and LI.FI support it.

**Add a buy/sell country or asset:** change BOTH `app/pages/BuyPage.tsx` and `server/fonbnk.ts`.
IDs must match. Confirm support in Fonbnk's docs first.

**Add a page:** create it in `app/pages/`, add the route in `App.tsx` and the menu item in `AppShell.tsx`.

## 10. Design
- Maroon `#800000` (primary), green `#0B3D2E` (buy), black `#000000` (dark background).
- Use the CSS variables, not hard-coded colours. Check both light and dark (`body.dark`).
- Mobile first: phone styles go in `index.css`, larger screens in `responsive.css` with `min-width`.
- Breakpoints: 700px tablet, 1024px desktop (side menu, two-column wallet).
- The pop-up `Sheet` is deliberately non-modal so Privy's window can appear above it.

## 11. Deploy
Vercel works as is: set the server variables in project settings.
On another host, route `POST /api/fonbnk-url` to `handleFonbnk` in `server/fonbnk.ts`.
Static-only hosting runs everything except buy/sell.

## 12. Open items
- [ ] Privy app ID, login methods and allowed origins
- [ ] Verified Fonbnk merchant account, sandbox test, then production
- [ ] Confirm each country and asset pair is available on Fonbnk
- [ ] Register the LI.FI integrator and fee wallet
- [ ] Private RPC endpoints (public ones are rate limited)
- [ ] Gas help: users need each chain's native coin (consider Privy gas sponsorship)
- [ ] Rate limiting on the server endpoint
- [ ] In-app history (today it links to the block explorer)
- [ ] Naira values in the wallet (today USD)
- [ ] Smaller JavaScript bundle (build warns about large chunks)
- [ ] Automated tests

## 13. Before you say a change is done
1. `npm run build` passes.
2. Check `/wallet`, `/swap`, `/buy` at 320px, 390px, 768px and 1440px, light and dark.
3. No sideways scrolling and no console errors caused by your change.
4. If money flows changed, ask the owner to test with a small amount. Say what you did not test.
5. Update this README if behaviour, files or settings changed.
