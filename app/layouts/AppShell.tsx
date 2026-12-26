import { NavLink, Outlet } from "react-router-dom";
import { ArrowLeftRight, Banknote, Moon, Sun, UserRound, Wallet as WalletIcon } from "lucide-react";
import { Logo } from "../components/Logo";
import { useWallet } from "../wallet/context";

const nav = [
  { to: "/wallet", label: "Wallet", Icon: WalletIcon },
  { to: "/swap", label: "Swap", Icon: ArrowLeftRight },
  { to: "/buy", label: "Buy", Icon: Banknote },
  { to: "/profile", label: "Profile", Icon: UserRound }
];

export function AppShell({ dark, toggleTheme }: { dark: boolean; toggleTheme(): void }) {
  const wallet = useWallet();
  return (
    <div className="app-frame">
      <header className="topbar">
        <Logo />
        <div className="top-actions">
          <button type="button" className="icon-button" onClick={toggleTheme} aria-label={dark ? "Use light theme" : "Use dark theme"}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
          {wallet.authenticated
            ? <button type="button" className="wallet-button" onClick={wallet.logout}>Disconnect</button>
            : <button type="button" className="wallet-button" disabled={!wallet.configured || !wallet.ready} onClick={wallet.login}>{wallet.ready ? "Create wallet" : "Loading…"}</button>}
        </div>
      </header>
      <main className="page-content" key={wallet.address ?? "guest"}><Outlet /></main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {nav.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}><Icon size={18} /><span>{label}</span></NavLink>
        ))}
      </nav>
    </div>
  );
}
