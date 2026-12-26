// Wallet name and picture. This is the browser's copy; sync.ts shares it between devices.
export interface Profile { name?: string; photo?: string; unsynced?: boolean }
export const PROFILE_CHANGED = "zuvi-profile";

const storageKey = (address: string) => `zuvi-profile:${address.toLowerCase()}`;

export function readProfile(address?: string): Profile {
  if (!address) return {};
  try { return JSON.parse(localStorage.getItem(storageKey(address)) ?? "{}") as Profile; }
  catch { return {}; }
}

/** Returns false when the browser would not save it. */
export function saveProfile(address: string, profile: Profile) {
  try {
    localStorage.setItem(storageKey(address), JSON.stringify(profile));
    window.dispatchEvent(new Event(PROFILE_CHANGED));
    return true;
  }
  catch { return false; }
}

/** Crops to a small square, so a large photo does not fill up storage. */
export async function shrinkPhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}
