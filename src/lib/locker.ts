/*
 * The locker behind the vault door. Its contents are committed only in encrypted form
 * (src/assets/locker.json, written by scripts/lock.mjs), so reading this code or the
 * built site gives nothing away. The passcode is the key: it is never stored or sent.
 */
export type LockerItem = {
  title: string;
  note: string;
  /** Icon in src/assets/apps/icons. */
  icon?: string;
  /** A page to open. */
  href?: string;
  /** Opens the web gallery (VaultGallery.tsx). */
  app?: "gallery";
  /** For the gallery: 32 random bytes, base64, that encrypt the saved Telegram connection on each device. */
  key?: string;
  /** An encrypted file: where it is, its own key, and the name to save it under. */
  file?: { url: string; key: string; iv: string; name: string; type: string };
};
export type SealedLocker = { v: number; iterations: number; salt: string; iv: string; data: string };

const bytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

/** Only letters and digits count: capitals, spaces, dots and dashes don't matter, so the code is easy to type on a phone. Keep in step with scripts/lock.mjs. */
export const cleanCode = (code: string) => code.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Returns the contents, or null when the code is wrong. */
export const openLocker = async (code: string, sealed: SealedLocker): Promise<LockerItem[] | null> => {
  const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(cleanCode(code)), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(sealed.salt), iterations: sealed.iterations },
    raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"],
  );
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(sealed.iv) }, key, bytes(sealed.data));
    return JSON.parse(new TextDecoder().decode(plain)) as LockerItem[];
  } catch {
    return null; // AES-GCM refuses both a wrong key and altered data.
  }
};

/** Downloads an encrypted file, unlocks it on this device and saves it. */
export const saveLockedFile = async (file: NonNullable<LockerItem["file"]>) => {
  const res = await fetch(file.url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const key = await crypto.subtle.importKey("raw", bytes(file.key), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(file.iv) }, key, await res.arrayBuffer());
  const url = URL.createObjectURL(new Blob([plain], { type: file.type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
