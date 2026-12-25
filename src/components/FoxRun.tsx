import { useCallback, useEffect, useRef, useState } from "react";
import { Flame, Pause, Play, Trophy } from "lucide-react";
import { ArcadeBackdrop, MuteButton } from "./ArcadeParts";
import { drawFrame, loadSheet, readSaved, save, sfx } from "@/lib/arcade";
import { lowMemory } from "@/lib/pace";
import { unlock } from "@/lib/siteEvents";

/*
 * Fox Run: the spirit fox sprints through the neon city. Jump, jump again in the air, drop,
 * or spend flame to dash straight through whatever is in the way.
 * All sizes below are world units; the camera scales them to the screen.
 */

const BEST = "yw-fox-best";
const INK = "#05040f";
const GRAVITY = 2350, JUMP = 800, JUMP2 = 700, DASH_COST = 34, DASH_TIME = 0.44;

type Status = "loading" | "ready" | "run" | "pause" | "dead" | "over";
type Kind = "crate" | "stack" | "barrier" | "spikes" | "raven" | "bat";
interface Thing { kind: Kind; x: number; y: number; w: number; h: number; v: number; seed: number; passed?: boolean }
interface Pickup { kind: "wisp" | "coin" | "orb"; x: number; y: number; seed: number }
interface Bit { shape: "puff" | "shard" | "flame" | "ring" | "line"; x: number; y: number; vx: number; vy: number; r: number; life: number; fade: number; color: string; rot: number; spin: number }
interface Shout { text: string; x: number; y: number; life: number; size: number; rot: number; color: string }

const SKIES = [
  { top: [8, 6, 30], low: [96, 18, 92], moon: [255, 92, 172] },
  { top: [4, 10, 34], low: [12, 86, 118], moon: [96, 226, 255] },
  { top: [16, 5, 40], low: [84, 34, 150], moon: [190, 140, 255] },
  { top: [22, 4, 20], low: [150, 34, 52], moon: [255, 104, 104] },
];
const rgb = (c: number[], a = 1) => `rgba(${c.map(Math.round).join(",")},${a})`;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Repeating strip of buildings, drawn once and then only moved. */
const buildStrip = (scale: number, layer: 0 | 1 | 2) => {
  const W = [900, 1100, 1300][layer], H = 330;
  const c = document.createElement("canvas");
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const x = c.getContext("2d")!;
  x.scale(scale, scale);
  let s = 7 + layer * 31;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const fill = ["#17133f", "#100e30", "#0a0920"][layer], edge = ["#3a2f80", "#5b3f9e", "#2b2560"][layer];
  let px = 0;
  while (px < W) {
    const w = Math.min([46, 78, 150][layer] + rnd() * [44, 60, 90][layer], W - px), h = [110, 70, 50][layer] + rnd() * [125, 95, 40][layer], y = H - h;
    if (layer === 2 && rnd() < 0.35) { px += w * 0.7; continue; }
    x.fillStyle = fill; x.strokeStyle = INK; x.lineWidth = [2, 4, 5][layer];
    x.fillRect(px, y, w, h); x.strokeRect(px, y, w, h + 10);
    x.fillStyle = edge; x.fillRect(px + w - 5 - layer, y + 3, 3 + layer, h);
    x.fillStyle = INK; x.fillRect(px - 3, y - 6, w + 6, 7);
    if (layer < 2) {
      const cw = layer ? 11 : 6, chh = layer ? 14 : 8, gx = layer ? 20 : 12, gy = layer ? 25 : 15;
      for (let wy = y + 14; wy < H - 20; wy += gy) for (let wx = px + 9; wx < px + w - cw - 7; wx += gx) {
        const r = rnd();
        if (r > 0.5) continue;
        x.fillStyle = r < 0.12 ? "#38e4ff" : r < 0.27 ? "#ff4fa8" : r < 0.31 ? "#ffd9a0" : "#241d55";
        x.fillRect(wx, wy, cw, chh);
        if (layer) { x.fillStyle = INK; x.fillRect(wx + cw / 2 - 1, wy, 2, chh); }
      }
      if (rnd() < 0.45) { // water tank
        const tx = px + w * 0.3; x.fillStyle = fill; x.lineWidth = 2 + layer;
        x.beginPath(); x.rect(tx, y - 34, 24, 22); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(tx - 3, y - 34); x.lineTo(tx + 12, y - 46); x.lineTo(tx + 27, y - 34); x.closePath(); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(tx + 3, y - 12); x.lineTo(tx + 3, y - 4); x.moveTo(tx + 21, y - 12); x.lineTo(tx + 21, y - 4); x.stroke();
      } else if (rnd() < 0.6) { x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.moveTo(px + w * 0.6, y); x.lineTo(px + w * 0.6, y - 40); x.stroke(); x.fillStyle = "#ff4fa8"; x.beginPath(); x.arc(px + w * 0.6, y - 41, 2.6, 0, 7); x.fill(); }
      if (layer === 1 && rnd() < 0.55) { // blank neon sign
        const col = rnd() < 0.5 ? "#ff4fa8" : "#38e4ff", sy = y + 22;
        x.fillStyle = INK; x.fillRect(px + 3, sy, 15, 62); x.strokeStyle = col; x.lineWidth = 2; x.strokeRect(px + 5.5, sy + 2.5, 10, 57);
        x.fillStyle = col; for (let i = 0; i < 4; i++) x.fillRect(px + 8, sy + 8 + i * 13, 5, 7);
      }
    } else { x.strokeStyle = "#1c1846"; x.lineWidth = 2; for (let wy = y + 16; wy < H; wy += 16) { x.beginPath(); x.moveTo(px + 4, wy); x.lineTo(px + w - 8, wy); x.stroke(); } }
    px += w + (layer === 2 ? 40 + rnd() * 90 : layer ? rnd() * 14 : 0);
  }
  if (layer === 2) for (const lx of [260, 910]) { // street lamps
    const g = x.createLinearGradient(0, 70, 0, H);
    g.addColorStop(0, "rgba(255,214,150,.34)"); g.addColorStop(1, "rgba(255,190,120,0)");
    x.fillStyle = g; x.beginPath(); x.moveTo(lx + 38, 74); x.lineTo(lx + 62, 74); x.lineTo(lx + 150, H); x.lineTo(lx - 50, H); x.fill();
    x.lineCap = "round";
    for (const [lw, col] of [[11, INK], [5, "#4b3f86"]] as const) { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(lx, H); x.lineTo(lx, 84); x.quadraticCurveTo(lx, 52, lx + 44, 60); x.stroke(); }
    x.fillStyle = "#2a2360"; x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.moveTo(lx + 28, 74); x.quadraticCurveTo(lx + 50, 46, lx + 72, 74); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = "#ffe9bd"; x.beginPath(); x.ellipse(lx + 50, 75, 13, 4, 0, 0, 7); x.fill();
  }
  return { c, W, H };
};
/** The same sheet as a soft light, so the dark fox never melts into the dark street. */
const glowSheet = (im: HTMLImageElement, color: string, strength: number) => {
  const c = document.createElement("canvas"), x = c.getContext("2d")!;
  c.width = im.naturalWidth / 2; c.height = im.naturalHeight / 2;
  x.shadowColor = color; x.shadowBlur = 13; x.shadowOffsetX = c.width;
  for (let i = 0; i < strength; i++) x.drawImage(im, -c.width, 0, c.width, c.height);
  return c;
};
/** Wet paving, seen slightly from above. */
const buildGround = (scale: number) => {
  const W = 640, H = 120, c = document.createElement("canvas");
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const x = c.getContext("2d")!;
  x.scale(scale, scale);
  x.fillStyle = "#121033"; x.fillRect(0, 0, W, H);
  let y = 9;
  for (const [i, h] of [18, 27, 38, 40].entries()) {
    const w = [64, 80, 128, 160][i], off = i % 2 ? w / 2 : 0;
    for (let k = -1; k * w < W; k++) { x.fillStyle = ["#1b1847", "#17143d", "#1f1b50"][(k * 7 + i * 3 + 21) % 3]; x.fillRect(k * w + off + 2, y + 2, w - 4, h - 4); x.fillStyle = "#322b74"; x.fillRect(k * w + off + 4, y + 2, w - 12, 1.6); }
    y += h;
  }
  for (const [gx, col, w] of [[60, "#ff4fa8", 26], [210, "#38e4ff", 18], [330, "#ffc98a", 44], [470, "#ff4fa8", 16], [560, "#7c5cff", 30]] as const) for (let gy = 12, n = 0; gy < H; gy += 7, n++) {
    x.globalAlpha = 0.5 * (1 - gy / H); x.fillStyle = col; const ww = w * (0.5 + 0.5 * Math.abs(Math.sin(n * 2.3 + gx))); x.fillRect(gx - ww / 2 + Math.sin(n * 1.7) * 5, gy, ww, 2.6);
  }
  x.globalAlpha = 1;
  x.fillStyle = INK; x.fillRect(0, 0, W, 9); x.fillStyle = "#6a4fd0"; x.fillRect(0, 2, W, 3);
  return { c, W, H };
};

const FoxRun = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = { m: useRef<HTMLSpanElement>(null), flame: useRef<HTMLDivElement>(null), dash: useRef<HTMLButtonElement>(null) };
  const hudRef = useRef(hud);
  const [status, setStatus] = useState<Status>("loading");
  const [best, setBest] = useState(() => readSaved(BEST, 0));
  const [result, setResult] = useState({ m: 0, coins: 0, smashed: 0, score: 0, fresh: false });
  const api = useRef({ jump: () => {}, release: () => {}, drop: () => {}, dash: () => {}, start: () => {}, pause: () => {} });

  useEffect(() => {
    const cv = canvas.current, ctx = cv?.getContext("2d", { alpha: false });
    if (!cv || !ctx) return;
    const h = hudRef.current;
    let dead = false, raf = 0, last = 0, W = 900, H = 400, k = 1, timer = 0;
    let st: Status = "loading";
    const set = (s: Status) => { st = s; setStatus(s); };
    let art: Record<string, HTMLImageElement | HTMLCanvasElement> = {};
    let strips: ReturnType<typeof buildStrip>[] = [], ground: ReturnType<typeof buildGround> | null = null;

    const g = {
      t: 0, dist: 0, speed: 340, y: 0, vy: 0, air: 0, hold: false, flame: 40, dash: 0, shield: 0, safe: 0, frame: 0, freeze: 0, shake: 0, flash: 0, squash: 0,
      next: 700, orbAt: 5200, coins: 0, smashed: 0, bonus: 0, chain: 0, chainT: 0, near: 0,
      things: [] as Thing[], picks: [] as Pickup[], bits: [] as Bit[], shouts: [] as Shout[], mark: 250,
    };
    const floor = () => H - 74;
    const foxX = () => W * (W < 600 ? 0.24 : 0.2);

    const fit = () => {
      const w = cv.clientWidth, hh = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, lowMemory ? 1.25 : 2);
      if (!w || !hh) return;
      const z = Math.min(hh / 400, w / 500);
      W = w / z; H = hh / z; k = z * dpr;
      cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
      const q = Math.min(k, 2);
      strips = [buildStrip(q, 0), buildStrip(q, 1), buildStrip(q, 2)]; ground = buildGround(q);
    };

    const shout = (text: string, x: number, y: number, size = 34, color = "#fff") => g.shouts.push({ text, x, y, life: 1, size, rot: rand(-0.2, 0.1), color });
    const bit = (b: Partial<Bit> & Pick<Bit, "shape" | "x" | "y">) => { if (g.bits.length < (lowMemory ? 60 : 140)) g.bits.push({ vx: 0, vy: 0, r: 6, life: 1, fade: 2, color: "#fff", rot: Math.random() * 6, spin: 0, ...b }); };
    const puffs = (x: number, y: number, n: number) => { for (let i = 0; i < n; i++) bit({ shape: "puff", x: x + rand(-10, 10), y: y - rand(0, 6), vx: rand(-150, 30), vy: rand(-70, -10), r: rand(5, 11), fade: 2.4, color: "#cbbcff" }); };
    const shards = (x: number, y: number, cols: string[], n: number) => { for (let i = 0; i < n; i++) bit({ shape: "shard", x, y, vx: rand(60, 520), vy: rand(-460, 60), r: rand(6, 15), fade: 1.3, color: cols[i % cols.length], spin: rand(-12, 12) }); };

    const start = () => {
      if (st === "loading" || st === "run") return;
      Object.assign(g, { dist: 0, speed: 340, y: 0, vy: 0, air: 0, hold: false, flame: 40, dash: 0, shield: 0, safe: 0, freeze: 0, shake: 0, flash: 0, next: 640, orbAt: 5200, coins: 0, smashed: 0, bonus: 0, chain: 0, chainT: 0, mark: 250, things: [], picks: [], bits: [], shouts: [] });
      sfx.power(); set("run");
    };
    const jump = () => {
      if (st === "ready" || st === "over") { start(); return; }
      if (st === "pause") { set("run"); return; }
      if (st !== "run" || g.air >= 2) return;
      const x = foxX(), y = floor() - g.y;
      if (g.air === 0) { g.vy = JUMP; sfx.jump(); puffs(x - 20, y, 5); }
      else { g.vy = JUMP2; sfx.jump2(); bit({ shape: "ring", x: x - 10, y: y - 6, r: 14, fade: 3, color: "#ff4fa8" }); for (let i = 0; i < 9; i++) bit({ shape: "flame", x: x - 14, y: y - 12, vx: rand(-170, 60), vy: rand(20, 190), r: rand(6, 12), fade: 3, color: i % 3 ? "#ff3f9f" : "#ffb3d9" }); }
      g.air += 1; g.hold = true; g.squash = -0.16;
    };
    const release = () => { if (g.hold && g.vy > 260) g.vy *= 0.5; g.hold = false; };
    const drop = () => { if (st === "run" && g.air) { g.vy = -1150; bit({ shape: "line", x: foxX(), y: floor() - g.y - 60, vy: 0, r: 40, fade: 5, rot: Math.PI / 2 }); } };
    const dash = () => {
      if (st !== "run" || g.dash > 0) return;
      if (g.flame < DASH_COST) { h.dash.current?.animate([{ transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "none" }], 140); return; }
      g.flame -= DASH_COST; g.dash = DASH_TIME; if (g.vy < 0) g.vy = 0;
      sfx.dash(); shout("シュッ", foxX() + 70, floor() - g.y - 80, 34, "#7cf0ff");
      for (let i = 0; i < 12; i++) bit({ shape: "line", x: foxX() + rand(-20, 260), y: floor() - rand(0, 220), vx: -900, r: rand(40, 130), fade: 3.4, color: i % 3 ? "#ffffff" : "#7cf0ff", rot: 0 });
    };
    const pause = () => { if (st === "run") set("pause"); else if (st === "pause") set("run"); };
    api.current = { jump, release, drop, dash, start, pause };

    const smash = (o: Thing) => {
      g.smashed += 1; g.chain += 1; g.chainT = 1.6; g.bonus += 20 * g.chain; g.freeze = 0.06; g.shake = 0.8; sfx.smash();
      shout(g.chain > 1 ? `ドン! x${g.chain}` : "ドン!", o.x + 24, o.y - 34, 40 + Math.min(g.chain, 5) * 4, "#fff");
      bit({ shape: "ring", x: o.x + o.w / 2, y: o.y + o.h / 2, r: 24, fade: 3.4, color: "#fff" });
      shards(o.x + o.w / 2, o.y + o.h / 2, o.kind === "raven" || o.kind === "bat" ? ["#2a2147", "#7c5cff", "#ff4fa8"] : ["#8a5a3c", "#5d3a2c", "#c98a55", "#ff4fa8"], 12);
      puffs(o.x + o.w / 2, o.y + o.h / 2, 5);
    };
    const die = () => {
      sfx.hit(); g.freeze = 0.22; g.flash = 1; g.shake = 1.6; g.vy = 520; g.air = 2; set("dead");
      const m = Math.floor(g.dist / 42), score = m + g.bonus + g.coins * 5, fresh = score > readSaved(BEST, 0);
      shout("ズバッ", foxX() + 40, floor() - g.y - 70, 52, "#ff5fb0");
      shards(foxX(), floor() - g.y - 30, ["#ff3f9f", "#2a2147", "#ffb3d9"], 14);
      if (fresh) { save(BEST, score); setBest(score); }
      if (m >= 500) unlock("fox-500");
      setResult({ m, coins: g.coins, smashed: g.smashed, score, fresh });
      timer = window.setTimeout(() => { if (st === "dead") set("over"); }, 950);
    };

    const spawn = () => {
      const x = W + 60, f = floor(), hard = Math.min(1, g.dist / 26000), r = Math.random();
      const add = (kind: Kind, dx: number, w: number, hh: number, up = 0, v = 0) => g.things.push({ kind, x: x + dx, y: f - up - hh, w, h: hh, v, seed: Math.random() * 12 });
      const arc = (dx: number, top: number, n: number, kind: Pickup["kind"]) => { for (let i = 0; i < n; i++) { const p = n > 1 ? i / (n - 1) : 0.5; g.picks.push({ kind, x: x + dx + (p - 0.5) * n * 34, y: f - top + (p - 0.5) ** 2 * 170, seed: Math.random() * 12 }); } };
      const kind = () => (Math.random() < 0.42 ? "coin" : "wisp") as Pickup["kind"];
      if (r < 0.2) { add("crate", 0, 46, 46); arc(23, 128, 5, kind()); }
      else if (r < 0.36) { add("barrier", 0, 34, 58); if (Math.random() < 0.5) arc(17, 150, 5, kind()); else arc(-170, 34, 3, kind()); }
      else if (r < 0.52) { add("spikes", 0, 84 + hard * 40, 26); arc(50, 118, 6, kind()); }
      else if (r < 0.66 && g.dist > 5000) { add("stack", 0, 48, 92); arc(24, 176, 4, kind()); }
      else if (r < 0.8 && g.dist > 3500) { add("raven", 0, 56, 40, Math.random() < 0.5 ? 14 : 92, 70 + hard * 90); arc(-120, 30, 4, kind()); }
      else if (r < 0.9 && g.dist > 9000) { add("bat", 0, 48, 34, 60, 150 + hard * 80); add("crate", 250, 46, 46); arc(273, 140, 5, "wisp"); }
      else if (g.dist > 7000) { add("crate", 0, 46, 46); add("crate", 46, 46, 46); arc(46, 140, 6, "coin"); }
      else { add("crate", 0, 46, 46); arc(-150, 30, 4, kind()); }
      if (g.dist > g.orbAt && !g.shield) { g.picks.push({ kind: "orb", x: x + 210, y: f - 135, seed: 0 }); g.orbAt = g.dist + 15000; }
      g.next = g.dist + g.speed * rand(1.05, 1.75 - hard * 0.35);
    };

    const update = (dt: number) => {
      g.t += dt;
      const run = st === "run", idle = st === "ready" || st === "over" || st === "loading";
      const target = run ? Math.min(760, 340 + g.dist / 62) : idle ? 170 : 0;
      g.speed += (target - g.speed) * Math.min(1, dt * (run ? 3 : st === "dead" ? 5 : 2));
      const v = g.speed * (g.dash > 0 ? 1.9 : 1), dx = v * dt;
      if (st !== "over" || g.y <= 0) g.dist += dx;
      g.frame += dt * (g.air ? 6 : 8 + v / 48);
      g.dash = Math.max(0, g.dash - dt); g.safe = Math.max(0, g.safe - dt); g.squash *= Math.exp(-dt * 11);
      g.chainT -= dt; if (g.chainT <= 0) g.chain = 0;
      if (run) g.flame = Math.min(100, g.flame + dt * 1.6);
      // the fox
      if (g.air || g.y > 0) {
        if (!(g.dash > 0)) g.vy -= GRAVITY * dt * (g.hold && g.vy > 0 ? 0.82 : 1);
        g.y += (g.dash > 0 ? 0 : g.vy) * dt;
        if (g.y > floor() - 96) { g.y = floor() - 96; g.vy = Math.min(g.vy, 0); } // stay in the picture
        if (g.y <= 0 && g.vy <= 0) { g.y = 0; if (g.vy < -300 && st === "run") { puffs(foxX(), floor(), g.vy < -1000 ? 9 : 4); g.squash = 0.2; if (g.vy < -1100) g.shake = 0.4; } g.vy = 0; g.air = 0; }
      }
      const fx = foxX(), fy = floor() - g.y;
      if (st !== "dead" && Math.random() < dt * (g.dash > 0 ? 90 : 26)) bit({ shape: "flame", x: fx - 46 + rand(-8, 8), y: fy - 46 + rand(-10, 12), vx: -v * 0.45 + rand(-30, 30), vy: rand(-60, 20), r: rand(4, g.dash > 0 ? 14 : 8), fade: 2.8, color: Math.random() < 0.3 ? "#ffb3d9" : "#ff3f9f" });
      if (run) {
        if (g.dist > g.next) spawn();
        const m = Math.floor(g.dist / 42);
        if (m >= g.mark) { shout(`${g.mark} m`, W * 0.55, H * 0.3, 46, "#ffd166"); sfx.power(); g.mark += 250; }
      }
      for (const o of g.things) o.x -= (v + (st === "run" ? o.v : 0)) * dt;
      for (const p of g.picks) p.x -= dx;
      g.things = g.things.filter(o => o.x > -160);
      // touch
      if (run) {
        const L = fx - 26, R = fx + 34, T = fy - 50, B = fy - 5;
        for (const o of [...g.things]) {
          const hit = R > o.x + 7 && L < o.x + o.w - 7 && B > o.y + 8 && T < o.y + o.h - 4;
          if (hit && (g.dash > 0 || g.safe > 0)) { g.things.splice(g.things.indexOf(o), 1); smash(o); }
          else if (hit && g.shield) { g.shield = 0; g.safe = 1.1; g.things.splice(g.things.indexOf(o), 1); smash(o); shout("SHIELD", fx, fy - 110, 26, "#c9b6ff"); }
          else if (hit) { die(); break; }
          else if (!o.passed && o.x + o.w < L) { o.passed = true; if (g.air && fy - 5 < o.y + 8 && o.y - fy < 24) { g.bonus += 5; shout("CLOSE", fx + 20, fy - 80, 20, "#ffd166"); } }
        }
        g.picks = g.picks.filter(p => {
          if (p.x < -40) return false;
          const reach = p.kind === "orb" ? 50 : g.dash > 0 ? 74 : 44;
          if (Math.hypot(p.x - fx, p.y - (fy - 32)) > reach) return true;
          g.near = g.t - g.near < 0.7 ? g.near : g.t;
          if (p.kind === "coin") { g.coins += 1; sfx.pick(g.coins % 8); }
          else if (p.kind === "wisp") { g.flame = Math.min(100, g.flame + 9); g.bonus += 2; sfx.pick(2); }
          else { g.shield = 1; sfx.power(); shout("SHIELD", fx + 20, fy - 100, 30, "#c9b6ff"); }
          for (let i = 0; i < 4; i++) bit({ shape: "shard", x: p.x, y: p.y, vx: rand(-120, 160), vy: rand(-160, 60), r: rand(3, 5), fade: 3, color: p.kind === "coin" ? "#ffd166" : "#7cf0ff", spin: 8 });
          return false;
        });
      }
      g.bits = g.bits.filter(b => { b.life -= dt * b.fade; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt; if (b.shape === "shard") b.vy += 1300 * dt; if (b.shape === "puff") { b.vx *= 0.96; b.r += dt * 14; } if (b.shape === "ring") b.r += dt * 260; return b.life > 0; });
      g.shouts = g.shouts.filter(s => { s.life -= dt * 1.25; s.y -= dt * 26; return s.life > 0; });
      g.shake = Math.max(0, g.shake - dt * 3.2); g.flash = Math.max(0, g.flash - dt * 5);
    };

    const inked = (fill: string, path: () => void, lw = 3.5) => { ctx.beginPath(); path(); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    const crate = (x: number, y: number, s: number) => {
      inked("#7a4a35", () => ctx.rect(x, y, s, s), 4);
      ctx.fillStyle = "#54301f"; ctx.fillRect(x + 5, y + s / 2, s - 10, s / 2 - 5); ctx.fillStyle = "#a86a48"; ctx.fillRect(x + 5, y + 5, s - 10, 5);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 5, y + s - 5); ctx.lineTo(x + s - 5, y + 5); ctx.moveTo(x + 5, y + 14); ctx.lineTo(x + s - 5, y + 14); ctx.moveTo(x + 5, y + s - 13); ctx.lineTo(x + s - 5, y + s - 13); ctx.stroke();
      ctx.fillStyle = "#ff4fa8"; ctx.fillRect(x + 3, y + 3, 2.5, s - 6); ctx.fillStyle = "#ffd9a0"; for (const [a, b] of [[8, 8], [s - 10, 8], [8, s - 10], [s - 10, s - 10]]) ctx.fillRect(x + a, y + b, 2.5, 2.5);
    };

    const draw = () => {
      const f = floor(), m = g.dist / 42;
      // sky changes every 300 m
      const n = m / 300, a = SKIES[Math.floor(n) % 4], b = SKIES[(Math.floor(n) + 1) % 4], e = Math.max(0, Math.min(1, ((n % 1) - 0.82) / 0.18)), sky = { top: mix(a.top, b.top, e), low: mix(a.low, b.low, e), moon: mix(a.moon, b.moon, e) };
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, f); bg.addColorStop(0, rgb(sky.top)); bg.addColorStop(1, rgb(sky.low));
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      if (g.shake > 0) ctx.translate(Math.sin(g.t * 90) * 7 * g.shake, Math.cos(g.t * 77) * 5 * g.shake);
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 34; i++) { const sx = (((i * 137.5 - g.dist * 0.01) % W) + W) % W, sy = (i * 71.3) % (f * 0.6); ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(g.t * 1.3 + i)); ctx.fillRect(sx, sy, i % 5 ? 1.6 : 2.6, i % 5 ? 1.6 : 2.6); }
      ctx.globalAlpha = 1;
      const mx = W * 0.7, my = Math.min(H * 0.27, f - 215), mr = 64, halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3.4);
      halo.addColorStop(0, rgb(sky.moon, 0.42 + 0.08 * Math.sin(g.t))); halo.addColorStop(1, rgb(sky.moon, 0)); ctx.fillStyle = halo; ctx.fillRect(mx - mr * 3.5, my - mr * 3.5, mr * 7, mr * 7);
      ctx.fillStyle = rgb(mix(sky.moon, [255, 255, 255], 0.3)); ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = rgb(sky.moon); ctx.beginPath(); ctx.arc(mx + 17, my + 13, mr, 0, 7); ctx.fill(); ctx.fillStyle = rgb(mix(sky.moon, sky.top, 0.25)); for (const [cx, cy, r] of [[-22, -18, 12], [14, -30, 7], [22, 10, 15], [-14, 24, 9], [-36, 8, 6]]) { ctx.beginPath(); ctx.ellipse(mx + cx, my + cy, r, r * 0.8, 0.3, 0, 7); ctx.fill(); } ctx.restore();
      // city, with coloured haze that thickens toward the street
      const haze = (up: number, a: number) => { const q = ctx.createLinearGradient(0, f - up, 0, f); q.addColorStop(0, rgb(sky.low, 0)); q.addColorStop(1, rgb(sky.low, a)); ctx.fillStyle = q; ctx.fillRect(-10, f - up, W + 20, up + 6); };
      strips.forEach((s, i) => { const off = (g.dist * [0.08, 0.24, 0.55][i]) % s.W; for (let x = -off; x < W + 10; x += s.W) ctx.drawImage(s.c, x, f - s.H + [12, 6, 4][i], s.W + 0.6, s.H); if (i === 0) { haze(300, 0.45); } if (i === 1) { haze(230, 0.5); } });
      if (ground) { const off = g.dist % ground.W; for (let x = -off; x < W + 10; x += ground.W) ctx.drawImage(ground.c, x, f - 2, ground.W + 0.6, ground.H); }

      for (const o of g.things) {
        const cy = o.y + o.h / 2;
        if (o.kind !== "raven" && o.kind !== "bat") { ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, f + 5, o.w * 0.62, 6, 0, 0, 7); ctx.fill(); }
        if (o.kind === "crate") crate(o.x, o.y, 46);
        else if (o.kind === "stack") { crate(o.x + 3, o.y, 44); crate(o.x, o.y + 45, 47); }
        else if (o.kind === "barrier") {
          inked("#2a2360", () => { ctx.rect(o.x + 4, o.y + 14, 6, 44); ctx.rect(o.x + 24, o.y + 14, 6, 44); }, 3);
          for (const by of [0, 24]) { inked("#ffd166", () => ctx.rect(o.x - 8, o.y + by, 50, 17), 3.5); ctx.fillStyle = "#1a1540"; for (let i = 0; i < 4; i++) { ctx.beginPath(); const sx = o.x - 5 + i * 13; ctx.moveTo(sx, o.y + by + 15); ctx.lineTo(sx + 6, o.y + by + 15); ctx.lineTo(sx + 12, o.y + by + 2); ctx.lineTo(sx + 6, o.y + by + 2); ctx.fill(); } }
          ctx.fillStyle = Math.sin(g.t * 9 + o.seed) > 0 ? "#ff4060" : "#5a1530"; ctx.beginPath(); ctx.arc(o.x + 17, o.y - 6, 5, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
        } else if (o.kind === "spikes") {
          const c = Math.round(o.w / 21), w = o.w / c;
          for (let i = 0; i < c; i++) { const x = o.x + i * w, top = o.y - (i % 2 ? 0 : 7); inked("#6a4fd0", () => { ctx.moveTo(x, o.y + o.h + 3); ctx.lineTo(x + w * 0.45, top); ctx.lineTo(x + w, o.y + o.h + 3); }, 3); ctx.fillStyle = "#7cf0ff"; ctx.beginPath(); ctx.moveTo(x + 4, o.y + o.h); ctx.lineTo(x + w * 0.45, top + 6); ctx.lineTo(x + w * 0.42, o.y + o.h); ctx.fill(); }
        } else if (art[o.kind]) { if (o.kind === "raven" && art.ravenHalo) drawFrame(ctx, art.ravenHalo, g.t * 14 + o.seed, o.x + o.w / 2, cy, 104); drawFrame(ctx, art[o.kind], g.t * 14 + o.seed, o.x + o.w / 2, cy, o.kind === "raven" ? 104 : 92); }
      }
      for (const p of g.picks) {
        const y = p.y + Math.sin(g.t * 4 + p.x * 0.02) * 3;
        if (p.kind === "coin" && art.coin) drawFrame(ctx, art.coin, g.t * 12 + p.seed, p.x, y, 30);
        else if (p.kind === "orb" && art.orb) drawFrame(ctx, art.orb, g.t * 10, p.x, y, 66);
        else {
          const w = Math.sin(g.t * 11 + p.seed) * 2.4;
          for (const [r, c] of [[12, INK], [9.5, "#1fb7e6"], [6, "#7cf0ff"], [3, "#fff"]] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(p.x + w, y - r * 1.7); ctx.bezierCurveTo(p.x + r * 1.1, y - r * 0.4, p.x + r, y + r, p.x, y + r); ctx.bezierCurveTo(p.x - r, y + r, p.x - r * 1.1, y - r * 0.4, p.x + w, y - r * 1.7); ctx.fill(); }
        }
      }
      const part = (front: boolean) => {
        for (const q of g.bits) {
          if ((q.shape === "flame" || q.shape === "line") === front) continue;
          const l = Math.max(0, q.life);
          if (q.shape === "puff") { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * l + 2.5, 0, 7); ctx.fill(); ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * l, 0, 7); ctx.fill(); }
          else if (q.shape === "ring") { ctx.lineWidth = 8 * l; ctx.strokeStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.stroke(); }
          else if (q.shape === "line") { ctx.globalAlpha = l; ctx.lineWidth = 3; ctx.strokeStyle = q.color; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + Math.cos(q.rot) * q.r, q.y + Math.sin(q.rot) * q.r); ctx.stroke(); ctx.globalAlpha = 1; }
          else if (q.shape === "flame") { const r = q.r * l; ctx.fillStyle = q.color; ctx.beginPath(); ctx.moveTo(q.x - r * 2.1, q.y - r * 0.6); ctx.quadraticCurveTo(q.x + r, q.y - r * 1.3, q.x + r, q.y); ctx.quadraticCurveTo(q.x + r * 0.7, q.y + r, q.x - r * 2.1, q.y - r * 0.6); ctx.fill(); }
          else { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); const r = q.r * (0.4 + 0.6 * l); inked(q.color, () => { ctx.moveTo(-r, -r * 0.5); ctx.lineTo(r * 0.7, -r * 0.7); ctx.lineTo(r, r * 0.4); ctx.lineTo(-r * 0.4, r * 0.7); }, 2.4); ctx.restore(); }
        }
      };
      part(false); // flames and speed lines behind the fox
      // the fox
      const x = foxX(), y = f - g.y, sq = g.squash, w = 128, hh = (w * 225) / 328;
      ctx.fillStyle = "rgba(255,60,160,.28)"; ctx.beginPath(); ctx.ellipse(x, f + 6, 46 * Math.max(0.35, 1 - g.y / 260), 7 * Math.max(0.35, 1 - g.y / 260), 0, 0, 7); ctx.fill();
      if (art.fox && st !== "over") {
        const fr = st === "dead" ? 10 : g.dash > 0 ? 10 : g.air ? (g.vy > 0 ? 9 : 10) : g.frame;
        const tilt = st === "dead" ? -g.t * 9 : g.air && !g.dash ? Math.max(-0.35, Math.min(0.4, -g.vy / 2100)) : 0;
        if (g.dash > 0) for (let i = 3; i > 0; i--) { ctx.globalAlpha = 0.16 * (4 - i); drawFrame(ctx, art.fox, 10, x - i * 34, y - hh / 2 + 6, w, true); ctx.globalAlpha = 1; }
        ctx.save(); ctx.translate(x, y + 5); ctx.scale(1 + sq, 1 - sq); if (g.safe > 0 && Math.sin(g.t * 40) > 0) ctx.globalAlpha = 0.4;
        if (art.halo) drawFrame(ctx, art.halo, fr, 0, -hh / 2, w, true, tilt);
        drawFrame(ctx, art.fox, fr, 0, -hh / 2, w, true, tilt); ctx.restore();
        if (g.shield) { ctx.lineWidth = 3; ctx.strokeStyle = "#c9b6ff"; ctx.beginPath(); ctx.ellipse(x + 4, y - 36, 66 + Math.sin(g.t * 5) * 2, 50, 0, 0, 7); ctx.stroke(); ctx.fillStyle = "rgba(160,130,255,.13)"; ctx.fill(); }
      }
      part(true);
      // manga shouts: ink outline and a hard offset shadow
      ctx.textAlign = "center"; ctx.lineJoin = "round";
      for (const s of g.shouts) {
        const age = 1 - s.life, z = age < 0.08 ? 0.4 + age * 11 : 1.28 - Math.min(0.28, (age - 0.08) * 2.5);
        ctx.save(); ctx.translate(Math.min(W - 60, s.x), s.y); ctx.rotate(s.rot); ctx.scale(z, z); ctx.globalAlpha = Math.min(1, s.life * 3);
        ctx.font = `italic 900 ${s.size}px Montserrat, "Hiragino Sans", "Noto Sans JP", sans-serif`;
        ctx.fillStyle = "#8f7bff"; ctx.fillText(s.text, 4, 4); ctx.lineWidth = s.size * 0.22; ctx.strokeStyle = INK; ctx.strokeText(s.text, 0, 0); ctx.fillStyle = s.color; ctx.fillText(s.text, 0, 0); ctx.restore();
      }
      if (g.flash > 0) { ctx.setTransform(k, 0, 0, k, 0, 0); ctx.fillStyle = `rgba(255,255,255,${g.flash * 0.75})`; ctx.fillRect(0, 0, W, H); }
    };

    const paint = () => {
      if (h.m.current) h.m.current.textContent = String(Math.floor(g.dist / 42) + g.bonus + g.coins * 5);
      h.flame.current?.style.setProperty("width", `${g.flame}%`);
      if (h.dash.current) h.dash.current.dataset.ready = String(g.flame >= DASH_COST);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.034, (now - last) / 1000 || 0);
      last = now;
      if (st === "pause") return;
      if (g.freeze > 0) g.freeze -= dt; else update(dt);
      draw(); if (st === "run") paint();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    Promise.all(["fox", "raven", "bat", "coin", "orb"].map(async id => [id, await loadSheet(id)] as const)).then(list => { if (dead) return; art = Object.fromEntries(list); if (art.fox instanceof HTMLImageElement) art.halo = glowSheet(art.fox, "#ff6ab8", 2); if (art.raven instanceof HTMLImageElement) art.ravenHalo = glowSheet(art.raven, "#b9a4ff", 1); set("ready"); }).catch(() => { if (!dead) set("ready"); });
    raf = requestAnimationFrame(loop);
    const hide = () => { if (document.hidden && st === "run") set("pause"); }, palette = () => { if (st === "run") set("pause"); };
    document.addEventListener("visibilitychange", hide); window.addEventListener("yw:palette-open", palette);
    return () => { dead = true; cancelAnimationFrame(raf); window.clearTimeout(timer); ro.disconnect(); document.removeEventListener("visibilitychange", hide); window.removeEventListener("yw:palette-open", palette); };
  }, []);

  useEffect(() => {
    const typing = (e: KeyboardEvent) => document.body.dataset.palette === "open" || (e.target instanceof HTMLElement && e.target.tagName === "INPUT");
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const a = api.current;
      if (["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); if (!e.repeat) a.jump(); }
      else if (["ArrowDown", "KeyS"].includes(e.code)) { e.preventDefault(); a.drop(); }
      else if (["ArrowRight", "KeyD", "ShiftLeft", "KeyX"].includes(e.code)) { e.preventDefault(); if (!e.repeat) a.dash(); }
      else if (e.code === "KeyP" || e.code === "Escape") a.pause();
    };
    const up = (e: KeyboardEvent) => { if (["Space", "ArrowUp", "KeyW"].includes(e.code)) api.current.release(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // Touch: tap to jump (hold for higher), swipe right to dash, swipe down to drop.
  const from = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const onDown = useCallback((e: React.PointerEvent) => { from.current = { x: e.clientX, y: e.clientY, done: false }; api.current.jump(); }, []);
  const onMove = useCallback((e: React.PointerEvent) => {
    const p = from.current;
    if (!p || p.done) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (dx > 44 && dx > Math.abs(dy)) { p.done = true; api.current.dash(); }
    else if (dy > 40 && dy > Math.abs(dx)) { p.done = true; api.current.drop(); }
  }, []);
  const onUp = useCallback(() => { from.current = null; api.current.release(); }, []);
  const panel = status === "ready" || status === "over" || status === "pause" || status === "loading";

  return (
    <section className="relative flex min-h-screen flex-col items-center overflow-hidden px-3 pb-10 pt-36 md:pt-24 page-transition">
      <ArcadeBackdrop />
      <div className="relative z-10 flex w-full max-w-5xl flex-col items-center gap-3">
        <h2 className="arcade-title-sm">Fox <b>Run</b></h2>
        <div className="flex items-center gap-2 text-xs">
          <div className="arcade-chip"><span className="text-white/45">Score</span> <span ref={hud.m} className="font-bold tabular-nums text-pink-300">0</span></div>
          <div className="arcade-chip"><Trophy size={12} className="text-amber-300" /> <span className="font-bold tabular-nums text-amber-300">{best}</span></div>
          <button type="button" className="arcade-chip" aria-label="Pause" onClick={() => api.current.pause()}>{status === "pause" ? <Play size={14} /> : <Pause size={14} />}</button>
          <MuteButton />
        </div>
        <div className="arcade-frame relative w-full select-none" style={{ "--a": "255, 79, 168" } as React.CSSProperties}>
          <canvas ref={canvas} className="fox-canvas block w-full cursor-pointer touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label="Fox Run game" />
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
            <Flame size={18} className="text-cyan-300" />
            <div className="h-2.5 w-28 -skew-x-12 overflow-hidden border-2 border-[#05040f] bg-black/60 md:w-40"><div ref={hud.flame} className="h-full bg-gradient-to-r from-cyan-400 to-pink-400" style={{ width: "40%" }} /></div>
          </div>
          <button ref={hud.dash} type="button" className="fox-dash" onPointerDown={e => { e.preventDefault(); e.stopPropagation(); api.current.dash(); }} aria-label="Dash">DASH</button>
          {panel && (
            <div className="arcade-panel pointer-events-none">
              {status === "over" ? (
                <>
                  <p className="arcade-slam">{result.fresh ? "New best!" : "Caught!"}</p>
                  <p className="text-5xl font-black italic tabular-nums text-white">{result.score}</p>
                  <p className="text-sm text-white/75">{result.m} m · {result.coins} coins · {result.smashed} smashed</p>
                  <p className="arcade-go">Tap or Space to run again</p>
                </>
              ) : status === "pause" ? (
                <><p className="arcade-slam">Paused</p><p className="arcade-go">Tap or Space to go on</p></>
              ) : status === "ready" ? (
                <>
                  <p className="arcade-slam">Run, little spirit</p>
                  <p className="max-w-xs text-sm text-white/80">Tap to jump, tap again in the air. Swipe right to dash through anything, swipe down to drop.</p>
                  <p className="arcade-go">Tap or Space to start</p>
                </>
              ) : <p className="text-sm text-white/70">Waking the fox</p>}
            </div>
          )}
        </div>
        <p className="text-center text-xs text-white/55">Keys: Space jump · ↓ drop · → or X dash. Cyan flames fill the dash, the orb is a shield.</p>
        <a href={`${import.meta.env.BASE_URL}dino-game/`} target="_blank" rel="noopener noreferrer" className="text-[11px] text-white/40 underline underline-offset-4 hover:text-white/70">Play the classic dino (by Karthik Nedunchezhiyan, MIT License)</a>
      </div>
    </section>
  );
};

export default FoxRun;
