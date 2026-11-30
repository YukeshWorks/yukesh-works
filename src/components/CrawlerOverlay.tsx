import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// Full-screen "wrong passcode" scene: procedural creatures crawl over an article and rip out its words.
type V = { x: number; y: number };
type Word = { t: string; x: number; y: number; w: number; link: boolean; head: boolean; eaten: number; mark: number };
type Chip = { t: string; x: number; y: number; vx: number; vy: number; a: number; va: number; w: number; c: string; life: number };
type Kind = "spider" | "centipede" | "beetle";
type Species = { kind: Kind; leg: string; body: string; accents: string[]; link: string };

const SPECIES: Species[] = [
  { kind: "spider", leg: "#ff4a24", body: "#ffd2c4", accents: ["#ff2d20", "#ff8a1e", "#ffe14a"], link: "#c56bd6" },
  { kind: "centipede", leg: "#49d65a", body: "#f4ff3a", accents: ["#4dff5a", "#e8ff3a", "#ffb27a"], link: "#d9818a" },
  { kind: "beetle", leg: "#3448ff", body: "#35e6ff", accents: ["#2a6bff", "#7a4dff", "#46c8ff"], link: "#9a9be8" },
  { kind: "centipede", leg: "#4450d8", body: "#f6f23c", accents: ["#2447ff", "#f6f23c", "#8d86ff"], link: "#8f8cf0" },
  { kind: "beetle", leg: "#58c8e0", body: "#a6ff1e", accents: ["#a6ff1e", "#ff1f66", "#2fd8ff"], link: "#e0708f" },
];

const ARTICLE = [
  "# Access Denied",
  "The *vault* did not recognise that code. Dormant *crawlers* living between the lines of this page have woken up to inspect the visitor.",
  "Each crawler reads with its legs. It tests a word, pulls it loose from the sentence and carries the fragment away through the dark.",
  "# Behaviour",
  "Crawlers are drawn to *movement* and will follow your finger or cursor across the page. Left alone, they wander and feed on long words, *links* and headings.",
  "A disturbed colony can strip an article in minutes, leaving *gaps* where the sentences used to be. Lost words slowly grow back once the creature has moved on.",
  "# Classification",
  "The *spinner* form moves on eight curved limbs. The *segmented* form bends its long body like a chain. The *carrier* form hoards bright fragments around its shell.",
  "None of them guard real secrets. This lock is a playful *Easter egg* inside the YukeshWorks portfolio, built for curious people who enjoy pressing buttons.",
  "# Escape",
  "Press *Try Again* to calm the colony and return to the keypad. Enter the correct demo code and the crawlers will never notice you were here.",
];

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const CrawlerOverlay = ({ onRetry }: { onRetry: () => void }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, size = 14, scale = 1;
    let words: Word[] = [];
    let chips: Chip[] = [];
    let docH = 0;
    const font = (w: Word) => `${w.head ? "700 " : ""}${w.head ? size * 1.15 : size}px Arial, Helvetica, sans-serif`;

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = W < 640 ? 13 : 16;
      scale = Math.max(0.65, Math.min(1.25, Math.min(W, H) / 600));
      const colW = Math.min(W - 32, 760), left = (W - colW) / 2;
      words = []; chips = [];
      let y = 40;
      // Repeat the article until it fills the screen plus some scroll room.
      while (y < H * 1.6) {
        for (const block of ARTICLE) {
          const head = block.startsWith("# ");
          let x = left, linking = false;
          if (head) y += size;
          for (let raw of block.replace(/^# /, "").split(" ")) {
            if (raw.startsWith("*")) linking = true;
            const link = linking;
            if (/\*[.,]?$/.test(raw)) linking = false;
            raw = raw.replace(/\*/g, "");
            const w: Word = { t: raw, x, y, w: 0, link, head, eaten: 0, mark: 0 };
            ctx.font = font(w);
            w.w = ctx.measureText(raw).width;
            if (w.x + w.w > left + colW) { x = left; y += size * 1.8; w.x = x; w.y = y; }
            words.push(w);
            x = w.x + w.w + ctx.measureText(" ").width;
          }
          y += size * 2.6;
        }
      }
      docH = y;
    };
    layout();

    const pointer = { x: W / 2, y: H / 2, at: -1e9 };
    const head: V & { a: number } = { x: -40, y: H * 0.4, a: 0 };
    let goal: V = { x: W / 2, y: H / 2 };
    let species = 0, born = 0, nextBite = 0;
    let spine: V[] = [], feet: { p: V; from: V; to: V; t: number }[] = [];
    const spawn = () => {
      const kind = SPECIES[species].kind;
      const n = kind === "centipede" ? 20 : 1;
      spine = Array.from({ length: n }, (_, i) => ({ x: head.x - i * 12 * scale, y: head.y }));
      const legs = kind === "centipede" ? n * 2 : kind === "spider" ? 8 : 14;
      feet = Array.from({ length: legs }, () => ({ p: { ...head }, from: { ...head }, to: { ...head }, t: 1 }));
    };
    spawn();

    const line = (pts: V[], color: string, width: number) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    };
    const box = (x: number, y: number, a: number, w: number, h: number, color: string, fill?: string) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(-w / 2, -h / 2, w, h); }
      ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    };

    // A leg stays planted until its ideal spot drifts too far, then swings to a new one.
    const leg = (i: number, root: V, ang: number, reach: number, bend: number, s: Species, dt: number) => {
      const f = feet[i];
      const ideal = { x: root.x + Math.cos(ang) * reach, y: root.y + Math.sin(ang) * reach };
      if (f.t >= 1 && Math.hypot(ideal.x - f.p.x, ideal.y - f.p.y) > reach * 0.45) {
        f.from = { ...f.p };
        f.to = { x: ideal.x + Math.cos(head.a) * reach * 0.3, y: ideal.y + Math.sin(head.a) * reach * 0.3 };
        f.t = 0;
      }
      if (f.t < 1) {
        f.t = Math.min(1, f.t + dt * 9);
        f.p = { x: f.from.x + (f.to.x - f.from.x) * f.t, y: f.from.y + (f.to.y - f.from.y) * f.t };
      }
      const dx = f.p.x - root.x, dy = f.p.y - root.y;
      const knee = { x: root.x + dx * 0.5 - dy * 0.35 * bend, y: root.y + dy * 0.5 + dx * 0.35 * bend };
      if (s.kind === "spider") {
        ctx.setLineDash([3, 2]);
        ctx.strokeStyle = s.leg; ctx.lineWidth = 2.2; ctx.beginPath();
        ctx.moveTo(root.x, root.y); ctx.quadraticCurveTo(knee.x, knee.y, f.p.x, f.p.y); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        line([root, knee, f.p], s.leg, 1.2);
        ctx.fillStyle = s.accents[0];
        [knee, f.p].forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill(); });
        ctx.strokeStyle = s.leg; ctx.beginPath(); ctx.arc(knee.x, knee.y, 5 * scale, 0, 7); ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
      }
    };

    let raf = 0, last = performance.now(), scroll = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000) * (calm ? 0.35 : 1);
      last = now; born += dt;
      const s = SPECIES[species];
      if (born > 7) { born = 0; species = (species + 1) % SPECIES.length; spawn(); }
      if (!calm) scroll = (scroll + dt * 14) % Math.max(1, docH - H);

      const following = now - pointer.at < 2200;
      if (following) goal = pointer;
      else if (Math.hypot(goal.x - head.x, goal.y - head.y) < 50) goal = { x: rand(W * 0.15, W * 0.85), y: rand(H * 0.15, H * 0.75) };
      const want = Math.atan2(goal.y - head.y, goal.x - head.x);
      head.a += Math.atan2(Math.sin(want - head.a), Math.cos(want - head.a)) * Math.min(1, dt * 3.5);
      const near = Math.min(1, Math.hypot(goal.x - head.x, goal.y - head.y) / 80);
      const speed = 170 * scale * (following ? near : 1);
      head.x += Math.cos(head.a) * speed * dt; head.y += Math.sin(head.a) * speed * dt;

      ctx.fillStyle = "#050208"; ctx.fillRect(0, 0, W, H);

      // Article, with words under the creature torn loose.
      ctx.textBaseline = "middle";
      const biteR = 85 * scale;
      for (const w of words) {
        const y = w.y - scroll;
        if (y < -20 || y > H + 20) continue;
        w.eaten = Math.max(0, w.eaten - dt); w.mark = Math.max(0, w.mark - dt);
        if (w.eaten > 0) continue;
        const d = Math.hypot(w.x + w.w / 2 - head.x, y - head.y);
        if (d < biteR && now > nextBite) {
          nextBite = now + 90;
          if (Math.random() < 0.35) w.mark = 0.45;
          else {
            w.eaten = rand(5, 9);
            chips.push({ t: w.t, x: w.x + w.w / 2, y, vx: rand(-90, 90), vy: rand(-90, 90), a: 0, va: rand(-3, 3), w: w.w, c: s.accents[(Math.random() * 3) | 0], life: rand(3, 6) });
            continue;
          }
        }
        if (w.mark > 0) { ctx.fillStyle = s.accents[(w.t.length + species) % 3]; ctx.fillRect(w.x - 2, y - size * 0.65, w.w + 4, size * 1.3); }
        ctx.font = font(w);
        ctx.globalAlpha = d < biteR * 1.8 ? 0.35 : 1;
        ctx.fillStyle = w.mark > 0 ? "#08040a" : w.link ? s.link : "#d9d4df";
        ctx.fillText(w.t, w.x, y);
        ctx.globalAlpha = 1;
      }

      // Loose word fragments.
      if (chips.length > 70) chips = chips.slice(-70);
      chips = chips.filter(c => (c.life -= dt) > 0);
      ctx.font = `${size}px Arial, Helvetica, sans-serif`;
      for (const c of chips) {
        const dx = head.x - c.x, dy = head.y - c.y, d = Math.hypot(dx, dy) || 1;
        const pull = d > 110 * scale ? 55 : -80;
        c.vx = (c.vx + (dx / d) * pull * dt) * 0.99; c.vy = (c.vy + (dy / d) * pull * dt) * 0.99;
        c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.va *= 0.995;
        ctx.save(); ctx.globalAlpha = Math.min(1, c.life); ctx.translate(c.x, c.y); ctx.rotate(c.a);
        ctx.fillStyle = "rgba(5,2,8,0.75)"; ctx.fillRect(-c.w / 2 - 4, -size * 0.75, c.w + 8, size * 1.5);
        ctx.strokeStyle = c.c; ctx.lineWidth = 1; ctx.strokeRect(-c.w / 2 - 4, -size * 0.75, c.w + 8, size * 1.5);
        ctx.fillStyle = c.c; ctx.fillText(c.t, -c.w / 2, 0); ctx.restore();
      }

      // Creature.
      ctx.save(); ctx.shadowColor = s.leg; ctx.shadowBlur = 8; ctx.lineCap = "round";
      spine[0] = { x: head.x, y: head.y };
      if (s.kind === "centipede") {
        const gap = 13 * scale;
        for (let i = 1; i < spine.length; i++) {
          const p = spine[i - 1], q = spine[i], a = Math.atan2(q.y - p.y, q.x - p.x);
          spine[i] = { x: p.x + Math.cos(a) * gap, y: p.y + Math.sin(a) * gap };
        }
        spine.forEach((p, i) => {
          const prev = spine[i - 1] ?? { x: p.x + Math.cos(head.a), y: p.y + Math.sin(head.a) };
          const a = Math.atan2(prev.y - p.y, prev.x - p.x), k = 1 - Math.abs(i / spine.length - 0.4) * 0.8;
          [-1, 1].forEach((side, j) => leg(i * 2 + j, p, a + side * 1.75, 62 * scale * k, side, s, dt));
          box(p.x, p.y, a, 11 * scale, 22 * scale * k, s.body);
          box(p.x, p.y, a, 6 * scale, 10 * scale * k, s.body, i % 3 ? s.body : undefined);
        });
      } else {
        const spider = s.kind === "spider";
        const n = feet.length, half = n / 2;
        for (let i = 0; i < n; i++) {
          const side = i < half ? -1 : 1, k = (i % half) / (half - 1);
          const a = head.a + side * (0.45 + k * 2.1);
          const root = { x: head.x + Math.cos(a) * 18 * scale, y: head.y + Math.sin(a) * 18 * scale };
          leg(i, root, a, (spider ? 80 : 95) * scale, side * (k < 0.5 ? 1 : -1), s, dt);
        }
        if (spider) {
          [[0, 20], [-20, 15]].forEach(([o, w]) => {
            const x = head.x + Math.cos(head.a) * o * scale, y = head.y + Math.sin(head.a) * o * scale;
            box(x, y, head.a, w * scale, w * scale, s.body);
            box(x, y, head.a, w * 0.5 * scale, w * 0.5 * scale, s.leg, s.leg);
          });
        } else {
          box(head.x, head.y, head.a, 66 * scale, 44 * scale, s.body, "rgba(5,2,8,0.7)");
          [-1, 1].forEach(side => {
            const o = side * 10 * scale;
            box(head.x - Math.sin(head.a) * o - Math.cos(head.a) * 6 * scale, head.y + Math.cos(head.a) * o - Math.sin(head.a) * 6 * scale, head.a, 34 * scale, 15 * scale, s.body, s.accents[0]);
            box(head.x + Math.cos(head.a) * 46 * scale - Math.sin(head.a) * o * 1.6, head.y + Math.sin(head.a) * 46 * scale + Math.cos(head.a) * o * 1.6, head.a + side * 0.4, 24 * scale, 11 * scale, s.accents[1], s.accents[(side + 3) / 2]);
          });
          ctx.fillStyle = "#fff";
          [-9, 0, 9].forEach(o => { ctx.beginPath(); ctx.arc(head.x + Math.cos(head.a) * 24 * scale - Math.sin(head.a) * o * scale, head.y + Math.sin(head.a) * 24 * scale + Math.cos(head.a) * o * scale, 2.4 * scale, 0, 7); ctx.fill(); });
        }
      }
      ctx.restore();

      if (following) {
        ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 32, 0, 7); ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const move = (e: PointerEvent) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onRetry(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move);
    window.addEventListener("resize", layout);
    window.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("resize", layout);
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [onRetry]);

  // Portalled to <body> so the navbar and floating buttons cannot sit above the scene.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Wrong passcode" className="fixed inset-0 z-[10000] bg-black" style={{ animation: "pageFadeIn 0.4s ease-out" }}>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-black via-black/80 to-transparent pb-10 pt-16">
        <p className="font-display text-xs uppercase tracking-[0.2em] text-red-400">Wrong passcode</p>
        <button
          autoFocus
          onClick={onRetry}
          className="pointer-events-auto rounded-xl border border-red-500/50 bg-red-600/15 px-6 py-2.5 font-display text-xs uppercase tracking-[0.2em] text-red-400 backdrop-blur-md transition-transform hover:scale-105 active:scale-95"
        >
          Try Again
        </button>
      </div>
    </div>,
    document.body,
  );
};

export default CrawlerOverlay;
