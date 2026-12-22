import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./layouts/AppShell";
import { WalletPage } from "./pages/WalletPage";
import { SwapPage } from "./pages/SwapPage";
import { BuyPage } from "./pages/BuyPage";
import { WalletProvider } from "./wallet/WalletProvider";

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
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/swap" element={<SwapPage />} />
          <Route path="/buy" element={<BuyPage />} />
          <Route path="*" element={<Navigate to="/wallet" replace />} />
        </Route>
      </Routes>
    </WalletProvider>
  );
}
