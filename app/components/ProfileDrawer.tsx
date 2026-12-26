import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Copy } from "lucide-react";
import { Avatar } from "./Avatar";
import { ConnectButton } from "./ConnectPrompt";
import { ImportSheet } from "./ImportSheet";
import { PROFILE_MENU } from "../utils/profile-menu";
import { useWallet } from "../wallet/context";
import { useProfile } from "../wallet/useProfile";

/** Side panel opened from the header picture or by swiping right from the left side. */
export function ProfileDrawer({ open, onOpen, onClose }: { open: boolean; onOpen(): void; onClose(): void }) {
  const { address } = useWallet();
  const profile = useProfile(address);
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) setCopied(false);
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  useEffect(() => {
    let start: { x: number; y: number } | undefined;
    const down = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      const busy = (e.target as Element).closest("input, textarea, select, .sheet, .card-layer");
      // Closing works from anywhere; opening only from the left side of the screen.
      start = e.touches.length === 1 && !busy && (open || x < window.innerWidth * 0.35) ? { x, y } : undefined;
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      start = undefined;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx > 0 && !open) onOpen();
      if (dx < 0 && open) onClose();
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
    };
  }, [open, onOpen, onClose]);

  const copy = () => {
    if (address) navigator.clipboard.writeText(address).then(() => setCopied(true)).catch(() => setCopied(false));
  };
  const row = ({ to, label, Icon }: (typeof PROFILE_MENU)[number]) => (
    <Link key={to} to={`/profile/${to}`} className="menu-row" onClick={onClose}><Icon size={22} /><span>{label}</span><ChevronRight size={17} /></Link>
  );

  return (
    <>
      <dialog ref={ref} className="drawer" aria-label="Profile" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="drawer-body">
          <div className="drawer-top">
            <Avatar photo={profile.photo} />
            {address && <button type="button" className="drawer-add" onClick={() => { onClose(); setAdding(true); }}>Add</button>}
          </div>
          {address ? (
            <div className="drawer-user">
              <div>
                <strong>{profile.name || "My wallet"}</strong>
                <small>EVM: {address.slice(0, 6)}…{address.slice(-4)}</small>
              </div>
              <button type="button" className="icon-button" onClick={copy} aria-label="Copy wallet address">{copied ? <Check size={17} /> : <Copy size={17} />}</button>
            </div>
          ) : <div onClick={onClose}><ConnectButton /></div>}
          <nav className="menu" aria-label="Profile menu">
            {PROFILE_MENU.slice(0, -1).map(row)}
            <hr />
            {row(PROFILE_MENU[PROFILE_MENU.length - 1])}
          </nav>
        </div>
      </dialog>
      {adding && <ImportSheet onClose={() => setAdding(false)} />}
    </>
  );
}
