// Public runtime configuration. Never place private keys or secrets here.
window.__RUNTIME_CONFIG__ = {
  VITE_PRIVY_APP_ID: "cmxzam0i801bp0gjmhljq7zjn",
  // Every method listed here must also be enabled in the Privy dashboard.
  VITE_PRIVY_LOGIN_METHODS: "google,twitter,email",
  // Register this integrator name at portal.li.fi before charging a fee.
  VITE_LIFI_INTEGRATOR: "zuvi-wallet",
  VITE_LIFI_FEE_RATE: "0.005",
  // Goes through our server, which holds the provider key (SOLANA_RPC_URL). Never put a key here.
  VITE_SOLANA_RPC: window.location.origin + "/api/solana-rpc"
};
