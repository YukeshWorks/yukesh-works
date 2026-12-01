import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Wrong-passcode punishment: one giant centipede crawls over the live page and eats it.
// Nothing in the real DOM is changed; "eaten" areas become live digital glitch on a canvas above it,
// so closing the overlay restores the site exactly as it was.
type V = { x: number; y: number };
type Target = { x: number; y: number; w: number; h: number; t: string; color: string; font: string; block: boolean; done: boolean };
type Chip = { x: number; y: number; vx: number; vy: number; a: number; va: number; w: number; h: number; t: string; color: string; font: string; life: number };

const BODY = "#f4ff3a", LEG = "#49d65a", GLOW = "#9dff4a";
const CELL = 24, MAX_TIME = 32;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// Every visible word and visual element on screen becomes something the creature can eat.
const harvest = (W: number, H: number, skip: Element | null): Target[] => {
  const out: Target[] = [];
  const inView = (r: DOMRect) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < H && r.left < W;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n && out.length < 1400; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || skip?.contains(el) || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.opacity === "0") continue;
    const text = n.textContent ?? "";
    for (const m of text.matchAll(/\S+/g)) {
      range.setStart(n, m.index!); range.setEnd(n, m.index! + m[0].length);
      const r = range.getBoundingClientRect();
      if (inView(r)) out.push({ x: r.left, y: r.top, w: r.width, h: r.height, t: m[0], color: cs.color, font: `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, block: false, done: false });
    }
  }
  document.querySelectorAll("img,video,svg,canvas,button,input,textarea,[class*='glass'],[class*='card']").forEach(el => {
    if (skip?.contains(el)) return;
    const r = el.getBoundingClientRect();
    if (inView(r) && r.width > 10 && r.width < W * 0.9) out.push({ x: r.left, y: r.top, w: r.width, h: r.height, t: "", color: "", font: "", block: true, done: false });
  });
  return out;
};

const CrawlerOverlay = ({ onRetry }: { onRetry: () => void }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [destroyed, setDestroyed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // thin lines stay crisp; 2x would double the fill cost
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.max(0.9, Math.min(1.8, Math.min(W, H) / 400));

    // Glitch texture, rebuilt every frame at low resolution for chunky pixels.
    const GQ = 4, gw = Math.ceil(W / GQ), gh = Math.ceil(H / GQ);
    const glitch = document.createElement("canvas"); glitch.width = gw; glitch.height = gh;
    const g = glitch.getContext("2d")!;
    const GLITCH = ["#ff1f66", "#00f0ff", "#9dff4a", "#7a4dff", "#ffffff", "#f4ff3a"];
    const paintGlitch = () => {
      g.fillStyle = "#04030a"; g.fillRect(0, 0, gw, gh);
      // Torn horizontal bands of colour, like a broken signal.
      for (let i = 0; i < 26; i++) {
        const y = Math.random() * gh, bh = rand(1, 6), x = rand(-gw * 0.3, gw), bw = rand(8, gw * 0.7);
        g.globalAlpha = rand(0.25, 0.9); g.fillStyle = GLITCH[(Math.random() * GLITCH.length) | 0]; g.fillRect(x, y, bw, bh);
      }
      // Dead-pixel blocks and static.
      for (let i = 0; i < 90; i++) {
        g.globalAlpha = rand(0.2, 1); g.fillStyle = GLITCH[(Math.random() * GLITCH.length) | 0];
        g.fillRect(Math.random() * gw, Math.random() * gh, rand(1, 4), rand(1, 3));
      }
      // Scanlines.
      g.globalAlpha = 0.35; g.fillStyle = "#000";
      for (let y = (frameNo & 1); y < gh; y += 2) g.fillRect(0, y, gw, 1);
      g.globalAlpha = 1;
    };
    // Composite: glitch shown only where the mask (damage) has been eaten.
    const HQ = 2, hw = Math.ceil(W / HQ), hh = Math.ceil(H / HQ);
    const comp = document.createElement("canvas"); comp.width = hw; comp.height = hh;
    const cc = comp.getContext("2d")!;
    let frameNo = 0;

    // Damage layer: a mask of everything eaten so far.
    const dmg = document.createElement("canvas");
    dmg.width = hw; dmg.height = hh;
    const d = dmg.getContext("2d")!; d.setTransform(1 / HQ, 0, 0, 1 / HQ, 0, 0); d.fillStyle = "#000";
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    const eaten = new Uint8Array(cols * rows);
    let left = cols * rows;
    const mark = (x0: number, y0: number, x1: number, y1: number) => {
      for (let cy = Math.max(0, Math.floor(y0 / CELL)); cy <= Math.min(rows - 1, Math.floor(y1 / CELL)); cy++)
        for (let cx = Math.max(0, Math.floor(x0 / CELL)); cx <= Math.min(cols - 1, Math.floor(x1 / CELL)); cx++) {
          const cxm = (cx + 0.5) * CELL, cym = (cy + 0.5) * CELL;
          if (cxm >= x0 && cxm <= x1 && cym >= y0 && cym <= y1 && !eaten[cy * cols + cx]) { eaten[cy * cols + cx] = 1; left--; }
        }
    };
    const bite = (x: number, y: number, r: number) => {
      d.beginPath(); d.arc(x, y, r, 0, 7); d.fill();
      mark(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7);
    };

    const targets = harvest(W, H, rootRef.current);
    let chips: Chip[] = [];
    const eat = (t: Target, accent: string) => {
      t.done = true;
      d.fillRect(t.x - 2, t.y - 2, t.w + 4, t.h + 4);
      mark(t.x, t.y, t.x + t.w, t.y + t.h);
      if (t.block) {
        // Rip blocks into shards.
        const n = Math.min(8, 2 + Math.floor((t.w * t.h) / 4000));
        for (let i = 0; i < n; i++) chips.push({ x: t.x + rand(0, t.w), y: t.y + rand(0, t.h), vx: rand(-260, 260), vy: rand(-300, 60), a: 0, va: rand(-6, 6), w: rand(10, Math.min(70, t.w)), h: rand(8, Math.min(50, t.h)), t: "", color: accent, font: "", life: 4 });
      } else if (Math.random() < 0.6) {
        chips.push({ x: t.x + t.w / 2, y: t.y + t.h / 2, vx: rand(-220, 220), vy: rand(-320, 40), a: 0, va: rand(-5, 5), w: t.w, h: t.h, t: t.t, color: accent, font: t.font, life: 4 });
      }
    };

    // Phones get one centipede; wide screens get a pack of three with extra detail.
    const desktop = W >= 900;
    const SEG = desktop ? 34 : 26, gap = 19 * scale, reach = 150 * scale, mouth = 46 * scale;
    const PALETTES = [
      { body: BODY, leg: LEG, glow: GLOW, accent: "#f4ff3a" },
      { body: "#ffd8cc", leg: "#ff3a1e", glow: "#ff2a10", accent: "#ff2d20" },
      { body: "#a6ff1e", leg: "#5cc8e0", glow: "#38d0ff", accent: "#ff1f66" },
    ];
    type Kind = "centipede" | "spider" | "beetle";
    const KINDS: Kind[] = ["centipede", "spider", "beetle"];
    type Creature = { kind: Kind; head: { x: number; y: number; a: number }; spine: V[]; feet: { p: V; from: V; to: V; t: number }[]; pal: typeof PALETTES[number]; goal: V; phase: number };
    const starts = [{ x: -60, y: H * 0.35, a: 0 }, { x: W + 60, y: H * 0.7, a: Math.PI }, { x: W * 0.5, y: H + 60, a: -Math.PI / 2 }];
    const creatures: Creature[] = starts.slice(0, desktop ? 3 : 1).map((h, n) => ({
      head: { ...h },
      spine: Array.from({ length: SEG }, (_, i) => ({ x: h.x - Math.cos(h.a) * i * gap, y: h.y - Math.sin(h.a) * i * gap })),
      feet: Array.from({ length: SEG * 2 }, () => ({ p: { x: h.x, y: h.y }, from: { x: h.x, y: h.y }, to: { x: h.x, y: h.y }, t: 1 })),
      kind: KINDS[n], pal: PALETTES[n], goal: { x: W / 2, y: H / 2 }, phase: n * 2.1,
    }));
    const pointer = { x: 0, y: 0, at: -1e9 };

    const box = (x: number, y: number, a: number, w: number, h: number, stroke: string, fill?: string) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(-w / 2, -h / 2, w, h); }
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.restore();
    };
    // Foot planting: a foot stays put until its ideal spot drifts too far, then swings forward smoothly.
    const ease = (t: number) => t * t * (3 - 2 * t);
    const stepFoot = (c: Creature, i: number, root: V, ang: number, len: number, dt: number, rate = 8) => {
      const f = c.feet[i], head = c.head;
      const ideal = { x: root.x + Math.cos(ang) * len, y: root.y + Math.sin(ang) * len };
      if (f.t >= 1 && Math.hypot(ideal.x - f.p.x, ideal.y - f.p.y) > len * 0.45) {
        f.from = { ...f.p }; f.to = { x: ideal.x + Math.cos(head.a) * len * 0.35, y: ideal.y + Math.sin(head.a) * len * 0.35 }; f.t = 0;
      }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * rate); const e = ease(f.t); f.p = { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e }; }
      return f.p;
    };
    const dot = (q: V, r: number) => { ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill(); };

    // Spider: fuzzy dashed red legs, two tiny square body plates, slow-turning ghost squares.
    const drawSpider = (c: Creature, dt: number) => {
      const { head, pal } = c, len = 100 * scale;
      ctx.save(); ctx.shadowBlur = 0;
      for (let n = 0; n < 4; n++) {
        const r = (70 + n * 12) * scale, ga = head.a + time * (0.25 + n * 0.08) + n * 1.3;
        ctx.globalAlpha = (1 - fade) * 0.22; ctx.fillStyle = "rgba(30,6,10,0.5)"; ctx.strokeStyle = "#d8c8cc"; ctx.lineWidth = 1;
        ctx.save(); ctx.translate(head.x + Math.cos(ga) * 34 * scale, head.y + Math.sin(ga) * 34 * scale); ctx.rotate(ga);
        ctx.fillRect(-r / 2, -r / 2, r, r); ctx.strokeRect(-r / 2, -r / 2, r, r); ctx.restore();
      }
      ctx.restore();
      ctx.globalAlpha = 1 - fade;
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1, k = (i % 4) / 3;
        const ang = head.a + side * (0.45 + k * 2.15);
        const root = { x: head.x + Math.cos(ang) * 8 * scale, y: head.y + Math.sin(ang) * 8 * scale };
        const foot = stepFoot(c, i, root, ang, len * (0.85 + Math.sin(k * 3) * 0.15), dt, 10);
        const dx = foot.x - root.x, dy = foot.y - root.y, bend = side * (k < 0.5 ? 1 : -1);
        const knee = { x: root.x + dx * 0.5 - dy * 0.45 * bend, y: root.y + dy * 0.5 + dx * 0.45 * bend };
        ctx.setLineDash([4 * scale, 3 * scale]); ctx.strokeStyle = pal.leg;
        [0, 1.6, -1.6].forEach((o, j) => {
          ctx.globalAlpha = (1 - fade) * (j ? 0.45 : 0.95); ctx.lineWidth = (j ? 1.2 : 2.2) * scale;
          ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.quadraticCurveTo(knee.x + o * scale, knee.y - o * scale, foot.x, foot.y); ctx.stroke();
        });
        ctx.setLineDash([]); ctx.globalAlpha = 1 - fade; ctx.fillStyle = "#ffb8a0"; dot(foot, 1.8 * scale);
      }
      const ca = Math.cos(head.a), sa = Math.sin(head.a);
      box(head.x - ca * 9 * scale, head.y - sa * 9 * scale, head.a + 0.785, 17 * scale, 17 * scale, pal.body, "rgba(60,8,8,0.8)");
      box(head.x + ca * 9 * scale, head.y + sa * 9 * scale, head.a + 0.785, 13 * scale, 13 * scale, pal.body, "rgba(60,8,8,0.8)");
      box(head.x - ca * 9 * scale, head.y - sa * 9 * scale, head.a + 0.785, 7 * scale, 7 * scale, pal.leg, pal.leg);
      ctx.fillStyle = "#ff2d20"; dot({ x: head.x + ca * 9 * scale, y: head.y + sa * 9 * scale }, 2.6 * scale);
    };

    // Beetle: chunky grid-panel body with lime lights, long cyan legs with knee rings.
    const drawBeetle = (c: Creature, dt: number) => {
      const { head, pal } = c, len = 120 * scale, ca = Math.cos(head.a), sa = Math.sin(head.a);
      const bw = 70 * scale, bh = 48 * scale;
      for (let i = 0; i < 12; i++) {
        const side = i < 6 ? -1 : 1, k = (i % 6) / 5;
        const ang = head.a + side * (0.55 + k * 2.0);
        const along = (0.5 - k) * bw * 0.8, out = side * bh * 0.45;
        const root = { x: head.x + ca * along - sa * out, y: head.y + sa * along + ca * out };
        const foot = stepFoot(c, i, root, ang, len * (0.8 + (i % 2) * 0.3), dt, 7);
        const dx = foot.x - root.x, dy = foot.y - root.y;
        const knee = { x: root.x + dx * 0.4 - dy * 0.3 * side, y: root.y + dy * 0.4 + dx * 0.3 * side };
        const ankle = { x: root.x + dx * 0.78 - dy * 0.08 * side, y: root.y + dy * 0.78 + dx * 0.08 * side };
        ctx.strokeStyle = pal.leg; ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.lineTo(knee.x, knee.y); ctx.lineTo(ankle.x, ankle.y); ctx.lineTo(foot.x, foot.y);
        ctx.globalAlpha = (1 - fade) * 0.22; ctx.lineWidth = 4.5 * scale; ctx.strokeStyle = pal.glow; ctx.stroke();
        ctx.globalAlpha = 1 - fade; ctx.lineWidth = Math.max(1, 1.3 * scale); ctx.strokeStyle = pal.leg; ctx.stroke();
        ctx.fillStyle = "#d8f6ff"; [knee, ankle, foot].forEach(q => dot(q, 2 * scale));
        ctx.globalAlpha = (1 - fade) * 0.4; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(knee.x, knee.y, 10 * scale, 0, 7); ctx.stroke(); ctx.globalAlpha = 1 - fade;
      }
      ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(head.a);
      ctx.fillStyle = "rgba(6,8,4,0.92)"; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeStyle = "#5cc8e0"; ctx.lineWidth = 1.2; ctx.strokeRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8);
      // Grid panels.
      const cells: [number, number, number, number, string][] = [
        [-0.5, -0.5, 0.42, 0.5, pal.body], [-0.08, -0.5, 0.3, 0.5, "#0f1a06"], [-0.5, 0, 0.25, 0.5, "#0f1a06"],
        [-0.25, 0, 0.47, 0.5, pal.body], [0.22, -0.5, 0.28, 1, "#1a0a14"],
      ];
      cells.forEach(([x, y, w, h, col]) => { ctx.fillStyle = col; ctx.fillRect(x * bw, y * bh, w * bw, h * bh); ctx.strokeStyle = "#2a3a10"; ctx.lineWidth = 1.5; ctx.strokeRect(x * bw, y * bh, w * bw, h * bh); });
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = pal.body; for (let j = 0; j < 4; j++) dot({ x: bw * 0.36, y: (-0.36 + j * 0.24) * bh }, 3.2 * scale);
      ctx.restore();
    };

    const leg = (c: Creature, i: number, root: V, ang: number, len: number, side: number, dt: number) => {
      const f = c.feet[i], head = c.head;
      const ideal = { x: root.x + Math.cos(ang) * len, y: root.y + Math.sin(ang) * len };
      if (f.t >= 1 && Math.hypot(ideal.x - f.p.x, ideal.y - f.p.y) > len * 0.5) {
        f.from = { ...f.p }; f.to = { x: ideal.x + Math.cos(head.a) * len * 0.35, y: ideal.y + Math.sin(head.a) * len * 0.35 }; f.t = 0;
      }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * 8); f.p = { x: f.from.x + (f.to.x - f.from.x) * f.t, y: f.from.y + (f.to.y - f.from.y) * f.t }; }
      // Long, thin, multi-jointed leg: root -> hip -> knee -> foot, dots at every joint.
      const dx = f.p.x - root.x, dy = f.p.y - root.y;
      const hip = { x: root.x + dx * 0.22 - dy * 0.28 * side, y: root.y + dy * 0.22 + dx * 0.28 * side };
      const knee = { x: root.x + dx * 0.62 - dy * 0.22 * side, y: root.y + dy * 0.62 + dx * 0.22 * side };
      ctx.strokeStyle = c.pal.leg; ctx.lineWidth = Math.max(1, 1.1 * scale); ctx.globalAlpha *= 0.85;
      ctx.beginPath(); ctx.moveTo(root.x, root.y); ctx.lineTo(hip.x, hip.y); ctx.lineTo(knee.x, knee.y); ctx.lineTo(f.p.x, f.p.y);
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.22; ctx.lineWidth = 4 * scale; ctx.strokeStyle = c.pal.glow; ctx.stroke();
      ctx.globalAlpha = ga; ctx.lineWidth = Math.max(1, 1.1 * scale); ctx.strokeStyle = c.pal.leg; ctx.stroke();
      if (desktop) {
        // Claw at the foot.
        const fa = Math.atan2(dy, dx);
        ctx.beginPath(); ctx.moveTo(f.p.x, f.p.y); ctx.lineTo(f.p.x + Math.cos(fa + side * 0.9) * 7 * scale, f.p.y + Math.sin(fa + side * 0.9) * 7 * scale); ctx.stroke();
      }
      ctx.fillStyle = "#e8ffe0";
      [hip, knee, f.p].forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, 1.8 * scale, 0, 7); ctx.fill(); });
      // Faint wireframe plates riding on some legs, like the reference.
      if (i % (desktop ? 2 : 3) === 0) {
        ctx.globalAlpha *= 0.4; ctx.strokeStyle = "#a9b8a0"; ctx.lineWidth = 0.8;
        const ka = Math.atan2(f.p.y - knee.y, f.p.x - knee.x), mx = (knee.x + f.p.x) / 2, my = (knee.y + f.p.y) / 2;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(ka); ctx.strokeRect(-9 * scale, -7 * scale, 18 * scale, 14 * scale);
        if (desktop) { ctx.beginPath(); ctx.moveTo(-9 * scale, -7 * scale); ctx.lineTo(9 * scale, 7 * scale); ctx.stroke(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1 - fade;
    };

    // Next meal: the nearest uneaten word/element (not already chased by a packmate),
    // then the nearest untouched patch of screen.
    const pickGoal = (c: Creature): V => {
      const head = c.head, others = creatures.filter(o => o !== c);
      const taken = (x: number, y: number) => others.some(o => Math.hypot(o.goal.x - x, o.goal.y - y) < 160 * scale);
      let best: V | null = null, bd = Infinity;
      for (const t of targets) if (!t.done) {
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2, dd = (cx - head.x) ** 2 + (cy - head.y) ** 2;
        if (dd < bd && !taken(cx, cy)) { bd = dd; best = { x: cx, y: cy }; }
      }
      if (best) return best;
      for (let i = 0; i < eaten.length; i++) if (!eaten[i]) {
        const cx = (i % cols + 0.5) * CELL, cy = (Math.floor(i / cols) + 0.5) * CELL, dd = (cx - head.x) ** 2 + (cy - head.y) ** 2;
        if (dd < bd && (others.length === 0 || !taken(cx, cy) || bd === Infinity)) { bd = dd; best = { x: cx, y: cy }; }
      }
      return best ?? { x: W / 2, y: H / 2 };
    };


    const startAt = performance.now();
    let raf = 0, last = performance.now(), time = 0, shake = 0, over = false, fade = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; time += dt;
      const following = now - pointer.at < 1200;
      const speed = (calm ? 0 : 240 + time * 9) * scale;
      creatures.forEach((c, n) => {
        const head = c.head;
        c.goal = following && n === 0 ? pointer : pickGoal(c);
        const want = Math.atan2(c.goal.y - head.y, c.goal.x - head.x);
        head.a += Math.atan2(Math.sin(want - head.a), Math.cos(want - head.a)) * Math.min(1, dt * 3.5);
        const sp = speed * (c.kind === "spider" ? 1.15 : c.kind === "beetle" ? 0.85 : 1) * (over ? 3 : 1);
        head.x += Math.cos(head.a) * sp * dt; head.y += Math.sin(head.a) * sp * dt;
        if (!calm && !over) {
          bite(head.x + Math.cos(head.a) * 10, head.y + Math.sin(head.a) * 10, mouth);
          for (const t of targets) if (!t.done && Math.hypot(t.x + t.w / 2 - head.x, t.y + t.h / 2 - head.y) < mouth + Math.min(t.w, t.h) / 2 + 8) { eat(t, c.pal.accent); shake = Math.min(6, shake + (t.block ? 4 : 0.6)); }
        }
      });
      if (!over && (left / eaten.length < 0.015 || (now - startAt) / 1000 > MAX_TIME || calm)) { over = true; d.fillRect(0, 0, W, H); setDestroyed(true); }
      if (over) fade = Math.min(1, fade + dt * 0.8);


      ctx.save();
      shake *= 0.9;
      ctx.clearRect(0, 0, W, H);
      ctx.translate(rand(-shake, shake), rand(-shake, shake));
      frameNo++;
      if (frameNo % 2 === 0) paintGlitch();
      cc.globalCompositeOperation = "source-over"; cc.clearRect(0, 0, hw, hh);
      cc.imageSmoothingEnabled = false;
      // RGB-split: draw the texture twice, slightly offset.
      const jx = rand(-6, 6);
      cc.drawImage(glitch, 0, 0, gw, gh, jx / HQ, 0, hw, hh);
      cc.globalAlpha = 0.5; cc.drawImage(glitch, 0, 0, gw, gh, -jx * 1.5 / HQ, rand(-1, 1), hw, hh); cc.globalAlpha = 1;
      cc.globalCompositeOperation = "destination-in"; cc.drawImage(dmg, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(comp, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true;

      // Debris falls off the screen.
      if (chips.length > 140) chips = chips.slice(-140);
      chips = chips.filter(c => (c.life -= dt) > 0 && c.y < H + 80);
      let lastFont = "";
      for (const c of chips) {
        c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        if (c.t && c.font !== lastFont) { ctx.font = c.font; lastFont = c.font; } // set before save so restore keeps it
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
        if (c.t) {
          // Torn word in an outlined tag, like the reference.
          ctx.fillStyle = "rgba(4,3,10,0.85)"; ctx.fillRect(-c.w / 2 - 4, -c.h / 2 - 2, c.w + 8, c.h + 4);
          ctx.strokeStyle = c.color; ctx.lineWidth = 1; ctx.strokeRect(-c.w / 2 - 4, -c.h / 2 - 2, c.w + 8, c.h + 4);
          ctx.fillStyle = c.color; ctx.textBaseline = "middle"; ctx.fillText(c.t, -c.w / 2, 0);
        }
        else { ctx.fillStyle = "rgba(10,12,4,0.9)"; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); ctx.strokeStyle = c.color; ctx.lineWidth = 1.2; ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h); }
        ctx.restore();
      }

      // Creatures (they fade out once the site is gone).
      for (const c of creatures) {
        const { head, spine, pal } = c;
        ctx.globalAlpha = 1 - fade;
        // Highlight bars on the words it is about to eat.
        if (!over) for (const t of targets) if (!t.done && !t.block && Math.hypot(t.x + t.w / 2 - head.x, t.y + t.h / 2 - head.y) < mouth * 2.3) {
          ctx.fillStyle = pal.accent; ctx.globalAlpha = (1 - fade) * 0.9; ctx.fillRect(t.x - 1, t.y + t.h * 0.1, t.w + 2, t.h * 0.8); ctx.globalAlpha = 1 - fade;
        }
        // No shadowBlur: it re-blurs every stroke. Glow comes from a wide faint underlay on the legs instead.
        ctx.shadowBlur = 0; ctx.lineCap = "round";
        if (c.kind !== "centipede") { if (c.kind === "spider") drawSpider(c, dt); else drawBeetle(c, dt); continue; }
        spine[0] = { x: head.x, y: head.y };
        for (let i = 1; i < SEG; i++) {
          const p = spine[i - 1], q = spine[i], a = Math.atan2(q.y - p.y, q.x - p.x);
          spine[i] = { x: p.x + Math.cos(a) * gap, y: p.y + Math.sin(a) * gap };
        }
        for (let i = SEG - 1; i >= 0; i--) {
          const p = spine[i], prev = spine[i - 1] ?? { x: p.x + Math.cos(head.a), y: p.y + Math.sin(head.a) };
          const a = Math.atan2(prev.y - p.y, prev.x - p.x), k = 1 - Math.abs(i / SEG - 0.35) * 0.9;
          if (i > 0) [-1, 1].forEach((side, j) => leg(c, i * 2 + j, p, a + side * (1.45 + (i / SEG) * 0.7), reach * (0.55 + k * 0.45), side, dt));
          // Thin body: a chain of square plates with dark inner frames.
          const sz = 19 * scale * (0.75 + k * 0.35);
          box(p.x, p.y, a, sz, sz, "#2b2a05", pal.body);
          box(p.x, p.y, a, sz * 0.66, sz * 0.66, "#3a3806");
          box(p.x, p.y, a, sz * 0.36, sz * 0.36, "#3a3806", i % 4 === 0 ? "#3a3806" : undefined);
          if (desktop && i > 0) {
            // Spiracles on each plate and a joint ring linking to the next one.
            const ca = Math.cos(a), sa = Math.sin(a);
            ctx.fillStyle = "#3a3806";
            [-1, 1].forEach(sd => { ctx.beginPath(); ctx.arc(p.x - sa * sd * sz * 0.33, p.y + ca * sd * sz * 0.33, 1.3 * scale, 0, 7); ctx.fill(); });
            ctx.strokeStyle = pal.body; ctx.lineWidth = 1; ctx.globalAlpha = (1 - fade) * 0.6;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(prev.x, prev.y); ctx.stroke();
            ctx.globalAlpha = 1 - fade;
          }
        }
        // Tail: two trailing hooks.
        const tail = spine[SEG - 1], tb = spine[SEG - 2], ta = Math.atan2(tail.y - tb.y, tail.x - tb.x);
        ctx.strokeStyle = pal.body; ctx.lineWidth = 1.6 * scale;
        [-1, 1].forEach(sd => { ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.quadraticCurveTo(tail.x + Math.cos(ta + sd * 0.4) * 22 * scale, tail.y + Math.sin(ta + sd * 0.4) * 22 * scale, tail.x + Math.cos(ta + sd * 0.15) * 40 * scale, tail.y + Math.sin(ta + sd * 0.15) * 40 * scale); ctx.stroke(); });
        // Head: armoured plate, mandibles snapping, antennae.
        const ca = Math.cos(head.a), sa = Math.sin(head.a), snap = Math.sin(time * 18 + c.phase) * 0.35;
        box(head.x, head.y, head.a, 18 * scale, 18 * scale, "#2b2a05", pal.body);
        box(head.x, head.y, head.a, 10 * scale, 10 * scale, "#3a3806");
        [-1, 1].forEach(s => {
          const bx = head.x + ca * 14 * scale - sa * s * 9 * scale, by = head.y + sa * 14 * scale + ca * s * 9 * scale;
          const ma = head.a - s * (0.5 + snap);
          ctx.strokeStyle = pal.body; ctx.lineWidth = 2 * scale;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(head.a + s * 0.4) * 18 * scale, by + Math.sin(head.a + s * 0.4) * 18 * scale, bx + Math.cos(ma) * 26 * scale, by + Math.sin(ma) * 26 * scale); ctx.stroke();
          const aa = head.a + s * (0.45 + Math.sin(time * 6 + s + c.phase) * 0.15);
          ctx.strokeStyle = pal.leg; ctx.lineWidth = 1 * scale;
          const tip = { x: bx + Math.cos(aa + s * 0.5) * 130 * scale, y: by + Math.sin(aa + s * 0.5) * 130 * scale };
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + Math.cos(aa) * 70 * scale, by + Math.sin(aa) * 70 * scale, tip.x, tip.y); ctx.stroke();
          if (desktop) { ctx.fillStyle = "#e8ffe0"; ctx.beginPath(); ctx.arc(tip.x, tip.y, 1.8 * scale, 0, 7); ctx.fill(); }
          ctx.fillStyle = "#ff2d20"; ctx.beginPath(); ctx.arc(head.x + ca * 6 * scale - sa * s * 8 * scale, head.y + sa * 6 * scale + ca * s * 8 * scale, 3 * scale, 0, 7); ctx.fill();
        });
      }
      ctx.restore();

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const move = (e: PointerEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onRetry(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onRetry]);

  return createPortal(
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="Wrong passcode" className="fixed inset-0 z-[10000]" >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none" />
      {destroyed && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ animation: "pageFadeIn 0.6s ease-out 0.4s both" }}>
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-red-500/30 bg-black/85 px-8 py-7 backdrop-blur-sm">
          <p className="font-display text-xs uppercase tracking-[0.3em] text-red-500">Wrong passcode</p>
          <p className="text-[11px] tracking-widest text-white/40">Signal lost. The site was eaten.</p>
          <button autoFocus onClick={onRetry}
            className="mt-2 rounded-xl border border-red-500/50 bg-red-600/15 px-6 py-2.5 font-display text-xs uppercase tracking-[0.2em] text-red-400 transition-transform hover:scale-105 active:scale-95">
            Rebuild &amp; Try Again
          </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

export default CrawlerOverlay;
