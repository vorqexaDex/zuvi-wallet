import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ArrowLeftRight, Banknote, Download, Upload, Moon, Sun, Wallet as WalletIcon } from "lucide-react";
import { Logo } from "../components/Logo";
import { ImportSheet } from "../components/ImportSheet";
import { ExportSheet } from "../components/ExportSheet";
import { StuckNotice } from "../components/StuckNotice";
import { useWallet } from "../wallet/context";

const nav = [
  { to: "/wallet", label: "Wallet", Icon: WalletIcon },
  { to: "/swap", label: "Swap", Icon: ArrowLeftRight },
  { to: "/buy", label: "Buy", Icon: Banknote }
];

export function AppShell({ dark, toggleTheme }: { dark: boolean; toggleTheme(): void }) {
  const wallet = useWallet();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  return (
    <div className="app-frame">
      <header className="topbar">
        <Logo />
        <div className="top-actions">
          <button type="button" className="icon-button" onClick={toggleTheme} aria-label={dark ? "Use light theme" : "Use dark theme"}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
          {wallet.address && <>
            <button type="button" className="icon-button" onClick={() => setImporting(true)} aria-label="Import wallet" title="Import wallet"><Download size={17} /></button>
            <button type="button" className="icon-button" onClick={() => setExporting(true)} aria-label="Export private key" title="Export private key"><Upload size={17} /></button>
          </>}
          {wallet.authenticated
            ? <button type="button" className="wallet-button" onClick={wallet.logout}>Disconnect</button>
            : <button type="button" className="wallet-button" disabled={!wallet.configured || !wallet.ready} onClick={wallet.login}>{wallet.ready ? "Create wallet" : "Loading…"}</button>}
        </div>
      </header>
      <main className="page-content" key={wallet.address ?? "guest"}><StuckNotice /><Outlet />{importing && <ImportSheet onClose={() => setImporting(false)} />}{exporting && <ExportSheet onClose={() => setExporting(false)} />}</main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {nav.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}><Icon size={18} /><span>{label}</span></NavLink>
        ))}
      </nav>
    </div>
  );
}
