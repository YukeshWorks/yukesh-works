import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, FileText, ImageIcon, Loader2, Music, Play, Plus, RefreshCw, Star, StickyNote, Unplug, X } from "lucide-react";
import { MY_GALLERY_APK } from "@/lib/downloads";
import {
  checkToken, cleanToken, clearFiles, fileBlob, fileName, fileUrl, forgetConnection, loadConnection, loadGallery, lookForOwner, saveConnection,
  TelegramError, type Bot, type Connection, type GalleryItem,
} from "@/lib/gallery";

interface Props {
  /** Unlocks the saved Telegram connection. Comes from inside the vault. */
  vaultKey: string;
  onClose: () => void;
  /** Tells the vault someone is still here, so it doesn't lock mid-video. */
  onActive: () => void;
}

const PAGE = 240;
const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400";
const button = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${focus}`;
const primary = `${button} bg-sky-400 text-black hover:bg-sky-300 disabled:opacity-50`;
const quiet = `${button} border border-white/15 text-white hover:bg-white/10`;
const round = `grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white ${focus}`;

const size = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const dayName = (created: number) => {
  const d = new Date(created * 1000), now = new Date();
  const gap = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5);
  if (gap === 0) return "Today";
  if (gap === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? { weekday: "short" } : { year: "numeric" }) });
};
const explain = (e: unknown) =>
  e instanceof TelegramError && (e.code === 401 || e.code === 404) ? "Telegram didn't accept this bot token. Copy it again from BotFather."
    : e instanceof TelegramError ? `Telegram answered: ${e.message}` : "Couldn't reach Telegram. Check your connection and try again.";

/** Makes the phone's Back button close this layer instead of leaving the site. */
const useBack = (level: number, close: () => void) => {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const here = () => (window.history.state?.vault ?? 0) as number;
    window.history.pushState({ ...window.history.state, vault: level }, "");
    const back = () => { if (here() < level) latest.current(); };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if (here() >= level) window.history.back(); };
  }, [level]);
};

// ---------- connecting ----------
const Connect = ({ vaultKey, onDone }: { vaultKey: string; onDone: (c: Connection) => void }) => {
  const [value, setValue] = useState("");
  const [bot, setBot] = useState<Bot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slow, setSlow] = useState(false);
  const code = useMemo(() => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join(""), []);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!bot) return;
    const stop = new AbortController();
    const late = window.setTimeout(() => setSlow(true), 25_000);
    (async () => {
      while (!stop.signal.aborted) {
        try {
          const owner = await lookForOwner(bot.token, code, stop.signal);
          if (stop.signal.aborted) return;
          if (owner) {
            const c = { ...bot, owner };
            await saveConnection(vaultKey, c).catch(() => undefined); // private windows may refuse to store it
            done.current(c);
            return;
          }
          setError("");
        } catch (e) {
          if (!stop.signal.aborted) setError(explain(e));
        }
        await new Promise(r => setTimeout(r, 2500));
      }
    })();
    return () => { stop.abort(); window.clearTimeout(late); };
  }, [bot, code, vaultKey]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = cleanToken(value);
    if (!token) { setError("That isn't a full bot token. It looks like 123456789:AAH…"); return; }
    setBusy(true);
    setError("");
    try { setBot(await checkToken(token)); setValue(""); } catch (err) { setError(explain(err)); }
    setBusy(false);
  };

  return (
    <div className="mx-auto w-full max-w-md px-5 py-8">
      {!bot ? (
        <form onSubmit={submit}>
          <h2 className="mb-3 font-display text-xl font-bold">Connect your gallery</h2>
          <p className="mb-5 text-sm leading-relaxed text-white/70">You do this once on each device. Use the same bot as the My Gallery app.</p>
          <ol className="mb-6 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-white/80">
            <li>Open <a className="text-sky-300 underline" href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">BotFather</a> in Telegram and send <b>/mybots</b>.</li>
            <li>Choose your gallery bot, then <b>API Token</b>, and copy it. Don't tap Revoke: that would disconnect your phone.</li>
            <li>Paste it here.</li>
          </ol>
          <label htmlFor="bot-token" className="mb-2 block text-sm font-semibold">Bot token</label>
          <input id="bot-token" type="password" autoComplete="off" spellCheck={false} value={value} onChange={e => setValue(e.target.value)} aria-describedby="bot-token-help"
            className={`mb-2 h-12 w-full rounded-xl border border-white/20 bg-white/5 px-4 text-base text-white ${focus}`} />
          <p id="bot-token-help" className="mb-5 text-xs leading-relaxed text-white/60">Saved only on this device, encrypted so that it opens only after the vault does.</p>
          <button type="submit" className={`${primary} w-full`} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}Connect</button>
          <p className="mt-6 text-xs text-white/60">Not using the app yet? <a className="text-sky-300 underline" href={MY_GALLERY_APK} download>Get My Gallery for Android</a> first.</p>
        </form>
      ) : (
        <div>
          <h2 className="mb-3 font-display text-xl font-bold">Show that the chat is yours</h2>
          <ol className="mb-6 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-white/80">
            <li>Close the My Gallery app on your phone, so it doesn't take the message first.</li>
            <li>Open your bot below and tap <b>Start</b>.</li>
            <li>Come back to this page.</li>
          </ol>
          <a className={`${primary} w-full`} href={`https://t.me/${bot.bot}?start=${code}`} target="_blank" rel="noopener noreferrer">Open @{bot.bot}</a>
          <p role="status" className="mt-5 flex items-center gap-2 text-sm text-white/70"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Waiting for you to tap Start…</p>
          {slow && <p className="mt-3 text-sm leading-relaxed text-white/70">Already tapped it? The phone app probably took the message. Open the app for a moment, close it fully, then tap the button above and Start again.</p>}
        </div>
      )}
      <p role="alert" className="mt-4 min-h-5 text-sm text-red-300">{error}</p>
    </div>
  );
};

// ---------- grid ----------
const Cell = ({ token, item, onOpen }: { token: string; item: GalleryItem; onOpen: () => void }) => {
  const box = useRef<HTMLButtonElement>(null);
  const [src, setSrc] = useState("");
  const [ready, setReady] = useState(false);
  // Small pictures can stand in for a missing preview.
  const id = item.thumb || (item.type === "photo" && item.size < 3e6 ? item.parts[0] : "");
  useEffect(() => {
    if (!id || !box.current) return;
    let gone = false;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      fileUrl(token, id).then(u => { if (!gone) setSrc(u); }, () => undefined);
    }, { rootMargin: "300px" });
    seen.observe(box.current);
    return () => { gone = true; seen.disconnect(); };
  }, [token, id]);
  const Icon = item.type === "video" ? Play : ImageIcon;
  return (
    <button ref={box} type="button" onClick={onOpen} aria-label={`${item.type === "video" ? "Video" : "Photo"}: ${item.name}`}
      className="relative aspect-square overflow-hidden bg-white/5 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
      {!ready && <Icon className="absolute inset-0 m-auto h-6 w-6 text-white/25" aria-hidden />}
      {src && <img src={src} alt="" decoding="async" referrerPolicy="no-referrer" onLoad={() => setReady(true)} onError={() => setSrc("")}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-0"}`} />}
      {item.type === "video" && <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] text-white">{item.duration ? clock(item.duration) : "Video"}</span>}
      {item.fav && <Star className="absolute left-1.5 top-1.5 h-4 w-4 fill-white text-white drop-shadow" aria-hidden />}
    </button>
  );
};

// ---------- one item ----------
const Viewer = ({ token, items, start, onClose, onActive }: { token: string; items: GalleryItem[]; start: number; onClose: () => void; onActive: () => void }) => {
  const [at, setAt] = useState(start);
  const item = items[at];
  const [src, setSrc] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "ask" | "failed" | "unsupported">("loading");
  const [part, setPart] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const blob = useRef<Blob | null>(null);
  const work = useRef<AbortController>();
  const close = useRef<HTMLButtonElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useBack(2, onClose);

  const go = useCallback((by: number) => setAt(i => Math.min(items.length - 1, Math.max(0, i + by))), [items.length]);

  useEffect(() => { close.current?.focus(); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.target as HTMLElement).matches?.("video, audio")) return; // arrows seek there
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, onClose]);

  /** Fetches the bytes once; both the player and Save use them. */
  const load = useCallback(async () => {
    if (blob.current) return blob.current;
    const signal = work.current?.signal;
    let shown = 0;
    setPart(0);
    try {
      const got = await fileBlob(token, item, p => { if (!signal?.aborted && (p - shown > 0.01 || p === 1)) { shown = p; setPart(p); onActive(); } }, signal);
      if (!signal?.aborted) blob.current = got;
      return got;
    } finally {
      if (!signal?.aborted) setPart(null);
    }
  }, [token, item, onActive]);

  const show = useCallback(async () => {
    const signal = work.current?.signal;
    setState("loading");
    try {
      const got = await load();
      if (signal?.aborted) return;
      setSrc(URL.createObjectURL(got));
      setState("ready");
    } catch { if (!signal?.aborted) setState("failed"); }
  }, [load]);

  useEffect(() => {
    const job = new AbortController();
    work.current = job;
    blob.current = null;
    setSrc(""); setError(""); setSaving(false); setPart(null);
    if (item.tooBig || item.type === "file" || item.type === "note" || !item.parts.length) setState("ready");
    else if (item.parts.length > 1) setState("ask");
    else {
      setState("loading");
      fileUrl(token, item.parts[0]).then(u => { if (!job.signal.aborted) { setSrc(u); setState("ready"); } }, () => { if (!job.signal.aborted) setState("failed"); });
    }
    return () => job.abort();
  }, [token, item]);
  useEffect(() => () => { if (src.startsWith("blob:")) URL.revokeObjectURL(src); }, [src]);

  // Telegram labels some files too vaguely to play, so load them with the right type before giving up.
  const broken = () => { if (src.startsWith("blob:")) setState("unsupported"); else show(); };

  const save = async () => {
    const signal = work.current?.signal;
    setSaving(true);
    setError("");
    try {
      const url = URL.createObjectURL(await load());
      if (!signal?.aborted) Object.assign(document.createElement("a"), { href: url, download: fileName(item) }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { if (!signal?.aborted) setError("It didn't download. Check your connection and try again."); }
    if (!signal?.aborted) setSaving(false);
  };

  const waiting = part !== null ? `Loading ${Math.round(part * 100)}%` : "Loading…";
  const media = "max-h-full max-w-full object-contain";
  const Icon = item.type === "audio" ? Music : item.type === "note" ? StickyNote : FileText;
  let body: ReactNode;
  if (item.type === "note") body = <p className="max-h-full max-w-xl select-text overflow-auto whitespace-pre-wrap p-6 text-base leading-relaxed">{item.caption}</p>;
  else if (item.tooBig) body = <p className="max-w-sm p-6 text-center text-sm leading-relaxed text-white/80">This file is {size(item.size)}. Telegram only gives bots files up to 20 MB, so open it in your bot's chat in Telegram.</p>;
  else if (state === "ask") body = <button type="button" className={primary} onClick={show}>{item.type === "video" ? "Load video" : "Load"} ({size(item.size)})</button>;
  else if (state === "loading") body = <p role="status" className="flex items-center gap-2 text-sm text-white/80"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />{waiting}</p>;
  else if (state === "failed") body = <div className="p-6 text-center"><p className="mb-4 text-sm">It didn't load. Check your connection.</p><button type="button" className={quiet} onClick={show}>Try again</button></div>;
  else if (state === "unsupported") body = <p className="max-w-sm p-6 text-center text-sm text-white/80">This browser can't show this kind of file. Save it to open it in another app.</p>;
  else if (item.type === "photo") body = <img key={src} src={src} alt={item.name} className={media} referrerPolicy="no-referrer" onError={broken} />;
  else if (item.type === "video") body = <video key={src} src={src} controls playsInline autoPlay className={media} onError={broken} onTimeUpdate={onActive} />;
  else body = <div className="flex w-full max-w-md flex-col items-center gap-5 p-6"><Icon className="h-14 w-14 text-white/40" aria-hidden />{item.type === "audio" && src && <audio key={src} src={src} controls className="w-full" onError={broken} onTimeUpdate={onActive} />}</div>;

  return (
    <div role="dialog" aria-modal="true" aria-label={item.name} className="absolute inset-0 z-20 flex flex-col bg-black">
      <div className="flex items-center gap-2 px-2 py-2">
        <button ref={close} type="button" className={round} onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{item.name}</p>
          <p className="truncate text-xs text-white/60">{dayName(item.created)}{item.type !== "note" && `, ${size(item.size)}`}</p>
        </div>
        {item.type !== "note" && !item.tooBig && (
          <button type="button" className={round} onClick={save} disabled={saving} aria-label="Save to this device">
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
          </button>
        )}
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center"
        onTouchStart={e => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
        onTouchEnd={e => {
          const from = touch.current, to = e.changedTouches[0];
          touch.current = null;
          if (from && item.type !== "video" && Math.abs(to.clientX - from.x) > 60 && Math.abs(to.clientY - from.y) < 60) go(to.clientX < from.x ? 1 : -1);
        }}>
        {body}
        {at > 0 && <button type="button" className={`${round} absolute left-1 bg-black/50`} onClick={() => go(-1)} aria-label="Previous"><ChevronLeft className="h-6 w-6" /></button>}
        {at < items.length - 1 && <button type="button" className={`${round} absolute right-1 bg-black/50`} onClick={() => go(1)} aria-label="Next"><ChevronRight className="h-6 w-6" /></button>}
      </div>
      <p role="status" className="min-h-9 px-4 py-2 text-center text-sm text-white/80">{error || (saving ? waiting : "")}</p>
    </div>
  );
};

// ---------- the page ----------
type View = "photos" | "videos" | "fav" | "files" | `#${string}`;

const VaultGallery = ({ vaultKey, onClose, onActive }: Props) => {
  const [conn, setConn] = useState<Connection | null>();
  const [items, setItems] = useState<GalleryItem[]>();
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<View>("photos");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<{ list: GalleryItem[]; at: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useBack(1, onClose);

  useEffect(() => { loadConnection(vaultKey).then(setConn); }, [vaultKey]);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = before; clearFiles(); };
  }, []);

  const refresh = useCallback(async (c: Connection) => {
    setLoading(true);
    setProblem("");
    try {
      const list = await loadGallery(c);
      if (list) setItems(list);
      else setProblem("No gallery in this bot's chat yet. Open the My Gallery app on your phone, connect it to this bot and wait a minute, then refresh. The list must stay the pinned message in the chat.");
    } catch (e) { setProblem(explain(e)); }
    setLoading(false);
  }, []);
  useEffect(() => { if (conn) refresh(conn); }, [conn, refresh]);

  const albums = useMemo(() => {
    const n = new Map<string, number>();
    for (const i of items ?? []) for (const a of i.albums) n.set(a, (n.get(a) ?? 0) + 1);
    return [...n.keys()].sort();
  }, [items]);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const media = (i: GalleryItem) => i.type === "photo" || i.type === "video";
    return (items ?? []).filter(i => (words.length ? words.every(w => i.search.includes(w))
      : view === "photos" ? media(i) : view === "videos" ? i.type === "video" : view === "fav" ? i.fav : view === "files" ? !media(i) : i.albums.includes(view.slice(1))));
  }, [items, view, query]);

  useEffect(() => { setLimit(PAGE); scroller.current?.scrollTo(0, 0); }, [view, query]);
  useEffect(() => {
    if (!end.current || limit >= shown.length) return;
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) setLimit(n => n + PAGE); }, { root: scroller.current, rootMargin: "800px" });
    near.observe(end.current);
    return () => near.disconnect();
  }, [limit, shown.length]);

  const days = useMemo(() => {
    const out: { name: string; cells: { item: GalleryItem; at: number }[] }[] = [];
    shown.slice(0, limit).forEach((item, at) => {
      const name = dayName(item.created);
      if (out[out.length - 1]?.name !== name) out.push({ name, cells: [] });
      out[out.length - 1].cells.push({ item, at });
    });
    return out;
  }, [shown, limit]);

  const disconnect = () => { forgetConnection(); clearFiles(); setItems(undefined); setProblem(""); setLeaving(false); setConn(null); };
  const chips: [View, string][] = [["photos", "Photos"], ["videos", "Videos"], ["fav", "Favourites"], ["files", "Files"], ...albums.map((a): [View, string] => [`#${a}`, a.replace(/_/g, " ")])];

  const behind = open ? { inert: "" } : {}; // nothing under the viewer can be reached
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="My Gallery" className="fixed inset-0 z-[100] flex flex-col bg-[#08090c] text-white">
      <header className="flex items-center gap-1 px-2 py-2" {...behind}>
        <button type="button" className={round} onClick={onClose} aria-label="Back to the vault"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="flex-1 truncate font-display text-lg font-bold">My Gallery</h1>
        {conn && <>
          <button type="button" className={round} onClick={() => refresh(conn)} disabled={loading} aria-label="Refresh"><RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} /></button>
          <button type="button" className={round} onClick={() => setLeaving(v => !v)} aria-expanded={leaving} aria-label="Disconnect this browser"><Unplug className="h-5 w-5" /></button>
          <a className={`${primary} ml-1`} href={`https://t.me/${conn.bot}`} target="_blank" rel="noopener noreferrer"><Plus className="h-4 w-4" aria-hidden />Add</a>
        </>}
      </header>
      {leaving && <div className="flex flex-wrap items-center gap-3 border-y border-white/10 px-4 py-3 text-sm">
        <p className="flex-1 basis-52">Forget the bot token on this device? Your photos stay in Telegram.</p>
        <button type="button" className={quiet} onClick={() => setLeaving(false)}>Keep</button>
        <button type="button" className={`${button} bg-red-400 text-black hover:bg-red-300`} onClick={disconnect}>Disconnect</button>
      </div>}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={onActive} {...behind}>
        {conn === null && <Connect vaultKey={vaultKey} onDone={setConn} />}
        {conn && items && <div className="sticky top-0 z-10 bg-[#08090c] pb-2">
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search your gallery" placeholder="Search names, albums, months or things"
            className={`mx-4 mb-2 h-11 w-[calc(100%-2rem)] rounded-full border border-white/15 bg-white/5 px-4 text-base text-white placeholder:text-white/50 ${focus}`} />
          <div className="flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
            {chips.map(([k, name]) => <button key={k} type="button" aria-pressed={!query && view === k} onClick={() => { setQuery(""); setView(k); }}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${focus} ${!query && view === k ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"}`}>{name}</button>)}
          </div>
        </div>}
        {problem && <div role="alert" className="mx-auto max-w-md p-6 text-center text-sm leading-relaxed text-white/80">
          <p className="mb-4">{problem}</p>
          {conn && <button type="button" className={quiet} onClick={() => refresh(conn)}>Try again</button>}
        </div>}
        {conn !== null && !items && !problem && <p role="status" className="flex items-center justify-center gap-2 p-16 text-sm text-white/70"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />Opening your gallery…</p>}
        {conn && items && !shown.length && <p className="p-16 text-center text-sm text-white/70">{query ? "Nothing found. Try another word, album or month." : view === "photos" ? "No photos yet. Tap Add and send some to your bot." : "Nothing here yet."}</p>}
        {conn && days.map(d => {
          const media = d.cells.filter(c => c.item.type === "photo" || c.item.type === "video"), rest = d.cells.filter(c => !media.includes(c));
          return <section key={d.name} className="pb-4">
            <h2 className="px-4 py-2 text-sm font-semibold text-white/70">{d.name}</h2>
            {media.length > 0 && <div className="grid grid-cols-3 gap-0.5 sm:grid-cols-5 lg:grid-cols-8">
              {media.map(c => <Cell key={c.item.id} token={conn.token} item={c.item} onOpen={() => setOpen({ list: shown, at: c.at })} />)}
            </div>}
            {rest.map(({ item, at }) => {
              const Icon = item.type === "audio" ? Music : item.type === "note" ? StickyNote : FileText;
              return <button key={item.id} type="button" onClick={() => setOpen({ list: shown, at })} className={`flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-white/5 ${focus}`}>
                <Icon className="h-5 w-5 shrink-0 text-sky-300" aria-hidden />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.name}</span><span className="text-xs text-white/60">{item.type === "note" ? "Note" : size(item.size)}</span></span>
              </button>;
            })}
          </section>;
        })}
        <div ref={end} className="h-8" />
      </div>
      {open && conn && <Viewer token={conn.token} items={open.list} start={open.at} onClose={() => setOpen(null)} onActive={onActive} />}
    </div>, document.body);
};

export default VaultGallery;
