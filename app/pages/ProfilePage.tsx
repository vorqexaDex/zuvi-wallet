import { Toast, type ToastState } from "../components/Toast";
import { useState, type ChangeEvent } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download, FileText, Headphones, KeyRound, Pencil, Settings2, ShieldCheck, Tag, Trash2 } from "lucide-react";
import { useWallet } from "../wallet/context";
import { usePortfolio } from "../wallet/usePortfolio";
import { Avatar } from "../components/Avatar";
import { AddressChip } from "../components/AddressChip";
import { ConnectButton } from "../components/ConnectPrompt";
import { Sheet } from "../components/Sheet";
import { SecurityPrivacy } from "../components/SecurityPrivacy";
import { TermsOfUse } from "../components/TermsOfUse";
import { ImportSheet } from "../components/ImportSheet";
import { RemoveSheet } from "../components/RemoveSheet";
import { saveProfile, shrinkPhoto, type Profile } from "../utils/profile";
import { useProfile } from "../wallet/useProfile";
import { pushProfile } from "../utils/sync";

const menu = [
  { to: "manage", label: "Manage account", Icon: Settings2 },
  { to: "security", label: "Security and privacy", Icon: ShieldCheck },
  { to: "support", label: "Support", Icon: Headphones },
  { to: "terms", label: "Terms of Use", Icon: FileText }
];

export function ProfilePage() {
  const { section } = useParams();
  const { address } = useWallet();
  const profile = useProfile(address);

  if (!section) {
    return (
      <section className="screen">
        <div className="profile-head">
          <Avatar photo={profile.photo} />
          <strong>{profile.name || "My wallet"}</strong>
          {address ? <AddressChip address={address} /> : <ConnectButton />}
        </div>
        <nav className="menu" aria-label="Profile">
          {menu.map(({ to, label, Icon }) => (
            <Link key={to} to={to} className="menu-row"><Icon size={20} /><span>{label}</span><ChevronRight size={17} /></Link>
          ))}
        </nav>
      </section>
    );
  }

  if (section === "edit") return <Navigate to="/profile/manage" replace />;

  const title = menu.find((item) => item.to === section)?.label ?? "Profile";
  return (
    <section className="screen">
      <Link to="/profile" className="history-back"><ChevronLeft size={15} />Profile</Link>
      <h1>{title}</h1>
      {section === "manage" ? <ManageAccount /> : section === "terms" ? <TermsOfUse /> : section === "security" ? <SecurityPrivacy /> : <div className="empty-state">Coming soon.</div>}
    </section>
  );
}

function ManageAccount() {
  const wallet = useWallet();
  const { address, authenticated, getAccessToken } = wallet;
  const { total, known, loading, evmFailed } = usePortfolio(address);
  const profile = useProfile(address);
  const [sheet, setSheet] = useState<"name" | "import" | "remove">();
  const [name, setName] = useState("");
  const [toast, setToast] = useState<ToastState>();

  if (!address) return <ConnectButton />;

  // Saved in the browser first, then sent to the server.
  async function save(change: Profile) {
    if (!address) return;
    if (!saveProfile(address, { ...profile, ...change, unsynced: true })) {
      setToast({ kind: "error", text: "Couldn't save" });
      return;
    }
    if (!authenticated) { setToast({ kind: "done", text: "Saved" }); return; }
    setToast({ kind: "busy", text: "Saving" });
    try { await pushProfile(getAccessToken, address); setToast({ kind: "done", text: "Saved" }); }
    catch { setToast({ kind: "done", text: "Saved on this device" }); }
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { await save({ photo: await shrinkPhoto(file) }); }
    catch { setToast({ kind: "error", text: "Couldn't use that picture" }); }
  }

  return (
    <>
      <div className="profile-head">
        <span className="avatar-edit">
          <Avatar photo={profile.photo} />
          <label className="avatar-pen">
            <Pencil size={14} />
            <input type="file" accept="image/*" className="visually-hidden" aria-label="Change profile picture" onChange={pick} />
          </label>
        </span>
        <strong>{profile.name || "My wallet"}</strong>
        <AddressChip address={address} />
        {profile.photo && <button type="button" className="link" onClick={() => void save({ photo: undefined })}>Remove picture</button>}
      </div>
      <div className="menu">
        <button type="button" className="menu-row" onClick={() => { setName(profile.name ?? ""); setSheet("name"); }}>
          <Tag size={20} /><span>Wallet name</span><small>{profile.name || "My wallet"}</small><ChevronRight size={17} />
        </button>
        <button type="button" className="menu-row" onClick={() => setSheet("import")}><Download size={20} /><span>Import wallet</span><ChevronRight size={17} /></button>
        <button type="button" className="menu-row" onClick={wallet.exportKey}><KeyRound size={20} /><span>Export private key</span><ChevronRight size={17} /></button>
      </div>
      {wallet.addresses.length > 1 && <button type="button" className="secondary-button danger-outline" onClick={() => setSheet("remove")}><Trash2 size={15} /> Remove wallet</button>}
      {toast && <Toast toast={toast} onClose={() => setToast(undefined)} />}
      {sheet === "name" && (
        <Sheet title="Wallet name" onClose={() => setSheet(undefined)}>
          <input className="text-input" aria-label="Wallet name" maxLength={24} placeholder="My wallet" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="primary-button" onClick={() => { setSheet(undefined); void save({ name: name.trim() }); }}>Save</button>
        </Sheet>
      )}
      {sheet === "import" && <ImportSheet onClose={() => setSheet(undefined)} />}
      {sheet === "remove" && <RemoveSheet address={address} balance={known && !loading && evmFailed.length === 0 ? total : undefined} onClose={() => setSheet(undefined)} />}
    </>
  );
}
