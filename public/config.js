// Public runtime configuration. Never place private keys or secrets here.
window.__RUNTIME_CONFIG__ = {
  VITE_PRIVY_APP_ID: "cmxzam0i801bp0gjmhljq7zjn",
  // Every method listed here must also be enabled in the Privy dashboard.
  VITE_PRIVY_LOGIN_METHODS: "google,twitter,email",
  // Register this integrator name at portal.li.fi before charging a fee.
  VITE_LIFI_INTEGRATOR: "zuvi-wallet",
  VITE_LIFI_FEE_RATE: "0.005",
  // The public endpoint is heavily limited. Use a private one before launch (no secret keys here).
  VITE_SOLANA_RPC: "https://mainnet.helius-rpc.com/?api-key=5f6d003b-89f1-4913-b86e-e38bb5206048"
};
