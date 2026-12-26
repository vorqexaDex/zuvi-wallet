import { useEffect, useState, type ChangeEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download, Headphones, Info, KeyRound, Settings2, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useWallet } from "../wallet/context";
import { usePortfolio } from "../wallet/usePortfolio";
import { Avatar } from "../components/Avatar";
import { AddressChip } from "../components/AddressChip";
import { ConnectButton } from "../components/ConnectPrompt";
import { ImportSheet } from "../components/ImportSheet";
import { RemoveSheet } from "../components/RemoveSheet";
import { saveProfile, shrinkPhoto, type Profile } from "../utils/profile";
import { useProfile } from "../wallet/useProfile";
import { pushProfile } from "../utils/sync";

const menu = [
  { to: "manage", label: "Manage app", Icon: Settings2 },
  { to: "edit", label: "Profile", Icon: UserRound },
  { to: "security", label: "Security and privacy", Icon: ShieldCheck },
  { to: "support", label: "Support", Icon: Headphones },
  { to: "about", label: "About Zuvi", Icon: Info }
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

  const title = menu.find((item) => item.to === section)?.label ?? "Profile";
  return (
    <section className="screen">
      <Link to="/profile" className="history-back"><ChevronLeft size={15} />Profile</Link>
      <h1>{title}</h1>
      {section === "manage" ? <ManageApp /> :
        section === "edit" ? <EditProfile /> :
        <div className="empty-state">Coming soon.</div>}
    </section>
  );
}

function EditProfile() {
  const { address, authenticated, getAccessToken } = useWallet();
  const saved = useProfile(address);
  const [draft, setDraft] = useState<Profile>(); // unsaved edits
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const profile = draft ?? saved;
  const setProfile = (change: (p: Profile) => Profile) => setDraft((d) => change(d ?? saved));
  useEffect(() => { setDraft(undefined); setMessage(""); }, [address]);

  if (!address) return <ConnectButton />;

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const photo = await shrinkPhoto(file);
      setProfile((p) => ({ ...p, photo }));
      setMessage("");
    } catch { setMessage("Could not read that picture. Try another one."); }
  }

  async function save() {
    if (!address) return;
    const next = { name: profile.name?.trim(), photo: profile.photo, unsynced: true };
    if (!saveProfile(address, next)) { setMessage("Could not save. Browser storage is full or blocked."); return; }
    setDraft(undefined);
    if (!authenticated) { setMessage("Saved on this device."); return; }
    setBusy(true);
    try { await pushProfile(getAccessToken, address); setMessage("Saved and synced."); }
    catch { setMessage("Saved on this device. It will sync the next time you open the app."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="profile-head">
        <Avatar photo={profile.photo} />
        <label className="link">Choose picture<input type="file" accept="image/*" className="visually-hidden" onChange={pick} /></label>
        {profile.photo && <button type="button" className="link" onClick={() => setProfile((p) => ({ ...p, photo: undefined }))}>Remove picture</button>}
      </div>
      <label className="field" htmlFor="wallet-name">Wallet name</label>
      <input id="wallet-name" className="text-input" maxLength={24} placeholder="My wallet" value={profile.name ?? ""}
        onChange={(e) => { setProfile((p) => ({ ...p, name: e.target.value })); setMessage(""); }} />
      <button type="button" className="primary-button" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      {message && <p className="note" role="status">{message}</p>}
      <p className="note">Your name and picture sync to every device where you sign in.</p>
    </>
  );
}

function ManageApp() {
  const wallet = useWallet();
  const { address } = wallet;
  const { total, known, loading, evmFailed } = usePortfolio(address);
  const [sheet, setSheet] = useState<"import" | "remove">();

  if (!address) return <ConnectButton />;
  const only = wallet.addresses.length < 2;

  return (
    <>
      <div className="menu">
        <button type="button" className="menu-row" onClick={() => setSheet("import")}><Download size={20} /><span>Import wallet</span><ChevronRight size={17} /></button>
        <button type="button" className="menu-row" onClick={wallet.exportKey}><KeyRound size={20} /><span>Export private key</span><ChevronRight size={17} /></button>
      </div>
      <button type="button" className="secondary-button danger-outline" disabled={only} onClick={() => setSheet("remove")}><Trash2 size={15} /> Remove wallet</button>
      {only && <p className="note">You cannot remove your only wallet.</p>}
      {wallet.removed.length > 0 && <p className="note"><button type="button" className="link" onClick={wallet.restoreWallets}>Restore removed ({wallet.removed.length})</button></p>}
      {sheet === "import" && <ImportSheet onClose={() => setSheet(undefined)} />}
      {sheet === "remove" && <RemoveSheet address={address} balance={known && !loading && evmFailed.length === 0 ? total : undefined} onClose={() => setSheet(undefined)} />}
    </>
  );
}
