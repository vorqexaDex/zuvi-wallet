import { Spinner } from "./components/Spinner";
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { markChanged } from "./utils/pending";
import { useSynced } from "./wallet/useSynced";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { WalletPage } from "./pages/WalletPage";
const HistoryPage = lazy(() => import("./pages/HistoryPage").then((m) => ({ default: m.HistoryPage })));
import { WalletProvider } from "./wallet/WalletProvider";

const TradePage = lazy(() => import("./trade/TradePage"));
const SwapPage = lazy(() => import("./pages/SwapPage").then((m) => ({ default: m.SwapPage })));
const TokensPage = lazy(() => import("./pages/TokensPage").then((m) => ({ default: m.TokensPage })));
const BuyPage = lazy(() => import("./pages/BuyPage").then((m) => ({ default: m.BuyPage })));

const ProfilePage = lazy(() => import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));

function initialDark() {
  try {
    const saved = localStorage.getItem("zuvi-theme");
    if (saved) return saved === "dark";
  } catch { /* storage blocked */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

// The key gives each page its own boundary, so leaving a failed page clears the error.
const page = (name: string, element: ReactNode) => (
  <ErrorBoundary key={name}><Suspense fallback={<Spinner />}>{element}</Suspense></ErrorBoundary>
);

export default function App() {
  const [dark, setDark] = useState(initialDark);
  useEffect(() => { document.body.classList.toggle("dark", dark); }, [dark]);
  useSynced(() => setDark(initialDark()));
  const toggle = () => {
    try { localStorage.setItem("zuvi-theme", dark ? "light" : "dark"); } catch { /* storage blocked */ }
    markChanged("settings", "theme");
    setDark(!dark);
  };

  return (
    <WalletProvider dark={dark}>
      <Routes>
        <Route element={<AppShell dark={dark} toggleTheme={toggle} />}>
          <Route path="/wallet/:asset?" element={page("wallet", <WalletPage />)} />
          <Route path="/history" element={page("history", <HistoryPage />)} />
          <Route path="/tokens" element={page("tokens", <TokensPage />)} />
          <Route path="/swap" element={page("swap", <SwapPage />)} />
          <Route path="/trade/:tab?/:symbol?" element={page("trade", <TradePage />)} />
          <Route path="/buy" element={page("buy", <BuyPage />)} />
          <Route path="/profile/:section?" element={page("profile", <ProfilePage />)} />
          <Route path="*" element={<Navigate to="/wallet" replace />} />
        </Route>
      </Routes>
    </WalletProvider>
  );
}
