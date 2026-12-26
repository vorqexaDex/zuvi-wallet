// Public runtime configuration. Never place private keys or secrets here.
window.__RUNTIME_CONFIG__ = {
  VITE_PRIVY_APP_ID: "cmxzam0i801bp0gjmhljq7zjn",
  // Every method listed here must also be enabled in the Privy dashboard.
  VITE_PRIVY_LOGIN_METHODS: "google,twitter,email",
  // Register this integrator name at portal.li.fi before charging a fee.
  VITE_LIFI_INTEGRATOR: "zuvi-wallet",
  VITE_LIFI_FEE_RATE: "0.005",
  // Optional network server (RPC) addresses, starting with https://. Visible to everyone,
  // so restrict each key to your website in the provider's dashboard.
  VITE_RPC_BASE: "https://base-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_CELO: "https://celo-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_POLYGON: "https://polygon-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_BNB: "https://bnb-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_ARBITRUM: "https://arb-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_OPTIMISM: "https://opt-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A",
  VITE_RPC_ETHEREUM: "https://eth-mainnet.g.alchemy.com/v2/alch_bv09O2pXV_Ahv6NrDFs3A"
};
