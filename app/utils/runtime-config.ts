export interface RuntimeConfig {
  VITE_PRIVY_APP_ID: string;
  VITE_PRIVY_LOGIN_METHODS: string;
  VITE_LIFI_INTEGRATOR: string;
  VITE_LIFI_FEE_RATE: string;
  VITE_SOLANA_RPC: string;
}

declare global {
  interface Window {
    __RUNTIME_CONFIG__?: Partial<RuntimeConfig>;
  }
}

const defaults: RuntimeConfig = {
  VITE_PRIVY_APP_ID: "",
  VITE_PRIVY_LOGIN_METHODS: "google,twitter,email",
  VITE_LIFI_INTEGRATOR: "zuvi-wallet",
  VITE_LIFI_FEE_RATE: "0.005",
  VITE_SOLANA_RPC: "https://api.mainnet-beta.solana.com"
};

export function getRuntimeConfig(): RuntimeConfig {
  return { ...defaults, ...window.__RUNTIME_CONFIG__ };
}

export function getPlatformFeeRate(): number {
  const parsed = Number(getRuntimeConfig().VITE_LIFI_FEE_RATE);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 0.05) return 0.005;
  return parsed;
}
