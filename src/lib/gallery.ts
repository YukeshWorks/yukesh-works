/*
 * Reads My Gallery (the phone app) straight from Telegram, for the page behind the vault door.
 * The app keeps every photo in the private chat with the owner's bot, plus a pinned
 * storage-index.json that lists them. This side only reads: the app rewrites that list
 * from its own copy, so a change made here would be lost.
 */
const API = "https://api.telegram.org";
const SITE = "https://your-profile-showcase.vercel.app";
export const RELAY = `${import.meta.env.BASE_URL === "/" ? "" : SITE}/api/telegram-file`;
/** Telegram won't hand a bot anything larger in one piece. */
export const MAX_PIECE = 20 * 1024 * 1024;
const STORE = "vault-gallery";

export type Connection = { token: string; owner: number; bot: string };
export type Bot = { token: string; bot: string };
export type GalleryItem = {
  id: string;
  type: "photo" | "video" | "audio" | "note" | "file";
  name: string;
  caption: string;
  mime: string;
  size: number;
  created: number;
  duration: number;
  fav: boolean;
  thumb: string;
  /** Pieces in order. Most files have one. */
  parts: string[];
  /** Over Telegram's limit and never split, so only Telegram itself can open it. */
  tooBig: boolean;
  albums: string[];
  search: string;
};

export class TelegramError extends Error {
  constructor(public code: number, message: string) { super(message); }
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const call = async <T,>(token: string, method: string, params: Record<string, string | number> = {}, signal?: AbortSignal): Promise<T> => {
  for (let tries = 0; ; tries++) {
    // A form body keeps this a "simple" request, so the browser needs no extra permission check.
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST", body: new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])),
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal,
    });
    const reply = await res.json().catch(() => ({}));
    if (reply.ok) return reply.result as T;
    if (reply.error_code !== 429 || tries === 4) throw new TelegramError(reply.error_code ?? res.status, reply.description ?? "Unexpected reply");
    await sleep(Math.min(reply.parameters?.retry_after ?? 1, 60) * 1000);
  }
};

// ---------- connecting ----------
export const cleanToken = (text: string) => text.match(/\d+:[\w-]{30,}/)?.[0] ?? null;

export const checkToken = async (token: string): Promise<Bot> => ({ token, bot: (await call<{ username: string }>(token, "getMe")).username });

type Update = { message?: { text?: string; chat: { type: string }; from?: { id: number } } };
/** The private chat that sent our one-time code. */
export const findOwner = (updates: Update[], code: string) =>
  updates.find(u => u.message?.chat.type === "private" && u.message.text === `/start ${code}`)?.message?.from?.id ?? null;

/**
 * Looks for the code without an offset, which leaves the messages in place for the phone app.
 * Telegram answers 409 while the app is listening; the caller just asks again.
 */
export const lookForOwner = async (token: string, code: string, signal?: AbortSignal) => {
  try {
    return findOwner(await call<Update[]>(token, "getUpdates", { limit: 100, timeout: 0 }, signal), code);
  } catch (e) {
    if (e instanceof TelegramError && e.code === 409) return null;
    throw e;
  }
};

// The token is kept on this device, encrypted with a key that only the opened vault holds.
const b64 = (a: Uint8Array) => btoa(String.fromCharCode(...a));
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const importKey = (key: string) => crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, ["encrypt", "decrypt"]);

export const saveConnection = async (key: string, c: Connection) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(key), new TextEncoder().encode(JSON.stringify(c)));
  localStorage.setItem(STORE, JSON.stringify({ iv: b64(iv), data: b64(new Uint8Array(data)) }));
};
export const loadConnection = async (key: string): Promise<Connection | null> => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "");
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(saved.iv) }, await importKey(key), bytes(saved.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
};
export const forgetConnection = () => { try { localStorage.removeItem(STORE); } catch { /* storage is blocked */ } };

// ---------- files ----------
const paths = new Map<string, { url: Promise<string>; until: number }>();
let running = 0;
const waiting: (() => void)[] = [];

/** A direct address for a file. Telegram keeps it valid for an hour. It contains the token, so never show or share it. */
export const fileUrl = (token: string, id: string) => {
  const known = paths.get(id);
  if (known && known.until > Date.now()) return known.url;
  const url = (async () => {
    if (running >= 6) await new Promise<void>(go => waiting.push(go));
    running++;
    try {
      const f = await call<{ file_path: string }>(token, "getFile", { file_id: id });
      return `${API}/file/bot${token}/${f.file_path}`;
    } finally {
      running--;
      waiting.shift()?.();
    }
  })();
  paths.set(id, { url, until: Date.now() + 50 * 60_000 });
  url.catch(() => paths.delete(id));
  return url;
};
export const clearFiles = () => paths.clear();

let direct = true;
const open = async (token: string, id: string, signal?: AbortSignal) => {
  const url = await fileUrl(token, id);
  if (direct) {
    try {
      const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal });
      if (res.ok) return res;
      throw new TelegramError(res.status, "Download failed");
    } catch (e) {
      // A TypeError is the browser refusing to share the reply with a page: use the relay from now on.
      if (!(e instanceof TypeError)) throw e;
    }
  }
  const res = await fetch(RELAY, {
    method: "POST", body: JSON.stringify({ token, path: url.slice(`${API}/file/bot${token}/`.length) }),
    credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal,
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("application/octet-stream")) throw new TelegramError(res.status, "Download failed");
  direct = false;
  return res;
};

/** The whole file, joined from its pieces when the app had to split it. */
export const fileBlob = async (token: string, item: Pick<GalleryItem, "parts" | "mime" | "size">, onProgress?: (part: number) => void, signal?: AbortSignal) => {
  const chunks: BlobPart[] = [];
  let got = 0;
  for (const id of item.parts) {
    const reader = (await open(token, id, signal)).body!.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      if (item.size) onProgress?.(Math.min(got / item.size, 1));
    }
  }
  if (item.parts.length > 1 && got !== item.size) throw new Error("A piece is missing");
  return new Blob(chunks, { type: item.mime });
};

// ---------- the list ----------
type Raw = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** The same rules as the phone app, so both put an item in the same place. */
const typeOf = (kind: string, mime: string, names: string): GalleryItem["type"] => {
  if (kind === "note") return "note";
  if (kind === "photo") return "photo";
  if (kind === "video" || kind === "animation" || kind === "video_note") return "video";
  if (kind === "audio" || kind === "voice" || mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("image/") || (!mime && /\.(jpe?g|png|webp|gif|heic)(\s|$)/i.test(names))) return "photo";
  if (mime.startsWith("video/") || (!mime && /\.(mp4|mov|mkv|webm|3gp)(\s|$)/i.test(names))) return "video";
  return "file";
};
const MIME = { photo: "image/jpeg", video: "video/mp4", audio: "audio/mpeg", note: "text/plain", file: "application/octet-stream" };

export const readIndex = (json: string): GalleryItem[] => {
  const index = JSON.parse(json);
  if (index?.storage_bot !== 1 || !Array.isArray(index.items)) throw new Error("Not a gallery list");
  const items = (index.items as Raw[]).filter(o => o && text(o.unique_id) && text(o.kind) && !o.bin).map((o): GalleryItem => {
    const name = text(o.name), caption = text(o.caption), size = num(o.size);
    const type = typeOf(text(o.kind), text(o.mime), `${name}\n${caption}`);
    const parts = Array.isArray(o.parts) ? o.parts.map(text) : [text(o.file_id)].filter(Boolean);
    const albums = [...new Set((`${name} ${caption}`.match(/#[\p{L}\p{M}\p{N}_]+/gu) ?? []).map(t => t.slice(1).toLowerCase()))];
    const month = new Date(num(o.created) * 1000).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
    return {
      id: text(o.unique_id), type, name, caption, size, parts, albums,
      mime: text(o.mime) || (o.kind === "voice" ? "audio/ogg" : MIME[type]),
      created: num(o.created), duration: num(o.dur), fav: o.fav === true, thumb: text(o.thumb),
      tooBig: size > MAX_PIECE && !Array.isArray(o.parts),
      search: `${name} ${caption} ${caption.replace(/_/g, " ")} ${text(o.ai)} ${month} ${type}`.toLowerCase(),
    };
  });
  return items.sort((a, b) => b.created - a.created);
};

/** Null when the bot's chat has no list yet. */
export const loadGallery = async (c: Connection): Promise<GalleryItem[] | null> => {
  const chat = await call<{ pinned_message?: { document?: { file_id: string; file_name?: string } } }>(c.token, "getChat", { chat_id: c.owner });
  const doc = chat.pinned_message?.document;
  if (!doc?.file_name?.startsWith("storage-index")) return null;
  return readIndex(await (await open(c.token, doc.file_id)).text());
};

export const fileName = (item: GalleryItem) => {
  const clean = (s: string) => s.replace(/[\\/:*?"<>|#\p{Cc}]+/gu, "_").trim().slice(-100) || "file";
  const named = [item.name, item.caption.split("\n").pop() ?? ""].find(n => /\.[a-z0-9]{2,5}$/i.test(n));
  if (named) return clean(named);
  const ext = item.mime.split("/")[1]?.replace("jpeg", "jpg").replace("quicktime", "mov").replace("mpeg", item.type === "audio" ? "mp3" : "mpg").replace(/^x-/, "") ?? "bin";
  return `${clean(item.name)}.${/^[a-z0-9]{2,5}$/.test(ext) ? ext : "bin"}`;
};
