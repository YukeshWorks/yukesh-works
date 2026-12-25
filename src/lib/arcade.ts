import { useEffect, useState } from "react";

/* Shared by the small arcade games: the drawn creatures, a tiny synth, and saved values. */

const files = import.meta.glob<string>("../assets/art/live/*.webp", { eager: true, query: "?url", import: "default" });
export const sheetUrl = (id: string) => files[`../assets/art/live/${id}.webp`];

export type Rarity = "common" | "rare" | "epic" | "legendary";
export interface Creature { id: string; name: string; rarity: Rarity; line: string; /** width / height of one frame */ ratio: number }

export const CREATURES: Creature[] = [
  { id: "coin", name: "Lucky Coin", rarity: "common", line: "Always lands on your side.", ratio: 320 / 315 },
  { id: "key", name: "Vault Key", rarity: "common", line: "Opens a door nobody has found.", ratio: 300 / 437 },
  { id: "moth", name: "Lamp Moth", rarity: "common", line: "Lives under the street lamp.", ratio: 300 / 208 },
  { id: "butterfly", name: "Neon Butterfly", rarity: "common", line: "Leaves colour where it lands.", ratio: 360 / 349 },
  { id: "crane", name: "Paper Crane", rarity: "common", line: "Folded from an old invoice.", ratio: 400 / 364 },
  { id: "lantern", name: "Soul Lantern", rarity: "rare", line: "The flame knows your name.", ratio: 275 / 430 },
  { id: "jelly", name: "Sky Jelly", rarity: "rare", line: "Drifts over the night market.", ratio: 480 / 374 },
  { id: "bat", name: "Dusk Bat", rarity: "rare", line: "Awake when you are.", ratio: 420 / 367 },
  { id: "raven", name: "Moon Raven", rarity: "epic", line: "Flies across the broken moon.", ratio: 315 / 351 },
  { id: "koi", name: "Air Koi", rarity: "epic", line: "Forgot that it needs water.", ratio: 328 / 241 },
  { id: "orb", name: "Void Orb", rarity: "legendary", line: "A small galaxy, handle with care.", ratio: 520 / 459 },
  { id: "fox", name: "Spirit Fox", rarity: "legendary", line: "Its tail never burns out.", ratio: 328 / 225 },
];
export const creature = (id: string) => CREATURES.find(c => c.id === id)!;
export const RARITY: Record<Rarity, { label: string; color: string; weight: number }> = {
  common: { label: "Common", color: "#7dd3fc", weight: 56 },
  rare: { label: "Rare", color: "#c084fc", weight: 27 },
  epic: { label: "Epic", color: "#ff5fb0", weight: 12 },
  legendary: { label: "Legendary", color: "#ffd166", weight: 5 },
};

export const loadSheet = (id: string) => new Promise<HTMLImageElement>((ok, no) => {
  const im = new Image();
  im.onload = () => ok(im);
  im.onerror = no;
  im.src = sheetUrl(id);
});

/** Draws one of the 12 frames centred on x, y. */
export const drawFrame = (ctx: CanvasRenderingContext2D, im: HTMLImageElement | HTMLCanvasElement, f: number, x: number, y: number, w: number, flip = false, rot = 0) => {
  const cw = ("naturalWidth" in im ? im.naturalWidth : im.width) / 4, ch = ("naturalHeight" in im ? im.naturalHeight : im.height) / 3, h = (w * ch) / cw, n = ((Math.floor(f) % 12) + 12) % 12;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, (n % 4) * cw, Math.floor(n / 4) * ch, cw, ch, -w / 2, -h / 2, w, h);
  ctx.restore();
};

/* ---------- saved values ---------- */
export const readSaved = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v === null ? fallback : (JSON.parse(v) as T); } catch { return fallback; }
};
export const save = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } };

/* ---------- sound ---------- */
const MUTE = "yw-arcade-mute", MUTE_EVENT = "yw:arcade-mute";
let muted = readSaved(MUTE, false);
let audio: AudioContext | null = null;

const ctx = () => {
  if (muted) return null;
  try {
    const AC = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    audio ??= AC ? new AC() : null;
    if (audio?.state === "suspended") void audio.resume();
  } catch { audio = null; }
  return audio;
};
const tone = (from: number, to: number, dur: number, type: OscillatorType, vol: number, at = 0) => {
  const a = ctx();
  if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
};
let hiss: AudioBuffer | null = null;
const noise = (dur: number, freq: number, vol: number) => {
  const a = ctx();
  if (!a) return;
  if (!hiss) {
    hiss = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  s.buffer = hiss; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t, Math.random() * 0.5, dur + 0.02);
};
export const sfx = {
  jump: () => tone(300, 620, 0.16, "triangle", 0.12),
  jump2: () => { tone(480, 980, 0.18, "triangle", 0.12); noise(0.12, 2400, 0.05); },
  /** n raises the pitch, so a chain climbs a scale. */
  pick: (n = 0) => { const f = 620 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)] / 12); tone(f, f, 0.09, "square", 0.035); tone(f * 1.5, f * 1.5, 0.12, "square", 0.03, 0.05); },
  dash: () => { noise(0.3, 1500, 0.2); tone(180, 760, 0.2, "sawtooth", 0.05); },
  smash: () => { noise(0.22, 420, 0.4); tone(170, 45, 0.22, "square", 0.12); },
  hit: () => { noise(0.4, 260, 0.45); tone(320, 40, 0.55, "sawtooth", 0.13); },
  power: () => [0, 4, 7, 12].forEach((s, i) => tone(440 * 2 ** (s / 12), 440 * 2 ** (s / 12), 0.14, "triangle", 0.09, i * 0.06)),
  flip: () => tone(520, 700, 0.06, "triangle", 0.07),
  wrong: () => tone(230, 140, 0.2, "sawtooth", 0.05),
  win: () => [0, 4, 7, 12, 16, 19].forEach((s, i) => tone(392 * 2 ** (s / 12), 392 * 2 ** (s / 12), 0.26, "triangle", 0.09, i * 0.08)),
  pop: () => tone(260, 560, 0.09, "sine", 0.12),
};

export const useMute = (): [boolean, () => void] => {
  const [is, set] = useState(muted);
  useEffect(() => {
    const on = () => set(muted);
    window.addEventListener(MUTE_EVENT, on);
    return () => window.removeEventListener(MUTE_EVENT, on);
  }, []);
  return [is, () => { muted = !muted; save(MUTE, muted); window.dispatchEvent(new Event(MUTE_EVENT)); if (!muted) sfx.pop(); }];
};
