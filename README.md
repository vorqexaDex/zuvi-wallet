# Zuvi Wallet

Mobile-first wallet for West Africa (Nigeria first): social sign-in, send, receive, swap, and buy/sell.

| Feature | Provider |
| --- | --- |
| Wallet creation, send, receive, key export | Privy embedded wallet |
| Swap and bridge | LI.FI |
| Buy/sell (Nigeria: bank transfer; GH, SN, CI, BJ: mobile money) | Fonbnk hosted widget |

Networks: Base, Celo, Polygon, BNB Chain, Arbitrum, Optimism, Ethereum.

## Run
1. Node.js 20+, then `npm install`.
2. Put your Privy app ID in `public/config.js`. Enable the same login methods in the Privy dashboard.
3. Copy `.env.example` to `.env.local` and fill in the server secrets (needed for buy/sell).
4. `npm run dev`

## Deploy
`api/fonbnk-url.ts` is a Vercel function; set the `.env.example` variables in the host settings.
On another host, route `POST /api/fonbnk-url` to `handleFonbnk` in `server/fonbnk.ts`.
A static-only host will run everything except buy/sell.

## Before going live
- Fonbnk: get a verified merchant account, test on sandbox, then set `FONBNK_ENV=production`.
  Confirm each country/asset pair against Fonbnk's "available currencies" endpoint.
- LI.FI: register the `zuvi` integrator and fee wallet at portal.li.fi, or set `VITE_LIFI_FEE_RATE` to `0`.
- Privy: add your domain to allowed origins.
- Replace the public RPC endpoints (in `app/utils/chains.ts`) with your own provider.
- Network fees: users need the chain's native coin. Consider Privy gas sponsorship.
- Run a small real-money test of send, swap, buy and sell.
