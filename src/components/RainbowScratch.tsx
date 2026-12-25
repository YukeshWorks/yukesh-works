import { useRef, useEffect, useState, useCallback } from "react";
import { unlock } from "@/lib/siteEvents";
import { CreatureArt, MuteButton } from "./ArcadeParts";
import { CREATURES, creature, RARITY, readSaved, save, sfx } from "@/lib/arcade";
import { onPace } from "@/lib/pace";
import { RotateCcw } from "lucide-react";

/*
 * Scratch card: a holographic foil (with a moving shine) over a live, flowing rainbow.
 * Scratching throws sparks; at ~55% the foil dissolves, confetti bursts and the message
 * animates in. Pointer events cover mouse, pen and touch; a ring cursor shows brush size.
 */

const SPARK_COLORS = ["#ff4d6d", "#ff9f1c", "#ffe14d", "#4ade80", "#38bdf8", "#818cf8", "#e879f9"];
const REVEAL_AT = 55;
const ALBUM = "yw-creatures";

/** Rarer creatures turn up less often. Every third card is one you do not have yet, so the album can be finished. */
const drawPrize = (album: Record<string, number>, card: number) => {
  const missing = CREATURES.filter(c => !album[c.id]), pool = card % 3 === 0 && missing.length ? missing : CREATURES;
  let roll = Math.random() * pool.reduce((n, c) => n + RARITY[c.rarity].weight, 0);
  return (pool.find(c => (roll -= RARITY[c.rarity].weight) <= 0) ?? pool[0]).id;
};

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number };

const RainbowScratch = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const rainbowRef = useRef<HTMLCanvasElement>(null);
  const foilRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const drawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const particles = useRef<Particle[]>([]);
  const revealedRef = useRef(false);
  const lastCheck = useRef(0);
  const [percent, setPercent] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [brush, setBrush] = useState(34);
  const [round, setRound] = useState(0);
  const [album, setAlbum] = useState<Record<string, number>>(() => readSaved(ALBUM, {}));
  const [prize, setPrize] = useState(() => drawPrize(readSaved(ALBUM, {}), 0));
  const [isNew, setIsNew] = useState(false);
  const prizeRef = useRef(prize);
  prizeRef.current = prize;
  const got = creature(prize), rare = RARITY[got.rarity], owned = CREATURES.filter(c => album[c.id]).length;

  const paintFoil = useCallback(() => {
    const c = foilRef.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const { w, h, dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#2b2d3a");
    g.addColorStop(0.35, "#4a4d5e");
    g.addColorStop(0.5, "#2f3140");
    g.addColorStop(0.75, "#545869");
    g.addColorStop(1, "#272935");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Holographic tint bands
    const holo = ctx.createLinearGradient(0, h, w, 0);
    ["rgba(255,77,109,0.10)", "rgba(255,225,77,0.08)", "rgba(74,222,128,0.08)", "rgba(56,189,248,0.10)", "rgba(232,121,249,0.10)"]
      .forEach((col, i, arr) => holo.addColorStop(i / (arr.length - 1), col));
    ctx.fillStyle = holo;
    ctx.fillRect(0, 0, w, h);
    // Grain
    for (let i = 0; i < (w * h) / 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
    // Embossed label
    ctx.textAlign = "center";
    ctx.font = `800 ${Math.round(w / 22)}px Montserrat, sans-serif`;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillText("SCRATCH HERE", w / 2 + 1, h / 2 + 1);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillText("SCRATCH HERE", w / 2, h / 2);
    ctx.font = `500 ${Math.round(w / 42)}px Urbanist, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillText("a creature is hiding underneath", w / 2, h / 2 + w / 24);
  }, []);

  const setup = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const w = box.clientWidth, h = box.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size.current = { w, h, dpr };
    for (const c of [rainbowRef.current, foilRef.current, fxRef.current]) {
      if (!c) continue;
      // The rainbow is only soft light, so a small canvas looks the same and costs far less.
      const k = c === rainbowRef.current ? 0.3 : dpr;
      c.width = Math.round(w * k);
      c.height = Math.round(h * k);
    }
    paintFoil();
  }, [paintFoil]);

  useEffect(() => {
    setup();
    const ro = new ResizeObserver(() => { if (!revealedRef.current) setup(); });
    if (boxRef.current) ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [setup]);

  // Animation loop: flowing rainbow, foil shine, sparks.
  useEffect(() => {
    const start = performance.now();
    let last = start;
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { w, h, dpr } = size.current;

      const rc = rainbowRef.current?.getContext("2d");
      if (rc && w) {
        rc.setTransform(0.3, 0, 0, 0.3, 0, 0);
        rc.fillStyle = "#0b0614";
        rc.fillRect(0, 0, w, h);
        rc.globalCompositeOperation = "lighter";
        for (let i = 0; i < 6; i++) {
          const hue = (t * 40 + i * 60) % 360;
          const x = w * (0.5 + 0.42 * Math.sin(t * 0.5 + i * 1.7));
          const y = h * (0.5 + 0.4 * Math.cos(t * 0.6 + i * 2.3));
          const r = Math.max(w, h) * 0.55;
          const g = rc.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `hsla(${hue}, 95%, 60%, 0.75)`);
          g.addColorStop(1, `hsla(${hue}, 95%, 60%, 0)`);
          rc.fillStyle = g;
          rc.fillRect(0, 0, w, h);
        }
        // Twinkles
        for (let i = 0; i < 40; i++) {
          const a = 0.5 + 0.5 * Math.sin(t * 3 + i * 12.9);
          rc.fillStyle = `rgba(255,255,255,${a * 0.8})`;
          const x = ((i * 0.6180339 + 0.07) % 1) * w;
          const y = ((i * 0.4142135 + 0.13) % 1) * h;
          rc.beginPath(); rc.arc(x, y, 1 + a * 1.5, 0, Math.PI * 2); rc.fill();
        }
        rc.globalCompositeOperation = "source-over";
      }

      const fx = fxRef.current?.getContext("2d");
      if (fx && w) {
        fx.setTransform(1, 0, 0, 1, 0, 0);
        fx.clearRect(0, 0, fx.canvas.width, fx.canvas.height);
        fx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // Moving shine, clipped to the foil that is still there.
        if (!revealedRef.current && foilRef.current) {
          const p = ((t * 0.35) % 1.6) - 0.3;
          const sx = p * (w + h);
          const sheen = fx.createLinearGradient(sx - 120, 0, sx + 120, h);
          sheen.addColorStop(0, "rgba(255,255,255,0)");
          sheen.addColorStop(0.5, "rgba(255,255,255,0.22)");
          sheen.addColorStop(1, "rgba(255,255,255,0)");
          fx.fillStyle = sheen;
          fx.fillRect(0, 0, w, h);
          fx.globalCompositeOperation = "destination-in";
          fx.drawImage(foilRef.current, 0, 0, w, h);
          fx.globalCompositeOperation = "source-over";
        }
        fx.globalCompositeOperation = "lighter";
        particles.current = particles.current.filter(pt => {
          pt.life -= dt * 1.8;
          if (pt.life <= 0) return false;
          pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt;
          fx.globalAlpha = pt.life;
          fx.fillStyle = pt.color;
          fx.beginPath(); fx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); fx.fill();
          return true;
        });
        fx.globalAlpha = 1;
        fx.globalCompositeOperation = "source-over";
      }
    };
    return onPace(frame);
  }, []);

  const spark = (x: number, y: number, n: number, speed = 160) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      particles.current.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.4, life: 1,
        color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)], r: 1 + Math.random() * 2.2,
      });
    }
  };

  // Read coverage from a tiny copy of the foil: cheap enough to run while scratching.
  const measure = () => {
    const foil = foilRef.current;
    if (!foil) return;
    const probe = document.createElement("canvas");
    probe.width = 80; probe.height = 60;
    const pc = probe.getContext("2d")!;
    pc.drawImage(foil, 0, 0, 80, 60);
    const d = pc.getImageData(0, 0, 80, 60).data;
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 40) clear++;
    const pct = Math.round((clear / (80 * 60)) * 100);
    setPercent(pct);
    if (pct >= REVEAL_AT && !revealedRef.current) {
      revealedRef.current = true;
      setRevealed(true);
      unlock("treasure");
      const id = prizeRef.current, next = { ...readSaved<Record<string, number>>(ALBUM, {}) };
      setIsNew(!next[id]);
      next[id] = (next[id] ?? 0) + 1;
      save(ALBUM, next); setAlbum(next);
      if (CREATURES.every(c => next[c.id])) unlock("collector");
      if (creature(id).rarity === "common") sfx.power(); else sfx.win();
      const { w, h } = size.current;
      for (let i = 0; i < 6; i++) spark(w * (0.15 + i * 0.14), h * 0.6, 22, 380);
    }
  };

  const scratchTo = (x: number, y: number) => {
    const ctx = foilRef.current?.getContext("2d");
    if (!ctx) return;
    const { dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = brush;
    ctx.beginPath();
    const from = lastPos.current ?? { x, y };
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
    const dist = Math.hypot(x - from.x, y - from.y);
    spark(x, y, Math.min(6, 1 + Math.floor(dist / 6)));
    lastPos.current = { x, y };
    const now = performance.now();
    if (now - lastCheck.current > 220) { lastCheck.current = now; measure(); }
  };

  const local = (e: React.PointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const moveCursor = (e: React.PointerEvent) => {
    const el = cursorRef.current;
    if (!el) return;
    const { x, y } = local(e);
    el.style.transform = `translate(${x - brush / 2}px, ${y - brush / 2}px)`;
    el.style.opacity = revealed || e.pointerType === "touch" ? "0" : "1";
  };

  const onDown = (e: React.PointerEvent) => {
    if (revealed) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drawing.current = true;
    lastPos.current = null;
    const p = local(e);
    scratchTo(p.x, p.y);
  };
  const onMove = (e: React.PointerEvent) => {
    moveCursor(e);
    if (!drawing.current || revealed) return;
    const p = local(e);
    scratchTo(p.x, p.y);
  };
  const onUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    lastPos.current = null;
    measure();
  };

  const reset = () => {
    revealedRef.current = false;
    setRevealed(false);
    setPercent(0);
    particles.current = [];
    if (revealed) { setPrize(drawPrize(album, round + 1)); setRound(r => r + 1); }
    setup(); sfx.flip();
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      <div
        ref={boxRef}
        className="relative w-[90vw] max-w-[600px] aspect-[4/3] rounded-2xl overflow-hidden touch-none select-none"
        style={{ border: "4px solid #05040f", boxShadow: "0 0 0 2px #ff5fb0, 7px 7px 0 2px #8f7bff", cursor: revealed ? "default" : "none" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={() => { if (cursorRef.current) cursorRef.current.style.opacity = "0"; }}
      >
        <canvas ref={rainbowRef} className="absolute inset-0 w-full h-full" />

        {/* The creature under the foil. It wakes up once the foil is gone. */}
        <div className="absolute inset-0 bg-[#0a0620]/55 pointer-events-none" />
        <div key={round} className="absolute inset-0 flex flex-col items-center justify-center gap-1 pointer-events-none px-4 text-center">
          <div className="scratch-rays" style={{ "--c": rare.color, opacity: revealed ? 1 : 0 } as React.CSSProperties} />
          <div style={{ animation: revealed ? "scratchWake 0.7s cubic-bezier(0.3,1.5,0.5,1) both" : undefined }}>
            <CreatureArt id={prize} still={!revealed} className="relative w-[34vw] max-w-[230px]" />
          </div>
          <div className="relative" style={{ opacity: revealed ? 1 : 0, transition: "opacity 0.4s ease 0.35s" }}>
            <p className="font-display text-2xl font-black italic text-white md:text-4xl" style={{ textShadow: "3px 3px 0 #05040f" }}>{got.name}</p>
            <p className="mt-1 text-sm text-white/85">{got.line}</p>
            <p className="mt-2 inline-block rounded-md border-2 border-[#05040f] px-3 py-1 text-xs font-extrabold text-[#0a0620]" style={{ background: rare.color }}>{rare.label}{isNew ? " · New!" : album[prize] > 1 ? ` · you have ${album[prize]}` : ""}</p>
          </div>
        </div>

        <canvas
          ref={foilRef}
          className="absolute inset-0 w-full h-full"
          style={{
            opacity: revealed ? 0 : 1,
            transform: revealed ? "scale(1.08)" : "scale(1)",
            filter: revealed ? "blur(10px)" : "none",
            transition: "opacity 0.9s ease, transform 0.9s ease, filter 0.9s ease",
          }}
        />
        <canvas ref={fxRef} className="absolute inset-0 w-full h-full pointer-events-none" />

        {/* Brush ring cursor */}
        <div
          ref={cursorRef}
          className="absolute top-0 left-0 rounded-full pointer-events-none border-2 border-white/80"
          style={{ width: brush, height: brush, opacity: 0, boxShadow: "0 0 12px rgba(255,255,255,0.5), inset 0 0 8px rgba(255,255,255,0.3)", transition: "opacity 0.2s, width 0.15s, height 0.15s" }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10">
          <span className="text-white/40">Revealed</span>
          <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, (percent / REVEAL_AT) * 100)}%`, background: "linear-gradient(90deg,#ff4d6d,#ffe14d,#4ade80,#38bdf8,#e879f9)", transition: "width 0.3s ease-out" }} />
          </div>
          <span className="text-white font-bold tabular-nums w-8 text-right">{revealed ? "100%" : `${percent}%`}</span>
        </div>
        <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10">
          <span className="text-white/40">Brush</span>
          <input type="range" min={14} max={70} value={brush} onChange={e => setBrush(Number(e.target.value))} className="w-20 h-1 accent-fuchsia-400 cursor-pointer" />
        </label>
        <MuteButton />
        <button onClick={reset} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-white/60 hover:text-white hover:border-white/25 transition-colors">
          <RotateCcw size={12} /> {revealed ? "Next card" : "Reset"}
        </button>
      </div>

      <div className="w-full max-w-[600px]">
        <p className="mb-2 text-center text-xs text-white/65">Your album: <b className="tabular-nums text-white">{owned} of 12</b>{owned === 12 ? ". Complete!" : ""}</p>
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {CREATURES.map(c => {
            const n = album[c.id] ?? 0;
            return (
              <div key={c.id} className="relative flex aspect-square items-center justify-center rounded-lg border-2 bg-[#17133f]" style={{ borderColor: n ? RARITY[c.rarity].color : "#05040f" }} title={n ? `${c.name}, ${RARITY[c.rarity].label}` : "Not found yet"}>
                <CreatureArt id={c.id} still className={`w-[80%] ${n ? "" : "opacity-60 brightness-0"}`} />
                {n > 1 && <span className="absolute bottom-0 right-0 rounded-tl-md bg-[#05040f] px-1 text-[10px] font-bold tabular-nums text-white">{n}</span>}
                <span className="sr-only">{n ? c.name : "Not found yet"}</span>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes scratchWake { 0% { transform: scale(0.8); } 45% { transform: scale(1.22) rotate(-4deg); } 100% { transform: none; } }
        .scratch-rays { position: absolute; inset: -30%; background: repeating-conic-gradient(var(--c) 0 7deg, transparent 7deg 20deg); -webkit-mask-image: radial-gradient(circle, #000 0, transparent 52%); mask-image: radial-gradient(circle, #000 0, transparent 52%); transition: opacity 0.6s ease; animation: scratchTurn 26s linear infinite; }
        @keyframes scratchTurn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .scratch-rays { animation: none; } }
      `}</style>
    </div>
  );
};

export default RainbowScratch;
