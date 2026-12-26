import { useState, type ChangeEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download, Headphones, Info, KeyRound, Settings2, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { useWallet } from "../wallet/context";
import { usePortfolio } from "../wallet/usePortfolio";
import { Avatar } from "../components/Avatar";
import { AddressChip } from "../components/AddressChip";
import { ConnectButton } from "../components/ConnectPrompt";
import { ImportSheet } from "../components/ImportSheet";
import { RemoveSheet } from "../components/RemoveSheet";
import { readProfile, saveProfile, shrinkPhoto, type Profile } from "../utils/profile";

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

  if (!section) {
    const profile = readProfile(address);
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
  const { address } = useWallet();
  const [profile, setProfile] = useState<Profile>(() => readProfile(address));
  const [message, setMessage] = useState("");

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
      <button type="button" className="primary-button" onClick={() =>
        setMessage(saveProfile(address, { ...profile, name: profile.name?.trim() }) ? "Saved." : "Could not save. Browser storage is full or blocked.")}>Save</button>
      {message && <p className="note" role="status">{message}</p>}
      <p className="note">Your name and picture stay on this device only.</p>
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
