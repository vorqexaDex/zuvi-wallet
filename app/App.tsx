import { Suspense, lazy, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { WalletPage } from "./pages/WalletPage";
const HistoryPage = lazy(() => import("./pages/HistoryPage").then((m) => ({ default: m.HistoryPage })));
import { WalletProvider } from "./wallet/WalletProvider";

const SwapPage = lazy(() => import("./pages/SwapPage").then((m) => ({ default: m.SwapPage })));
const TokensPage = lazy(() => import("./pages/TokensPage").then((m) => ({ default: m.TokensPage })));
const BuyPage = lazy(() => import("./pages/BuyPage").then((m) => ({ default: m.BuyPage })));

function initialDark() {
  try {
    const saved = localStorage.getItem("zuvi-theme");
    if (saved) return saved === "dark";
  } catch { /* storage blocked */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function App() {
  const [dark, setDark] = useState(initialDark);
  useEffect(() => { document.body.classList.toggle("dark", dark); }, [dark]);
  const toggle = () => setDark((d) => {
    try { localStorage.setItem("zuvi-theme", d ? "light" : "dark"); } catch { /* storage blocked */ }
    return !d;
  });

  return (
    <WalletProvider dark={dark}>
      <Routes>
        <Route element={<AppShell dark={dark} toggleTheme={toggle} />}>
          <Route path="/wallet/:asset?" element={<WalletPage />} />
          <Route path="/history" element={<Suspense fallback={null}><HistoryPage /></Suspense>} />
          <Route path="/tokens" element={<Suspense fallback={null}><TokensPage /></Suspense>} />
          <Route path="/swap" element={<Suspense fallback={null}><SwapPage /></Suspense>} />
          <Route path="/buy" element={<Suspense fallback={null}><BuyPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/wallet" replace />} />
        </Route>
      </Routes>
    </WalletProvider>
  );
}
