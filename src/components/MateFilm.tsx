import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Color, PieceType } from "@/lib/chess";
import { drawFrame, loadSheet } from "@/lib/arcade";
import { FINISH } from "@/lib/chessExtras";
import { lowMemory } from "@/lib/pace";
import { InkBody } from "./chessPieces";
import { EYES, INK, INK_COLORS, type Mood } from "./chessPieceSet";

/*
 * The death of a king: a full-screen anime short, drawn on one canvas. Every frame is worked out
 * from the time alone. The shots:
 *   eyes      a slit opens on the king's frightened eyes, with his heartbeat
 *   hill      the killer waits on a hill in front of a huge moon; the finisher's name
 *   panels    three slanted manga panels
 *   strike    one blow, different for each piece, frozen in a black and white impact frame
 *   silence   nothing seems to have happened ... then the king comes apart, in his own way per finisher
 *   crown     the crown falls and rings; the moon raven steals it
 *   coronation  the raven crowns the killer; CHECKMATE
 */

export interface FilmCast { atk: PieceType; atkC: Color; kingC: Color; san: string; winnerLine: string; playerWon: boolean }
export type FilmSound = "heartbeat" | "boom" | "ting" | "wind" | "whoosh" | "slash" | "impact" | "crack" | "crown" | "thud" | "choir" | "zap" | "soul" | "win" | "lose" | "move";

/** When each shot starts, in seconds. */
const S = { hill: 2.2, panels: 4.7, strike: 5.9, hit: 6.55, silence: 6.8, fall: 8.15, crown: 9.4, raven: 10.7, crowned: 12, end: 14.6 };
const TAU = Math.PI * 2;
const cl = (v: number) => Math.max(0, Math.min(1, v));
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const out = (x: number) => 1 - (1 - x) ** 3;
const inn = (x: number) => x * x * x;
const io = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const back = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const SOUNDS = (a: PieceType): [number, FilmSound][] => [
  [0.05, "boom"], [0.55, "heartbeat"], [1.15, "heartbeat"], [1.7, "heartbeat"], [S.hill, "wind"], [S.hill + 0.95, "ting"],
  [S.panels, "slash"], [S.panels + 0.25, "slash"], [S.panels + 0.5, "slash"], [S.strike, a === "b" ? "zap" : "whoosh"],
  [S.hit, a === "p" ? "move" : "impact"], ...(a === "q" ? [[S.hit - 0.2, "slash"], [S.hit - 0.1, "slash"]] as [number, FilmSound][] : []),
  [S.silence + 0.1, "wind"], [S.fall - 0.35, "crack"], ...(a === "p" ? [[S.fall + 0.72, "impact"]] as [number, FilmSound][] : [[S.fall + 0.3, "thud"]] as [number, FilmSound][]), [S.fall + 0.5, "soul"],
  [S.crown + 0.52, "crown"], [S.crown + 0.86, "crown"], [S.crown + 1.04, "crown"], [S.raven + 0.15, "whoosh"], [S.crowned, "choir"], [S.crowned + 0.62, "impact"],
];

interface Art { bodies: Record<string, HTMLImageElement>; raven: HTMLImageElement | null }

const film = (x: CanvasRenderingContext2D, W: number, H: number, t: number, cast: FilmCast, art: Art) => {
  const F = FINISH[cast.atk], G = (a: number) => `rgba(${F.glow.join(",")},${a})`, tall = H > W;
  const M = Math.min(W, H), ph = tall ? Math.min(W * 0.62, H * 0.36) : H * 0.48, gy = H * (tall ? 0.7 : 0.78);

  /* ---- actors ---- */
  const eyes = (type: PieceType, c: Color, mood: Mood, o: { lx?: number; ly?: number; open?: number; glow?: number; pupil?: number } = {}) => {
    const e = EYES[type], { lx = 0, ly = 0, open = 1, glow = 0, pupil = 1 } = o;
    for (const side of e.gap ? [-1, 1] : [0]) {
      const ex = e.x + side * e.gap, r = e.r * (mood === "scared" ? 1.22 : 1.05);
      if (glow > 0) { const g = x.createRadialGradient(ex, e.y, 0, ex, e.y, r * 5); g.addColorStop(0, G(0.85 * glow)); g.addColorStop(1, G(0)); x.fillStyle = g; x.fillRect(ex - r * 5, e.y - r * 5, r * 10, r * 10); }
      x.save(); x.translate(ex, e.y); x.scale(1, Math.max(0.05, open));
      x.beginPath(); x.ellipse(0, 0, r * 0.92, r * 1.12, 0, 0, TAU); x.fillStyle = glow > 0.6 ? G(1) : "#fff"; x.fill(); x.lineWidth = 1.9; x.strokeStyle = INK; x.stroke(); x.clip();
      x.fillStyle = mood === "angry" ? (glow > 0.6 ? "#fff" : INK_COLORS[c].eye) : INK;
      x.beginPath(); x.arc(lx * r * 0.36, ly * r * 0.42, e.r * (mood === "scared" ? 0.34 : 0.55) * pupil, 0, TAU); x.fill();
      if (mood === "angry") { const d = side || -1; x.fillStyle = INK_COLORS[c].shade; x.beginPath(); x.moveTo(-r * 1.4, -r * 1.5); x.lineTo(r * 1.4, -r * 1.5); x.lineTo(r * 1.4, -r * (0.42 + d * 0.38)); x.lineTo(-r * 1.4, -r * (0.42 - d * 0.38)); x.fill(); x.lineWidth = 1.8; x.strokeStyle = INK; x.stroke(); }
      x.restore();
    }
  };
  /** Draws a piece standing on bx, by with height h. */
  const actor = (type: PieceType, c: Color, bx: number, by: number, h: number, o: { rot?: number; flip?: boolean; sx?: number; sy?: number; dark?: number; body?: boolean; draw?: () => void; pivot?: number } = {}) => {
    const k = h / 88, im = art.bodies[c + type];
    x.save(); x.translate(bx, by); if (o.rot) { x.translate(0, -h * (o.pivot ?? 0)); x.rotate(o.rot); x.translate(0, h * (o.pivot ?? 0)); }
    x.scale(k * (o.flip ? -1 : 1) * (o.sx ?? 1), k * (o.sy ?? 1)); x.translate(-50, -90);
    if (im && o.body !== false) x.drawImage(im, -10, -10, 120, 120);
    if (o.dark && im) { x.globalAlpha = o.dark; x.drawImage(art.bodies[`${c}${type}-dark`] ?? im, -10, -10, 120, 120); x.globalAlpha = 1; }
    o.draw?.(); x.restore();
  };
  const crown = (cx: number, cy: number, s: number, rot = 0, squash = 1) => {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale((s / 100) * squash, s / 100); x.translate(-50, -62); x.lineJoin = "round";
    const path = () => { x.beginPath(); x.moveTo(14, 80); x.lineTo(16, 32); x.lineTo(35, 54); x.lineTo(50, 18); x.lineTo(65, 54); x.lineTo(84, 32); x.lineTo(86, 80); x.closePath(); };
    path(); x.lineWidth = 11; x.strokeStyle = INK; x.stroke(); x.fillStyle = "#ffd166"; x.fill(); x.save(); x.clip(); x.fillStyle = "#c9761d"; x.fillRect(56, 0, 60, 100); x.fillStyle = "#fff3b0"; x.fillRect(20, 40, 5, 34); x.restore();
    x.fillStyle = INK; x.fillRect(14, 66, 72, 4); for (const [a, b, col] of [[16, 28, "#fff3b0"], [50, 14, "#ff5fb0"], [84, 28, "#fff3b0"], [32, 74, "#7cf0ff"], [50, 74, "#ff5fb0"], [68, 74, "#7cf0ff"]] as const) { x.beginPath(); x.arc(a, b, b > 60 ? 4 : 6.5, 0, TAU); x.lineWidth = 4; x.stroke(); x.fillStyle = col; x.fill(); }
    x.restore();
  };

  /* ---- scenery ---- */
  const sky = (mx: number, my: number, mr: number, dim = 0) => {
    const g = x.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, F.sky[0]); g.addColorStop(1, F.sky[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#fff"; for (let i = 0; i < 46; i++) { x.globalAlpha = 0.2 + 0.6 * Math.abs(Math.sin(t * 1.2 + i)); const z = i % 7 ? 1.6 : 3; x.fillRect(rnd(i) * W, rnd(i + 90) * gy * 0.8, z, z); } x.globalAlpha = 1;
    const h = x.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.6); h.addColorStop(0, G(0.55)); h.addColorStop(1, G(0)); x.fillStyle = h; x.fillRect(0, 0, W, H);
    const pale = `rgb(${F.glow.map(v => Math.round(v + (255 - v) * 0.45)).join(",")})`, deep = `rgb(${F.glow.map(v => Math.round(v * 0.72)).join(",")})`;
    x.save(); x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fillStyle = pale; x.fill(); x.clip(); x.fillStyle = G(1); x.beginPath(); x.arc(mx + mr * 0.22, my + mr * 0.18, mr, 0, TAU); x.fill();
    x.fillStyle = deep; for (const [a, b, r] of [[-0.35, -0.3, 0.17], [0.25, -0.5, 0.1], [0.42, 0.1, 0.23], [-0.15, 0.42, 0.15], [-0.6, 0.15, 0.08], [0.05, -0.05, 0.07]]) { x.beginPath(); x.ellipse(mx + a * mr, my + b * mr, r * mr, r * mr * 0.85, 0.3, 0, TAU); x.fill(); } x.restore();
    // long inked clouds in front of the moon
    for (let i = 0; i < 4; i++) { const cy = my + mr * (-0.35 + i * 0.36), cx = mx + ((rnd(i) - 0.5) * 2.2 + (t * 0.02 * (i % 2 ? 1 : -1))) * mr, w = mr * (0.8 + rnd(i + 4)); x.fillStyle = F.sky[0]; x.globalAlpha = 0.82; x.beginPath(); x.ellipse(cx, cy, w, mr * 0.045, 0, 0, TAU); x.ellipse(cx - w * 0.3, cy - mr * 0.04, w * 0.45, mr * 0.05, 0, 0, TAU); x.ellipse(cx + w * 0.35, cy + mr * 0.03, w * 0.5, mr * 0.035, 0, 0, TAU); x.fill(); x.globalAlpha = 1; }
    if (dim) { x.fillStyle = `rgba(4,3,14,${dim})`; x.fillRect(0, 0, W, H); }
  };
  /** The board seen as an endless plain. */
  const plain = (horizon: number, shift = 0) => {
    x.fillStyle = "#0d0a2c"; x.fillRect(0, horizon, W, H - horizon);
    const rows = 9, vx = W / 2 + shift;
    for (let r = 0; r < rows; r++) {
      const y0 = horizon + (H - horizon) * (r / rows) ** 1.9, y1 = horizon + (H - horizon) * ((r + 1) / rows) ** 1.9, s0 = 0.16 + ((y0 - horizon) / (H - horizon)) * 1.5, s1 = 0.16 + ((y1 - horizon) / (H - horizon)) * 1.5, cw = M * 0.34;
      for (let c = -14; c < 14; c++) { if ((r + c) & 1) continue; x.fillStyle = r < 2 ? "#1d1650" : "#251c66"; x.beginPath(); x.moveTo(vx + c * cw * s0, y0); x.lineTo(vx + (c + 1) * cw * s0, y0); x.lineTo(vx + (c + 1) * cw * s1, y1); x.lineTo(vx + c * cw * s1, y1); x.fill(); }
    }
    x.fillStyle = G(0.5); x.fillRect(0, horizon - 1.5, W, 3);
    x.globalAlpha = 0.45; for (let i = 0; i < 13; i++) { const y = horizon + 6 + i * i * (H - horizon) * 0.0058, w = M * (0.28 - i * 0.012) * (0.6 + 0.4 * Math.sin(i * 2 + t * 2)); x.fillStyle = G(0.75); x.fillRect(W / 2 - w / 2 + Math.sin(i * 1.7 + t) * 8, y, w, 3 + i * 0.35); } x.globalAlpha = 1;
  };
  const petals = (n: number, speed: number, from = 0) => {
    for (let i = 0; i < n; i++) {
      const p = (rnd(i) + (t - from) * speed * (0.6 + rnd(i + 30))) % 1, px = W * (1.12 - p * 1.3), py = H * (rnd(i + 60) + 0.12 * Math.sin(t * 2 + i) + p * 0.25) % H, r = M * (0.008 + 0.012 * rnd(i + 7));
      x.save(); x.translate(px, py); x.rotate(t * (1 + rnd(i)) * 2 + i); x.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i))); x.fillStyle = i % 3 ? "#ff7fc0" : "#ffd0e6"; x.beginPath(); x.ellipse(0, 0, r * 1.7, r, 0, 0, TAU); x.fill(); x.restore();
    }
  };
  const rays = (cx: number, cy: number, r0: number, col: string, n = 70, seed = 0) => { x.fillStyle = col; const R = Math.hypot(W, H); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(i + seed) * 0.08, w = 0.004 + rnd(i + seed + 40) * 0.018, q = r0 * (0.85 + rnd(i + seed + 9) * 0.9); x.beginPath(); x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); x.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); x.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); x.fill(); } };
  const word = (s: string, cx: number, cy: number, size: number, col: string, rot = 0, shadow = "#8f7bff", align: CanvasTextAlign = "center") => {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.textAlign = align; x.textBaseline = "middle"; x.lineJoin = "round"; x.font = `italic 900 ${size}px Montserrat, "Hiragino Sans", "Noto Sans JP", sans-serif`;
    x.fillStyle = shadow; x.fillText(s, size * 0.07, size * 0.07); x.lineWidth = size * 0.2; x.strokeStyle = INK; x.strokeText(s, 0, 0); x.fillStyle = col; x.fillText(s, 0, 0); x.restore();
  };
  const fitText = (s: string, size: number, max: number) => { x.font = `italic 900 ${size}px Montserrat, "Hiragino Sans", "Noto Sans JP", sans-serif`; return Math.min(size, (size * max) / x.measureText(s).width); };
  const dots = (cx: number, cy: number, r: number, col: string) => { x.fillStyle = col; const c = M * 0.022; for (let i = -Math.ceil(r / c); i <= r / c; i++) for (let j = -Math.ceil(r / c); j <= r / c; j++) { const d = Math.hypot(i, j) * c; if (d > r) continue; x.beginPath(); x.arc(cx + (i + (j & 1) * 0.5) * c, cy + j * c, c * 0.42 * (1 - d / r), 0, TAU); x.fill(); } };
  const bars = (k: number) => { x.fillStyle = "#000"; const b = H * (tall ? 0.09 : 0.1) * k; x.fillRect(0, 0, W, b); x.fillRect(0, H - b, W, b); };
  const flame = (cx: number, by: number, w: number, h: number, seed: number, a = 1) => { for (const [k, col] of [[1, G(0.55 * a)], [0.62, `rgba(255,255,255,${0.55 * a})`]] as const) { x.fillStyle = col; x.beginPath(); x.moveTo(cx - w * k, by); for (let i = 0; i <= 8; i++) { const u = i / 8, y = by - h * k * (0.35 + 0.65 * Math.sin(u * Math.PI)) * (0.75 + 0.35 * Math.sin(t * 13 + i * 2.1 + seed)); x.lineTo(cx - w * k + 2 * w * k * u, i % 2 ? y : by - (by - y) * 0.55); } x.lineTo(cx + w * k, by); x.fill(); } };

  const kx = W * (tall ? (cast.atk === "q" ? 0.64 : 0.5) : 0.36), A = cast.atk, AC = cast.atkC, K = cast.kingC;
  x.save();

  if (t < S.hill) {
    /* ---- eyes ---- */
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    const o1 = out(seg(t, 0.25, 0.7)), slam = 1 - seg(t, S.hill - 0.12, S.hill), h = H * (tall ? 0.24 : 0.4) * o1 * slam, beat = Math.max(0, ...[0.55, 1.15, 1.7].map(b => (t > b ? Math.exp(-(t - b) * 9) : 0)));
    x.save(); x.translate(W / 2, H / 2); x.rotate(-0.035); x.beginPath(); x.rect(-W, -h / 2, W * 2, h); x.clip();
    x.fillStyle = "#3a0d2e"; x.fillRect(-W, -H, W * 2, H * 2); x.save(); x.translate(-W / 2, -H / 2); rays(W / 2, H / 2, M * 0.3, "rgba(255,60,130,.32)", 60, Math.floor(t * 12)); x.restore();
    const z = (tall ? W / 34 : H / 24) * (1 + 0.05 * beat + t * 0.05), im = art.bodies[`${K}k`]; x.scale(z, z); x.rotate(0.035); x.translate(-50 + Math.sin(t * 60) * 0.12, -EYES.k.y);
    if (im) x.drawImage(im, -10, -10, 120, 120);
    eyes("k", K, "scared", { lx: Math.sin(t * 5) * (t < 1.1 ? 1 : 0.15), ly: 0.1, pupil: 1.6 - 0.9 * seg(t, 0.9, 1.3), open: t > 0.86 && t < 0.94 ? 0.08 : 1 });
    x.fillStyle = "#7cf0ff"; x.strokeStyle = INK; x.lineWidth = 0.7; const sy = lerp(33, 52, inn(seg(t, 1, 2))); x.beginPath(); x.moveTo(62, sy - 3); x.quadraticCurveTo(64.6, sy + 0.6, 62, sy + 1.4); x.quadraticCurveTo(59.4, sy + 0.6, 62, sy - 3); x.fill(); x.stroke();
    x.restore();
    x.fillStyle = G(1); x.save(); x.translate(W / 2, H / 2); x.rotate(-0.035); x.fillRect(-W, -h / 2 - 5, W * 2, 5); x.fillRect(-W, h / 2, W * 2, 5); x.restore();
    x.globalAlpha = seg(t, 1, 1.4); x.fillStyle = "rgba(255,255,255,.8)"; x.textAlign = "center"; x.font = `600 ${Math.max(14, M * 0.03)}px Montserrat, sans-serif`; x.fillText(`${K === "w" ? "White" : "Black"} king. No way out.`, W / 2, H / 2 + h / 2 + M * 0.08); x.globalAlpha = 1;
  } else if (t < S.panels) {
    /* ---- hill ---- */
    const p = seg(t, S.hill, S.panels), z = lerp(1, 1.16, out(p)), mx = W / 2, my = H * (tall ? 0.4 : 0.44), mr = M * (tall ? 0.44 : 0.37), hill = H * (tall ? 0.66 : 0.72);
    x.translate(W / 2, H * 0.55); x.scale(z, z); x.translate(-W / 2, -H * 0.55);
    sky(mx, my, mr);
    x.fillStyle = INK; x.beginPath(); x.moveTo(-W * 0.2, H * 1.2); x.lineTo(-W * 0.2, hill + H * 0.2); x.quadraticCurveTo(W * 0.3, hill + H * 0.02, W * 0.5, hill); x.quadraticCurveTo(W * 0.72, hill + H * 0.02, W * 1.2, hill + H * 0.22); x.lineTo(W * 1.2, H * 1.2); x.fill();
    x.strokeStyle = G(0.9); x.lineWidth = 3; x.beginPath(); x.moveTo(-W * 0.2, hill + H * 0.2); x.quadraticCurveTo(W * 0.3, hill + H * 0.02, W * 0.5, hill); x.quadraticCurveTo(W * 0.72, hill + H * 0.02, W * 1.2, hill + H * 0.22); x.stroke();
    // fallen spears and broken pieces on the slope
    x.strokeStyle = INK; x.lineWidth = M * 0.008; for (const [a, r] of [[0.16, -0.3], [0.24, 0.2], [0.8, 0.35], [0.88, -0.15], [0.71, -0.1]]) { const yy = hill + H * (0.03 + Math.abs(a - 0.5) * 0.28); x.save(); x.translate(W * a, yy); x.rotate(r); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -M * 0.16); x.stroke(); x.fillStyle = INK; x.beginPath(); x.moveTo(-M * 0.014, -M * 0.15); x.lineTo(0, -M * 0.2); x.lineTo(M * 0.014, -M * 0.15); x.fill(); x.restore(); }
    const lit = seg(t, S.hill + 0.95, S.hill + 1.1), h = ph * (A === "p" ? 0.62 : 0.92);
    if (lit) flame(mx, hill + 4, h * 0.36, h * 1.15 * lit, 1, 0.75);
    actor(A, AC, mx, hill + 6, h, { dark: 1 - lit * 0.55, draw: () => { if (lit) eyes(A, AC, "angry", { glow: lit }); } });
    petals(26, 0.32);
    if (art.raven) for (let i = 0; i < 3; i++) drawFrame(x, art.raven, t * 13 + i * 4, W * (1.1 - seg(t, S.hill + 0.2 + i * 0.25, S.panels + 0.6) * 1.35), H * (0.2 + i * 0.07), M * (0.13 - i * 0.025));
    x.restore(); x.save();
    const n = out(seg(t, S.hill + 1.15, S.hill + 1.5)), size = fitText(F.name, M * 0.115, W * 0.86);
    if (n) { x.globalAlpha = n; word(F.kana, W * 0.5 - (1 - n) * W * 0.2, H * (tall ? 0.15 : 0.2), M * 0.06, G(1), -0.04, INK); word(F.name, W * 0.5 + (1 - n) * W * 0.3, H * (tall ? 0.8 : 0.755), size, "#fff", -0.04, `rgb(${F.glow.join(",")})`); x.globalAlpha = n * seg(t, S.hill + 1.6, S.hill + 1.9); x.fillStyle = "rgba(255,255,255,.88)"; x.textAlign = "center"; x.font = `600 ${Math.max(14, M * 0.03)}px Montserrat, sans-serif`; x.fillText(F.line, W / 2, H * (tall ? 0.865 : 0.865)); x.globalAlpha = 1; }
    bars(1);
    if (t < S.hill + 0.15) { x.fillStyle = `rgba(255,255,255,${1 - (t - S.hill) / 0.15})`; x.fillRect(0, 0, W, H); }
  } else if (t < S.strike) {
    /* ---- three manga panels ---- */
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    const quads = tall ? [[[0, 0], [1, 0], [1, 0.27], [0, 0.35]], [[0, 0.365], [1, 0.285], [1, 0.66], [0, 0.72]], [[0, 0.735], [1, 0.675], [1, 1], [0, 1]]] : [[[0, 0], [0.38, 0], [0.29, 1], [0, 1]], [[0.392, 0], [0.7, 0], [0.62, 1], [0.302, 1]], [[0.712, 0], [1, 0], [1, 1], [0.632, 1]]];
    quads.forEach((qd, i) => {
      const e = back(seg(t, S.panels + i * 0.25, S.panels + i * 0.25 + 0.22)); if (t < S.panels + i * 0.25) { return; }
      const off = (1 - e) * (i % 2 ? 1 : -1); x.save(); x.translate(tall ? off * W : 0, tall ? 0 : off * H);
      const cx = (qd.reduce((s, q) => s + q[0], 0) / 4) * W, cy = (qd.reduce((s, q) => s + q[1], 0) / 4) * H;
      const edge = new Path2D(); qd.forEach(([a, b], j) => (j ? edge.lineTo(a * W, b * H) : edge.moveTo(a * W, b * H))); edge.closePath(); x.save(); x.clip(edge);
      x.fillStyle = i === 2 ? "#2b0a26" : i ? G(1) : F.sky[0]; x.fillRect(0, 0, W, H);
      rays(cx, cy, M * 0.16, i === 1 ? "rgba(255,255,255,.55)" : G(0.5), 60, Math.floor(t * 14) + i * 7);
      if (i === 0) dots(cx, cy + M * 0.2, M * 0.42, G(0.45));
      const type = i === 2 ? "k" : A, c = i === 2 ? K : AC, z = (tall ? W / 40 : H / 40) * (i === 1 ? 0.52 : 1) * (1 + (t - S.panels) * 0.06), e2 = EYES[type];
      x.translate(cx, cy); x.scale(z, z); x.translate(-(i === 1 ? 50 : e2.x), -(i === 1 ? 47 : e2.y)); const im = art.bodies[c + type];
      if (im) x.drawImage(im, -10, -10, 120, 120);
      eyes(type, c, i === 2 ? "scared" : "angry", { glow: i === 0 ? 0.9 : 0, lx: i === 2 ? Math.sin(t * 40) * 0.2 : 0, pupil: i === 2 ? 0.7 : 1 });
      x.restore(); x.lineWidth = M * 0.012; x.strokeStyle = INK; x.stroke(edge); x.restore();
    });
  } else if (t < S.crown) {
    /* ---- strike, silence, and the king comes apart ---- */
    const after = t - S.hit, shake = after > 0 && after < 0.5 && A !== "p" ? (0.5 - after) * M * 0.05 : A === "p" && t > S.fall + 0.72 && t < S.fall + 1.1 ? (S.fall + 1.1 - t) * M * 0.07 : 0;
    x.translate(Math.sin(t * 95) * shake, Math.cos(t * 83) * shake * 0.7);
    const mx = W * (tall ? 0.5 : 0.64), my = H * (tall ? 0.34 : 0.4), quiet = seg(t, S.silence, S.silence + 0.3) * (1 - seg(t, S.fall, S.fall + 0.2));
    sky(mx, my, M * 0.33, 0.12 + 0.35 * quiet); plain(gy, (0.5 - seg(t, S.strike, S.crown)) * M * 0.12);
    const s = seg(t, S.strike, S.hit), f = seg(t, S.fall, S.fall + 1.15), ax = W * (tall ? 0.8 : 0.72), base = gy + H * 0.075, ka = 0.12 + 0.88 * (1 - f);
    x.fillStyle = `rgba(0,0,0,${0.45 * ka})`; x.beginPath(); x.ellipse(kx, base + 4, ph * 0.36, ph * 0.055, 0, 0, TAU); x.fill();
    const kingEyes = (o: { ly?: number; lx?: number; open?: number } = {}) => eyes("k", K, "scared", { lx: o.lx ?? 0.6, ly: o.ly ?? 0, open: o.open, pupil: 0.9 });
    const king = (o: Parameters<typeof actor>[5] = {}) => actor("k", K, kx, base, ph, { ...o, draw: () => { kingEyes({ lx: t < S.hit ? (A === "r" || A === "b" ? 0 : 0.8) : 0.1, ly: t < S.hit ? (A === "r" || A === "b" ? -1 : 0) : t > S.fall - 0.5 ? 0.9 : 0.1, open: t > S.silence + 0.55 && t < S.silence + 0.65 ? 0.08 : 1 }); o.draw?.(); } });
    const part = (path: [number, number][], dx: number, dy: number, rot: number, alpha = 1) => { x.save(); x.globalAlpha = alpha; const k = ph / 88; x.translate(kx + dx, base + dy); x.scale(k, k); x.translate(0, -45); x.rotate(rot); x.translate(-50, -45); x.beginPath(); path.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.clip(); const im = art.bodies[`${K}k`]; if (im) x.drawImage(im, -10, -10, 120, 120); kingEyes({ ly: 0.9, lx: 0, open: 1 - f }); x.restore(); };
    const winner = (px: number, h = ph, o: Parameters<typeof actor>[5] = {}, glow = 0.5) => { x.fillStyle = "rgba(0,0,0,.45)"; x.beginPath(); x.ellipse(px, base + 4, h * 0.34, h * 0.05, 0, 0, TAU); x.fill(); actor(A, AC, px, base, h, { ...o, draw: () => eyes(A, AC, "angry", { glow, open: t > S.silence + 0.3 && t < S.fall ? 0.1 : 1 }) }); };
    /** Glowing cracks, drawn in the king's own space so they move with him. */
    const crackLines = (k: number, col: string) => { x.save(); x.strokeStyle = col; x.lineWidth = 1.8; x.lineCap = "round"; x.shadowColor = col; x.shadowBlur = 10; for (const c of [[[50, 26], [45, 38], [55, 47], [46, 60], [54, 74], [47, 90]], [[45, 38], [34, 44]], [[55, 47], [67, 51]], [[46, 60], [36, 68]], [[54, 74], [66, 80]]]) { const m = Math.max(1, Math.ceil(c.length * k)); x.beginPath(); c.slice(0, m).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); } x.restore(); };
    const cracks = (k: number, col: string) => actor("k", K, kx, base, ph, { body: false, draw: () => crackLines(k, col) });

    if (A === "q") {
      const d = io(seg(t, S.strike + 0.12, S.hit)); if (t < S.fall) king();
      if (t < S.hit) { const px = lerp(W * 1.1, -W * 0.02, 0); for (let i = 5; i >= 0; i--) { const q = cl(d - i * 0.05); x.globalAlpha = i ? 0.16 : 1; actor(A, AC, lerp(px, W * (tall ? 0.12 : 0.075), q), base, ph, { rot: -0.22 * Math.sin(q * Math.PI), draw: () => eyes(A, AC, "angry", { glow: 1 }) }); } x.globalAlpha = 1; } else winner(W * (tall ? 0.12 : 0.075), ph, { flip: true });
      // the three cuts
      for (let i = 0; i < 3; i++) { const q = seg(t, S.hit - 0.2 + i * 0.1, S.hit - 0.08 + i * 0.1), fade = 1 - seg(t, S.hit + 0.1 + i * 0.05, S.hit + 0.5); if (!q || !fade) continue; const an = [-0.45, 0.5, -0.1][i], L = M * 1.2 * out(q); x.save(); x.translate(kx, base - ph * 0.55); x.rotate(an); x.fillStyle = G(fade); x.beginPath(); x.ellipse(0, 0, L, M * 0.022 * fade, 0, 0, TAU); x.fill(); x.fillStyle = `rgba(255,255,255,${fade})`; x.beginPath(); x.ellipse(0, 0, L, M * 0.009 * fade, 0, 0, TAU); x.fill(); x.restore(); }
      if (t > S.fall - 0.5) { const q = seg(t, S.fall - 0.4, S.fall); if (t < S.fall) { x.save(); x.translate(kx, base - ph * 0.5); x.rotate(-0.45); x.fillStyle = "#fff"; x.shadowColor = G(1); x.shadowBlur = 18; x.fillRect(-ph * 0.42, -1.6, ph * 0.84 * q, 3.2); x.restore(); } }
      if (t >= S.fall) { const e = inn(f); part([[-20, -20], [120, -20], [120, 12], [-20, 79]], -e * ph * 0.34, e * ph * 0.62, -e * 1.35, 1 - seg(f, 0.8, 1)); part([[120, 12], [120, 120], [-20, 120], [-20, 79]], f * ph * 0.04, 0, e * 0.12, 1 - seg(f, 0.85, 1)); }
    } else if (A === "r") {
      const d = inn(s); if (t < S.hit) { x.fillStyle = `rgba(0,0,0,${0.55 * s})`; x.beginPath(); x.ellipse(kx, base + 6, ph * (0.25 + 0.6 * s), ph * (0.04 + 0.09 * s), 0, 0, TAU); x.fill(); king({ sy: 1 - 0.06 * s }); actor(A, AC, kx, lerp(-H * 0.25, base - ph * 0.72, d), ph * 1.45, { draw: () => eyes(A, AC, "angry", { glow: 1, ly: 1 }) }); for (let i = 0; i < 9; i++) { x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(kx + (rnd(i) - 0.5) * ph * 1.1, lerp(-H * 0.25, base - ph * 2.2, d) - rnd(i + 5) * H * 0.4, 3, H * 0.25 * s); } }
      else {
        const lift = out(seg(t, S.silence + 0.2, S.fall - 0.35)); x.strokeStyle = G(0.9); x.lineWidth = 3; for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.2, r = ph * (0.6 + rnd(i) * 0.7) * out(seg(t, S.hit, S.hit + 0.2)); x.beginPath(); x.moveTo(kx + Math.cos(a) * ph * 0.25, base + Math.sin(a) * ph * 0.06); x.lineTo(kx + Math.cos(a + 0.1) * r * 0.6, base + Math.sin(a) * r * 0.2); x.lineTo(kx + Math.cos(a) * r, base + Math.sin(a) * r * 0.26); x.stroke(); }
        if (t < S.fall) king({ sy: 0.8, sx: 1.1 }); if (t > S.fall - 0.5 && t < S.fall) cracks(seg(t, S.fall - 0.5, S.fall), "#fff");
        if (t >= S.fall) for (let i = 0; i < 54; i++) { const c = i % 6, r = Math.floor(i / 6), tx = 14 + c * 12, ty = 2 + r * 10, q = Math.max(0, (t - S.fall) * 1.5 - (8 - r) * 0.035), vx = (c - 2.5) * ph * 0.2 + (rnd(i) - 0.5) * ph * 0.3; if (q > 1.4) continue; const yy = Math.min(-ph * 0.14 * rnd(i + 2) * q * 4 + q * q * ph * 1.5, ((90 - ty) / 88) * ph * 0.92), k = ph / 88; x.save(); x.translate(kx + (tx - 50 + 6) * k + vx * Math.min(q, 0.8), base - (90 - ty - 5) * k + yy); x.rotate((rnd(i) - 0.5) * q * 5); x.globalAlpha = 1 - seg(q, 1.05, 1.4); x.beginPath(); x.rect(-6.2 * k, -5.2 * k, 12.4 * k, 10.4 * k); x.clip(); x.scale(k, k); x.translate(-tx - 6, -ty - 5); const im = art.bodies[`${K}k`]; if (im) x.drawImage(im, -10, -10, 120, 120); x.restore(); }
        x.globalAlpha = 1; winner(lerp(kx, ax, lift), ph * 1.12, {}, 0.6);
      }
    } else if (A === "b") {
      winner(ax, ph, {}, 1); const w = t < S.hit ? M * 0.012 * s : M * 0.2 * (1 - seg(t, S.hit, S.silence + 0.35)) + M * 0.018 * (1 - seg(t, S.fall, S.fall + 0.6)); if (t < S.fall) king();
      if (w > 0.5) { const g = x.createLinearGradient(kx - w * 1.8, 0, kx + w * 1.8, 0); g.addColorStop(0, G(0)); g.addColorStop(0.5, G(0.85)); g.addColorStop(1, G(0)); x.fillStyle = g; x.fillRect(kx - w * 1.8, 0, w * 3.6, base); x.fillStyle = "rgba(255,255,255,.95)"; x.fillRect(kx - w / 2, 0, w, base); }
      for (let i = 0; i < 3; i++) { const r = ph * (0.5 + i * 0.28) * out(s); x.strokeStyle = G(0.8 * (1 - f)); x.lineWidth = 3; x.beginPath(); x.ellipse(kx, H * 0.1 + i * H * 0.035, r, r * 0.2, 0, 0, TAU); x.stroke(); }
      if (t > S.silence + 0.3 && t < S.fall) cracks(seg(t, S.silence + 0.3, S.fall), "#e9fdff");
      if (t >= S.fall) for (let i = 0; i < 77; i++) { const c = i % 7, r = Math.floor(i / 7), tx = 15 + c * 10, ty = 2 + r * 8, q = Math.max(0, (t - S.fall) * 1.25 - r * 0.045 - rnd(i) * 0.12); const al = 1 - seg(q, 0.25, 0.95); if (al <= 0) continue; const k = ph / 88; x.save(); x.globalAlpha = al; x.translate(kx + (tx - 45) * k + Math.sin(q * 5 + i) * ph * 0.1 * q, base - (90 - ty - 4) * k - q * q * ph * 1.4); x.scale(1 - q * 0.4, 1 - q * 0.4); x.rotate(q * (rnd(i) - 0.5) * 4); x.beginPath(); x.rect(-5.2 * k, -4.2 * k, 10.4 * k, 8.4 * k); x.clip(); x.scale(k, k); x.translate(-tx - 5, -ty - 4); const im = art.bodies[`${K}k`]; if (im) x.drawImage(im, -10, -10, 120, 120); const lit = art.bodies[`${K}k-white`]; if (lit) { x.globalAlpha = al * seg(q, 0, 0.3); x.drawImage(lit, -10, -10, 120, 120); } x.restore(); }
    } else if (A === "n") {
      if (t < S.hit) { king(); const q = s, px = lerp(W * 1.1, kx + ph * 0.45, q), py = base - Math.sin(q * Math.PI * 0.86 + 0.14) * H * 0.5 * (1 - inn(q)); for (let i = 4; i >= 0; i--) { x.globalAlpha = i ? 0.15 : 1; const u = cl(q - i * 0.05); actor(A, AC, i ? lerp(W * 1.1, kx + ph * 0.45, u) : px, i ? base - Math.sin(u * Math.PI * 0.86 + 0.14) * H * 0.5 * (1 - inn(u)) : py, ph * 1.1, { rot: lerp(0.35, -0.35, u), pivot: 0.4, draw: () => eyes(A, AC, "angry", { glow: 1 }) }); } x.globalAlpha = 1; }
      else {
        winner(kx + ph * 0.32, ph * 1.05, {}, 0.7);
        // the king sails across the moon in slow motion, then shatters on landing
        const u = seg(t, S.hit, S.fall + 0.3), fx = lerp(kx, mx + (tall ? 0 : M * 0.18), io(u)), fy = base - Math.sin(u * Math.PI) * (base - my) * 1.15;
        if (u < 1) actor("k", K, fx, fy, ph * lerp(1, 0.72, Math.sin(u * Math.PI)), { rot: u * 7.4, pivot: 0.5, draw: () => kingEyes({ lx: 0, ly: 0 }) });
        else for (let i = 0; i < 26; i++) { const q = t - S.fall - 0.3, a = -Math.PI * rnd(i), v = ph * (1.2 + rnd(i + 3) * 1.8), px = fx + Math.cos(a) * v * q, py = Math.min(base + 6, base - 10 + Math.sin(a) * v * q + ph * 3 * q * q), r = ph * (0.05 + rnd(i + 8) * 0.07); x.save(); x.translate(px, py); x.rotate(q * 9 * (rnd(i) - 0.5)); x.fillStyle = i % 2 ? INK_COLORS[K].fill : INK_COLORS[K].shade; x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.moveTo(-r, r * 0.6); x.lineTo(0, -r); x.lineTo(r, r * 0.4); x.closePath(); x.stroke(); x.fill(); x.restore(); }
      }
    } else {
      // the pawn: tiny, unhurried, and one small tap is enough
      const h = ph * 0.42, walk = seg(t, S.strike, S.hit - 0.1), stop = kx + ph * 0.42, px = t < S.hit ? lerp(W * 0.86, stop, walk) : stop; const hop = t < S.hit - 0.1 ? Math.abs(Math.sin(walk * 22)) * h * 0.1 : 0, poke = t > S.hit - 0.1 && t < S.hit + 0.1 ? -h * 0.12 : 0;
      const fallA = t < S.fall ? Math.sin(seg(t, S.hit, S.silence) * 9) * 0.02 : -inn(seg(t, S.fall, S.fall + 0.72)) * 1.52;
      actor("k", K, kx, base, ph, { rot: fallA, draw: () => { kingEyes({ lx: t < S.hit ? 0.8 : 0.2, ly: t < S.hit ? 0.9 : t > S.fall ? -0.6 : 0.2, open: t > S.fall + 0.75 ? 0.08 : 1 }); if (t > S.silence + 0.2) crackLines(seg(t, S.silence + 0.2, S.fall), "#ffd166"); } });
      actor(A, AC, px + poke, base - hop, h, { rot: hop ? Math.sin(walk * 22) * 0.12 : 0, draw: () => eyes(A, AC, t > S.hit ? "calm" : "angry", { lx: t > S.fall ? 0 : -1, ly: t > S.fall ? 0 : -0.5 }) });
      if (t > S.fall + 0.72) { const q = t - S.fall - 0.72; for (let i = 0; i < 16; i++) { const d = i % 2 ? 1 : -1, r = ph * (0.07 + rnd(i) * 0.08) * (1 - q * 0.9); if (r <= 0) continue; x.fillStyle = INK; x.beginPath(); x.arc(kx - ph * 0.5 + d * q * ph * (0.8 + rnd(i + 3) * 1.6), base - rnd(i + 5) * ph * 0.24 * q * 4, r + 4, 0, TAU); x.fill(); x.fillStyle = "#e5d8ff"; x.beginPath(); x.arc(kx - ph * 0.5 + d * q * ph * (0.8 + rnd(i + 3) * 1.6), base - rnd(i + 5) * ph * 0.24 * q * 4, r, 0, TAU); x.fill(); } }
    }
    if (t > S.silence) petals(30, 0.2, S.silence);
    // glittering ink splinters when he goes
    if (t > S.fall && A !== "p") for (let i = 0; i < 34; i++) { const q = t - S.fall - rnd(i) * 0.25; if (q < 0 || q > 1) continue; const a = rnd(i + 11) * TAU, v = ph * (0.7 + rnd(i + 21) * 1.5); x.fillStyle = i % 3 ? G(1 - q) : `rgba(255,255,255,${1 - q})`; const z = M * 0.008 * (1 - q) + 1; x.fillRect(kx + Math.cos(a) * v * q, base - ph * 0.5 + Math.sin(a) * v * q + q * q * ph * 0.5, z, z); }
    x.restore(); x.save();
    // the impact frame: pure black and white, held for a moment
    if (A !== "p" && after > -0.02 && after < 0.25) {
      const inv = after > 0.1, cy = base - ph * 0.5; x.fillStyle = inv ? "#fff" : "#000"; x.fillRect(0, 0, W, H); rays(kx, cy, ph * 0.55, inv ? "#000" : "#fff", 80, inv ? 30 : 0);
      x.save(); x.filter = "none"; actor("k", K, kx, base, ph, { body: false }); const im = art.bodies[`${K}k-${inv ? "dark" : "white"}`]; if (im) { const k = ph / 88; x.translate(kx, base); x.scale(k, k); x.translate(-50, -90); x.drawImage(im, -10, -10, 120, 120); } x.restore();
      if (A === "q") { x.save(); x.translate(kx, cy); x.rotate(-0.45); x.fillStyle = G(1); x.fillRect(-W, -M * 0.012, W * 2, M * 0.024); x.restore(); }
    }
    const w = seg(t, S.hit, S.hit + 0.09), gone = seg(t, S.hit + 0.55, S.hit + 0.75); if (w && gone < 1) { x.globalAlpha = 1 - gone; const small = A === "p"; word(F.hit, small ? kx + ph * 0.75 : W * (tall ? 0.5 : 0.62), small ? base - ph * 0.62 : H * (tall ? 0.24 : 0.3), (small ? M * 0.06 : fitText(F.hit, M * 0.26, W * 0.8)) * (1.5 - 0.5 * back(w)), "#fff", -0.12, `rgb(${F.glow.join(",")})`); x.globalAlpha = 1; }
    if (A === "p" && t > S.fall + 0.72 && t < S.fall + 1.25) word("ドォォン", W * 0.55, H * (tall ? 0.26 : 0.32), fitText("ドォォン", M * 0.24, W * 0.8) * (1.4 - 0.4 * back(seg(t, S.fall + 0.72, S.fall + 0.82))), "#fff", -0.1, "#ffd166");
    if (t > S.silence + 0.25 && t < S.fall - 0.1 && A !== "n") { x.globalAlpha = Math.min(seg(t, S.silence + 0.25, S.silence + 0.45), 1 - seg(t, S.fall - 0.3, S.fall - 0.1)); x.fillStyle = "#fff"; x.font = `900 ${M * 0.07}px Montserrat, sans-serif`; x.textAlign = "center"; x.fillText(". . .".slice(0, 1 + 2 * Math.floor(seg(t, S.silence + 0.25, S.fall - 0.4) * 3)), W / 2, H * 0.24); x.globalAlpha = 1; }
    bars(1);
  } else if (t < S.crowned) {
    /* ---- the crown falls, and the raven takes it ---- */
    const mx = W * 0.5, my = H * (tall ? 0.36 : 0.4); sky(mx, my, M * 0.35, 0.18); const hz = H * (tall ? 0.62 : 0.64); plain(hz);
    const u = t - S.crown, floor = H * (tall ? 0.76 : 0.8), size = M * 0.24, B: [number, number, number][] = [[0, 0.52, 1], [0.52, 0.86, 0.34], [0.86, 1.04, 0.1]]; let y = floor;
    for (const [a, b, hh] of B) if (u >= a && u < b) y = hh === 1 ? lerp(-H * 0.2, floor, inn((u - a) / (b - a)) * 0.5 + ((u - a) / (b - a)) ** 2 * 0.5) : floor - Math.sin(((u - a) / (b - a)) * Math.PI) * H * hh;
    const wob = u < 1.04 ? u * 9.5 : Math.PI * 3 + Math.sin((u - 1.04) * 16) * 0.16 * Math.exp(-(u - 1.04) * 4), rest = Math.PI * 3 + Math.PI, rot = u < 1.04 ? lerp(0, rest, out(u / 1.04)) : rest + wob - Math.PI * 3;
    const grab = S.raven + 0.62, r = seg(t, S.raven, grab), r2 = seg(t, grab, S.crowned + 0.1);
    if (t < grab) { x.fillStyle = "rgba(0,0,0,.5)"; x.beginPath(); x.ellipse(W / 2, floor + size * 0.24, size * 0.5 * (1 - cl((floor - y) / H)), size * 0.07, 0, 0, TAU); x.fill(); }
    for (const [i, b] of [0.52, 0.86, 1.04].entries()) { const q = seg(u, b, b + 0.5); if (q > 0 && q < 1) { x.strokeStyle = `rgba(255,255,255,${(1 - q) * 0.9})`; x.lineWidth = 4 * (1 - q); x.beginPath(); x.ellipse(W / 2, floor + size * 0.2, size * (0.4 + q * (1.8 - i * 0.4)), size * (0.08 + q * 0.32), 0, 0, TAU); x.stroke(); } }
    let cx = W / 2, cy = y; const rw = M * 0.42;
    if (t > S.raven) { const px = t < grab ? lerp(W * 1.25, W / 2 + rw * 0.06, out(r)) : lerp(W / 2 + rw * 0.06, W * 0.1, inn(r2) * 0.4 + r2 * 0.6), py = t < grab ? lerp(H * 0.12, floor - rw * 0.5, io(r)) : lerp(floor - rw * 0.5, -H * 0.05, io(r2)); if (t >= grab) { cx = px - rw * 0.02; cy = py + rw * 0.42; } crown(cx, cy, size, t >= grab ? Math.sin(t * 9) * 0.12 : rot); if (art.raven) drawFrame(x, art.raven, t * 15, px, py, rw, false, t < grab ? -0.3 * (1 - r) : 0.2); }
    else crown(cx, cy, size, rot);
    petals(22, 0.18, S.silence); if (t > grab) for (let i = 0; i < 9; i++) { const q = seg(t, grab + i * 0.03, grab + 0.9 + i * 0.05); if (!q || q === 1) continue; x.save(); x.translate(W / 2 + (rnd(i) - 0.5) * M * 0.5, floor - M * 0.3 * (1 - q) + Math.sin(q * 9 + i) * 12); x.rotate(Math.sin(q * 7 + i)); x.fillStyle = INK; x.strokeStyle = "#8f7bff"; x.lineWidth = 2; x.globalAlpha = 1 - q; x.beginPath(); x.ellipse(0, 0, M * 0.03, M * 0.008, 0, 0, TAU); x.fill(); x.stroke(); x.restore(); }
    bars(1);
  } else {
    /* ---- the coronation ---- */
    const u = t - S.crowned, mx = W / 2, my = H * (tall ? 0.4 : 0.44), mr = M * (tall ? 0.44 : 0.4), hill = H * (tall ? 0.68 : 0.76), h = ph * (A === "p" ? 0.75 : 1.02), z = lerp(1.14, 1, out(cl(u / 1.6)));
    x.translate(W / 2, H / 2); x.scale(z, z); x.translate(-W / 2, -H / 2); sky(mx, my, mr);
    x.save(); x.translate(mx, my); x.rotate(t * 0.12); x.translate(-mx, -my); x.globalAlpha = seg(u, 0.55, 0.8) * 0.5; rays(mx, my, mr * 1.05, G(0.8), 26, 3); x.restore(); x.globalAlpha = 1;
    x.fillStyle = INK; x.beginPath(); x.moveTo(-W * 0.2, H * 1.2); x.lineTo(-W * 0.2, hill + H * 0.16); x.quadraticCurveTo(W * 0.3, hill + H * 0.02, W * 0.5, hill); x.quadraticCurveTo(W * 0.72, hill + H * 0.02, W * 1.2, hill + H * 0.18); x.lineTo(W * 1.2, H * 1.2); x.fill(); x.strokeStyle = G(0.9); x.lineWidth = 3; x.stroke();
    const land = 0.62, topY = hill - h * ({ p: 0.78, r: 0.87, b: 0.97, n: 0.88, q: 0.97, k: 1 }[A]), sq = u > land ? 1 - 0.08 * Math.exp(-(u - land) * 9) * Math.cos((u - land) * 26) : 1; flame(mx, hill + 4, h * 0.4, h * 1.2, 2, 0.55);
    actor(A, AC, mx, hill + 6, h, { sy: sq, draw: () => eyes(A, AC, u > land ? "calm" : "angry", { glow: 0.35, ly: u < land ? -1 : 0, open: u > land && u < land + 0.12 ? 0.1 : 1 }) });
    const cs = h * 0.34, cx = mx + (A === "n" ? -h * 0.03 : 0), cy = u < land ? lerp(-H * 0.05, topY, inn(cl(u / land))) : topY + (1 - sq) * h; crown(cx, cy, cs, u < land ? Math.sin(u * 9) * 0.25 : -0.06);
    if (art.raven) drawFrame(x, art.raven, t * 13, lerp(W * 0.62, -W * 0.15, cl(u / 1.5)), H * 0.14, M * 0.26);
    if (u > land) { const q = seg(u, land, land + 0.5); x.strokeStyle = `rgba(255,255,255,${1 - q})`; x.lineWidth = 8 * (1 - q); x.beginPath(); x.arc(cx, cy, cs * (0.5 + q * 3), 0, TAU); x.stroke(); }
    petals(34, 0.24); x.restore(); x.save();
    const n = seg(u, land, land + 0.16); if (n) { const s2 = fitText("CHECKMATE", M * 0.175, W * 0.9) * (1.7 - 0.7 * back(n)); word("CHECKMATE", W / 2, H * (tall ? 0.83 : 0.835), s2, "#fff", -0.035, `rgb(${F.glow.join(",")})`); x.globalAlpha = seg(u, land + 0.35, land + 0.6); x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `700 ${Math.max(14, M * 0.034)}px Montserrat, sans-serif`; x.fillText(`${cast.winnerLine} · ${cast.san}`, W / 2, H * (tall ? 0.9 : 0.965)); x.globalAlpha = 1; }
    if (u < 0.12) { x.fillStyle = `rgba(255,255,255,${1 - u / 0.12})`; x.fillRect(0, 0, W, H); }
    const end = seg(t, S.end - 0.45, S.end); if (end) { x.fillStyle = `rgba(0,0,0,${end})`; x.fillRect(0, 0, W, H); }
  }
  x.restore();
};

/** Turns the vector pieces into pictures the canvas can cut up: normal, all ink, and all white. */
const rasterise = async (host: HTMLElement) => {
  const made: Record<string, HTMLImageElement> = {}, urls: string[] = [];
  await Promise.all([...host.querySelectorAll("svg[data-key]")].flatMap(svg => ["", "-dark", "-white"].map(async tint => {
    const node = svg.cloneNode(true) as SVGElement;
    if (tint) node.querySelectorAll("*").forEach(el => { for (const a of ["fill", "stroke"]) if (el.getAttribute(a) && el.getAttribute(a) !== "none") el.setAttribute(a, tint === "-dark" ? INK : "#ffffff"); });
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(node)], { type: "image/svg+xml" })); urls.push(url);
    const im = new Image(); im.src = url; await im.decode(); made[svg.getAttribute("data-key") + tint] = im;
  })));
  return { made, free: () => urls.forEach(u => URL.revokeObjectURL(u)) };
};

interface MateFilmProps { cast: FilmCast; play: (s: FilmSound) => void; onEnd: () => void }

const MateFilm = ({ cast, play, onEnd }: MateFilmProps) => {
  const canvas = useRef<HTMLCanvasElement>(null), host = useRef<HTMLDivElement>(null);
  const [first] = useState(cast);
  const cb = useRef({ play, onEnd });
  cb.current = { play, onEnd };

  useEffect(() => {
    const cv = canvas.current, x = cv?.getContext("2d", { alpha: false });
    if (!cv || !x || !host.current) { cb.current.onEnd(); return; }
    let raf = 0, dead = false, free = () => {}, W = 0, H = 0, dpr = 1;
    const fit = () => { dpr = Math.min(window.devicePixelRatio || 1, lowMemory ? 1.25 : 2); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    fit(); window.addEventListener("resize", fit);
    const cues = [...SOUNDS(first.atk)].sort((a, b) => a[0] - b[0]);
    void Promise.all([rasterise(host.current), loadSheet("raven").catch(() => null)]).then(([r, raven]) => {
      free = r.free; if (dead) { free(); return; }
      const start = performance.now();
      const loop = (now: number) => {
        const t = (now - start) / 1000;
        while (cues.length && cues[0][0] <= t) { const s = cues.shift()!; if (t - s[0] < 0.25) cb.current.play(s[1]); }
        if (t >= S.end) { cb.current.onEnd(); return; }
        x.setTransform(dpr, 0, 0, dpr, 0, 0); film(x, W, H, Math.max(0, t), first, { bodies: r.made, raven }); cv.dataset.t = t.toFixed(2);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }).catch(() => { if (!dead) cb.current.onEnd(); });
    return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener("resize", fit); free(); };
  }, [first]);

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black" role="dialog" aria-label="Checkmate">
      <canvas ref={canvas} className="mate-film block h-full w-full" />
      <div ref={host} className="hidden" aria-hidden="true">
        {([["k", first.kingC], [first.atk, first.atkC]] as [PieceType, Color][]).map(([t, c]) => <svg key={c + t} data-key={c + t} xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 120 120" width="960" height="960"><InkBody t={t} c={c} /></svg>)}
      </div>
      <button type="button" onClick={() => onEnd()} className="arcade-chip absolute right-3 top-3 z-10 font-bold">Skip</button>
    </div>,
    document.body,
  );
};

export default MateFilm;
