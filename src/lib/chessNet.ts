/*
 * Online chess transport. Messages travel over a Supabase Realtime broadcast channel
 * (no database tables involved); presence tells who is in the room. If Supabase is not
 * available, a BroadcastChannel fallback lets two tabs of the same browser play, which
 * is also what `?net=local` forces for testing.
 *
 * Every client validates moves with its own rules engine, so a bad message can't
 * produce an illegal position. Anyone who knows a room id can broadcast into it, so every
 * incoming payload is also shape-checked (parseNetMsg) and rate-limited per sender before
 * it reaches the game.
 */

import type { Color } from "./chess";

export type Seats = { w: string | null; b: string | null };
export type NetMsg =
  | { t: "hello"; from: string; ply: number; game: number }
  | { t: "state"; from: string; seats: Seats; host: string; game: number; moves: string[] }
  | { t: "move"; from: string; uci: string; ply: number; game: number }
  | { t: "resign"; from: string; color: Color; game: number }
  | { t: "rematch-offer"; from: string; game: number }
  | { t: "rematch-accept"; from: string; game: number }
  | { t: "emote"; from: string; e: string };

export type NetStatus = "connecting" | "online" | "local" | "error";
export interface NetLink { kind: "supabase" | "local"; send: (m: NetMsg) => void; close: () => void }
interface Handlers { onMessage: (m: NetMsg) => void; onPeers: (ids: string[]) => void; onStatus: (s: NetStatus) => void }

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const randomId = (n = 8) => {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join("");
};
export const isRoomId = (s: string) => /^[a-z0-9]{6,16}$/.test(s);

/* ---------- incoming message validation ---------- */

const MAX_MOVES = 1000; // far above any real game; bounds memory and replay work
export const ALLOWED_EMOTES = ["👍", "😂", "😮", "🔥", "👑", "🤝"] as const;
const isId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{1,32}$/.test(v);
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 100_000;
const isUci = (v: unknown): v is string => typeof v === "string" && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v);
const isColor = (v: unknown): v is Color => v === "w" || v === "b";
const isSeat = (v: unknown) => v === null || isId(v);

/** Returns a well-formed message, or null for anything malformed or unexpected. */
export function parseNetMsg(raw: unknown): NetMsg | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (!isId(m.from)) return null;
  const from = m.from;
  switch (m.t) {
    case "hello":
      return isCount(m.ply) && isCount(m.game) ? { t: "hello", from, ply: m.ply, game: m.game } : null;
    case "state": {
      const seats = m.seats as Record<string, unknown> | null;
      if (!seats || typeof seats !== "object" || !isSeat(seats.w) || !isSeat(seats.b)) return null;
      if (!isId(m.host) || !isCount(m.game)) return null;
      if (!Array.isArray(m.moves) || m.moves.length > MAX_MOVES || !m.moves.every(isUci)) return null;
      return { t: "state", from, seats: { w: seats.w as string | null, b: seats.b as string | null }, host: m.host, game: m.game, moves: [...m.moves] };
    }
    case "move":
      return isUci(m.uci) && isCount(m.ply) && isCount(m.game) ? { t: "move", from, uci: m.uci, ply: m.ply, game: m.game } : null;
    case "resign":
      return isColor(m.color) && isCount(m.game) ? { t: "resign", from, color: m.color, game: m.game } : null;
    case "rematch-offer":
    case "rematch-accept":
      return isCount(m.game) ? { t: m.t, from, game: m.game } : null;
    case "emote":
      return (ALLOWED_EMOTES as readonly unknown[]).includes(m.e) ? { t: "emote", from, e: m.e as string } : null;
    default:
      return null;
  }
}

/** Token bucket per sender: short bursts are fine, floods are dropped. */
export function createRateLimiter(burst = 30, perSecond = 10, now: () => number = Date.now) {
  const buckets = new Map<string, { tokens: number; at: number }>();
  return (sender: string) => {
    const t = now();
    const b = buckets.get(sender) ?? { tokens: burst, at: t };
    b.tokens = Math.min(burst, b.tokens + ((t - b.at) / 1000) * perSecond);
    b.at = t;
    if (buckets.size > 256 && !buckets.has(sender)) buckets.clear(); // bound memory
    buckets.set(sender, b);
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
}

export async function openRoom(room: string, me: string, handlers: Handlers): Promise<NetLink> {
  const allow = createRateLimiter();
  const h: Omit<Handlers, "onMessage"> & { onMessage: (raw: unknown) => void } = {
    ...handlers,
    onMessage: (raw: unknown) => {
      const m = parseNetMsg(raw);
      if (m && allow(m.from)) handlers.onMessage(m);
    },
  };
  const forceLocal = new URLSearchParams(window.location.search).get("net") === "local";
  if (!forceLocal) {
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const ch = supabase.channel(`yw-chess-${room}`, { config: { broadcast: { self: false, ack: false }, presence: { key: me } } });
      ch.on("broadcast", { event: "m" }, ({ payload }) => h.onMessage(payload));
      ch.on("presence", { event: "sync" }, () => h.onPeers(Object.keys(ch.presenceState())));
      h.onStatus("connecting");
      ch.subscribe(async status => {
        if (status === "SUBSCRIBED") {
          await ch.track({ at: Date.now() });
          h.onStatus("online");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          h.onStatus("error");
        }
      });
      return {
        kind: "supabase",
        send: m => { void ch.send({ type: "broadcast", event: "m", payload: m }); },
        close: () => { void supabase.removeChannel(ch); },
      };
    } catch {
      /* fall back to same-device play below */
    }
  }

  const bc = new BroadcastChannel(`yw-chess-${room}`);
  const seen = new Map<string, number>();
  const report = () => {
    const now = Date.now();
    seen.forEach((t, id) => { if (now - t > 6000) seen.delete(id); });
    h.onPeers([me, ...seen.keys()]);
  };
  bc.onmessage = (e: MessageEvent<unknown>) => {
    const m = e.data as { t?: unknown; from?: unknown } | null;
    if (!m || typeof m.from !== "string" || !isId(m.from)) return;
    const fresh = !seen.has(m.from);
    seen.set(m.from, Date.now());
    if (fresh) report();
    if (m.t !== "__hb") h.onMessage(m);
  };
  const beat = () => bc.postMessage({ t: "__hb", from: me });
  beat();
  const hb = window.setInterval(() => { beat(); report(); }, 2000);
  window.setTimeout(() => h.onStatus("local"), 0);
  return {
    kind: "local",
    send: m => bc.postMessage(m),
    close: () => { window.clearInterval(hb); bc.close(); },
  };
}
