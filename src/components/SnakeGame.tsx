import { useState, useEffect, useRef, useCallback } from "react";
import { unlock } from "@/lib/siteEvents";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Infinity as Endless, Pause, Play, Square, Trophy } from "lucide-react";
import { ArcadeBackdrop, MuteButton } from "./ArcadeParts";
import { readSaved, save, sfx } from "@/lib/arcade";
import { lowMemory } from "@/lib/pace";

/*
 * Snake Glide: a fixed-step game with smooth in-between drawing. Eating quickly builds a combo
 * (up to x5). Every 5th cherry brings a power: Ghost passes through everything, Slow buys time,
 * Double doubles points, Star is a big bonus. Every 8 cherries the garden changes colour and
 * grows a few stones. Two rules: walls that kill, or an endless board that wraps around.
 */

const GRID = 20;
const START_STEP = 140;
const MIN_STEP = 68;
const BEST_KEY = "yw-snake-best";

type Dir = "up" | "down" | "left" | "right";
type P = { x: number; y: number };
type Power = "ghost" | "slow" | "double" | "star";
type Mode = "walls" | "endless";
const POWERS: Record<Power, { label: string; color: string; ms: number }> = {
  ghost: { label: "Ghost", color: "#b9a4ff", ms: 7000 }, slow: { label: "Slow", color: "#7cf0ff", ms: 7000 },
  double: { label: "Double", color: "#ff5fb0", ms: 9000 }, star: { label: "+10", color: "#ffd166", ms: 0 },
};
const COMBO_MS = 4200;
const INK = "#05040f";
/** Two tile colours, the stones, and the snake's body and belly for each stage. */
const STAGES = [
  { a: "#15123c", b: "#1a1647", stone: "#4a3f8f", body: "#22d3ee", dark: "#0e7fa6", mark: "#ff5fb0" },
  { a: "#2a0f35", b: "#33123f", stone: "#8a3f86", body: "#ff5fb0", dark: "#b0246f", mark: "#7cf0ff" },
  { a: "#0b2833", b: "#0e303c", stone: "#2c7f86", body: "#5ef0b0", dark: "#1d9a78", mark: "#ffd166" },
  { a: "#2b1220", b: "#351627", stone: "#94404f", body: "#ffb14a", dark: "#c8651d", mark: "#ff4f6d" },
  { a: "#1a1040", b: "#20144d", stone: "#6a4fd0", body: "#b9a4ff", dark: "#6e54d8", mark: "#7cf0ff" },
];
type Status = "ready" | "playing" | "paused" | "dying" | "over";

const VEC: Record<Dir, P> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

const SAVAGE_MESSAGES = [
  "Bro really thought he was a snake charmer 🐍💀",
  "Even a worm has better reflexes than you 🪱",
  "Your snake died of embarrassment, not collision 😭",
  "That wall was literally standing still... and you LOST? 🧱",
  "Uninstall your fingers 🖐️🗑️",
  "My grandma plays better... and she's a plant 🌱",
  "You lasted shorter than my phone battery at 1% 🔋",
  "The food was RIGHT THERE. Right. There. 🍎",
  "Skill issue doesn't even begin to cover this 📉",
  "POV: you thought 'up' meant 'into the wall' 🤡",
  "The snake is filing a complaint against you 📝",
  "Are you playing with your elbows? Be honest 💀",
  "Achievement unlocked: Speedrun to Game Over! 🏆",
  "Your reaction time is measured in geological eras 🦕",
  "404: Skill not found 🚫",
  "The snake wanted to live, but YOU had other plans 💔",
];
const LOW_SCORE_ROASTS = [
  "Score: {score}. That's not a score, that's a cry for help 😭",
  "Score: {score}. My calculator shows more digits by accident 🧮",
];
const MID_SCORE_ROASTS = [
  "Score: {score}. Almost impressive... almost 🤏",
  "Score: {score}. You peaked and it wasn't high enough 📊",
];
const HIGH_SCORE_ROASTS = [
  "Score: {score}. Okay fine, that was actually decent. Don't let it go to your head 👀",
  "Score: {score}. Respect. Reluctantly. 🫡",
];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const bestKey = (m: Mode) => (m === "walls" ? BEST_KEY : `${BEST_KEY}-endless`);
const readBest = (m: Mode) => readSaved(bestKey(m), 0);

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number };
type Popup = { x: number; y: number; text: string; life: number; color: string };

const SnakeGame = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const [boardPx, setBoardPx] = useState(360);
  const [status, setStatus] = useState<Status>("ready");
  const [score, setScore] = useState(0);
  const [mode, setMode] = useState<Mode>("walls");
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [best, setBest] = useState(() => readBest("walls"));
  const [combo, setCombo] = useState(0);
  const [power, setPower] = useState<Power | null>(null);
  const comboBar = useRef<HTMLDivElement>(null);
  const powerBar = useRef<HTMLDivElement>(null);
  const [newBest, setNewBest] = useState(false);
  const [savageMsg, setSavageMsg] = useState("");
  const [scoreRoast, setScoreRoast] = useState("");

  // Mutable game state lives in a ref so the loop never waits on React.
  const g = useRef({
    snake: [] as P[],
    prev: [] as P[],
    dir: "right" as Dir,
    queue: [] as Dir[],
    food: { x: 14, y: 10 } as P,
    bonus: null as null | { p: P; until: number; born: number; kind: Power },
    spirit: false,
    stones: [] as P[],
    stage: 0,
    combo: 0,
    comboLeft: 0,
    power: null as Power | null,
    powerLeft: 0,
    eaten: 0,
    score: 0,
    step: START_STEP,
    acc: 0,
    status: "ready" as Status,
    particles: [] as Particle[],
    popups: [] as Popup[],
    deathAt: 0,
    eatPulse: 0,
  });

  const setStat = useCallback((s: Status) => { g.current.status = s; setStatus(s); }, []);

  // Fit the board to the screen.
  useEffect(() => {
    const fit = () => setBoardPx(Math.max(240, Math.min(520, window.innerWidth - 40, window.innerHeight - (window.innerWidth < 768 ? 400 : 300))));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const freeCell = useCallback((avoid: P[]) => {
    let p: P;
    do { p = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) }; }
    while (avoid.some(s => s.x === p.x && s.y === p.y));
    return p;
  }, []);

  const start = useCallback(() => {
    const s = g.current;
    s.snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }, { x: 5, y: 10 }];
    s.prev = s.snake.map(p => ({ ...p }));
    s.dir = "right"; s.queue = [];
    s.stones = []; s.stage = 0; s.combo = 0; s.comboLeft = 0; s.power = null; s.powerLeft = 0; s.spirit = false;
    s.food = freeCell(s.snake);
    setCombo(0); setPower(null); sfx.power();
    s.bonus = null; s.eaten = 0; s.score = 0; s.step = START_STEP; s.acc = 0;
    s.particles = []; s.popups = [];
    setScore(0); setNewBest(false);
    setStat("playing");
  }, [freeCell, setStat]);

  const turn = useCallback((d: Dir) => {
    const s = g.current;
    if (s.status === "ready" || s.status === "over") { start(); return; }
    if (s.status !== "playing") return;
    const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
    if (d === last || d === OPPOSITE[last] || s.queue.length >= 2) return;
    s.queue.push(d);
  }, [start]);

  const togglePause = useCallback(() => {
    const s = g.current.status;
    if (s === "playing") setStat("paused");
    else if (s === "paused") setStat("playing");
  }, [setStat]);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Keys typed into the command palette (or any field) are not game input.
      if (document.body.dataset.palette === "open" || (e.target instanceof HTMLElement && e.target.tagName === "INPUT")) return;
      const map: Record<string, Dir> = {
        ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
        ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
      };
      if (map[e.code]) { e.preventDefault(); turn(map[e.code]); return; }
      if (e.code === "Space") {
        e.preventDefault();
        const st = g.current.status;
        if (st === "ready" || st === "over") start(); else togglePause();
      }
      if (e.code === "KeyP" || e.code === "Escape") togglePause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turn, start, togglePause]);

  // Pause when the command palette opens.
  useEffect(() => {
    const onPalette = () => { if (g.current.status === "playing") setStat("paused"); };
    window.addEventListener("yw:palette-open", onPalette);
    return () => window.removeEventListener("yw:palette-open", onPalette);
  }, [setStat]);

  // Pause automatically when the tab is hidden.
  useEffect(() => {
    const onVis = () => { if (document.hidden && g.current.status === "playing") setStat("paused"); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [setStat]);

  // Swipe
  const touch = useRef<P | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) {
      const st = g.current.status;
      if (st === "ready" || st === "over") start(); else togglePause();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
    else turn(dy > 0 ? "down" : "up");
  };

  // Main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, lowMemory ? 1.5 : 2);
    canvas.width = boardPx * dpr;
    canvas.height = boardPx * dpr;
    canvas.style.width = `${boardPx}px`;
    canvas.style.height = `${boardPx}px`;
    const C = boardPx / GRID;

    // The garden floor only changes when a stage starts, so it is drawn once and reused.
    const floor = document.createElement("canvas");
    floor.width = canvas.width; floor.height = canvas.height;
    let floorOf = "";
    const paintFloor = () => {
      const s = g.current, id = `${s.stage}:${s.stones.length}:${modeRef.current}`;
      if (id === floorOf) return;
      floorOf = id;
      const f = floor.getContext("2d")!, st = STAGES[s.stage % STAGES.length];
      f.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        f.fillStyle = (x + y) % 2 ? st.a : st.b; f.fillRect(x * C, y * C, C + 0.5, C + 0.5);
        const h = (x * 73 + y * 151 + s.stage * 37) % 97;
        if (h < 7) { f.strokeStyle = st.stone; f.globalAlpha = 0.55; f.lineWidth = Math.max(1, C * 0.07); f.lineCap = "round"; f.beginPath(); for (const o of [-0.16, 0, 0.16]) { f.moveTo((x + 0.5 + o * 0.5) * C, (y + 0.72) * C); f.lineTo((x + 0.5 + o * 1.6) * C, (y + 0.42 + Math.abs(o)) * C); } f.stroke(); f.globalAlpha = 1; }
        else if (h > 93) { f.fillStyle = st.mark; f.globalAlpha = 0.6; for (let i = 0; i < 5; i++) { const a = i * 1.257; f.beginPath(); f.arc((x + 0.5) * C + Math.cos(a) * C * 0.13, (y + 0.5) * C + Math.sin(a) * C * 0.13, C * 0.08, 0, 7); f.fill(); } f.globalAlpha = 1; }
      }
      for (const q of s.stones) {
        const x = q.x * C, y = q.y * C;
        const rock = (d: number) => { f.beginPath(); f.moveTo(x + C * 0.12, y + C * (0.86 + d)); f.lineTo(x + C * 0.08, y + C * (0.42 + d)); f.lineTo(x + C * 0.34, y + C * (0.1 + d)); f.lineTo(x + C * 0.74, y + C * (0.14 + d)); f.lineTo(x + C * 0.94, y + C * (0.5 + d)); f.lineTo(x + C * 0.88, y + C * (0.88 + d)); f.closePath(); };
        f.lineJoin = "round"; rock(0); f.fillStyle = st.stone; f.fill(); f.lineWidth = Math.max(2, C * 0.13); f.strokeStyle = INK; f.stroke();
        f.fillStyle = "rgba(255,255,255,.28)"; f.beginPath(); f.moveTo(x + C * 0.22, y + C * 0.44); f.lineTo(x + C * 0.38, y + C * 0.22); f.lineTo(x + C * 0.66, y + C * 0.25); f.lineTo(x + C * 0.44, y + C * 0.42); f.fill();
        f.fillStyle = "rgba(5,4,15,.35)"; f.beginPath(); f.moveTo(x + C * 0.6, y + C * 0.84); f.lineTo(x + C * 0.72, y + C * 0.4); f.lineTo(x + C * 0.88, y + C * 0.52); f.lineTo(x + C * 0.84, y + C * 0.84); f.fill();
      }
      f.lineWidth = C * 0.3; f.strokeStyle = modeRef.current === "walls" ? INK : "transparent"; f.strokeRect(0, 0, boardPx, boardPx);
    };

    const burst = (cx: number, cy: number, color: string, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (40 + Math.random() * 120) * (C / 18);
        g.current.particles.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color, r: (1 + Math.random() * 2) * (C / 18) });
      }
    };

    const die = () => {
      const s = g.current;
      s.deathAt = performance.now();
      setStat("dying"); sfx.hit();
      s.combo = 0; setCombo(0); s.power = null; setPower(null);
      const head = s.snake[0];
      burst((head.x + 0.5) * C, (head.y + 0.5) * C, "#f87171", 30);
      const el = shakeRef.current;
      if (el) {
        el.animate(
          [{ transform: "translate(0,0)" }, { transform: "translate(-8px,4px)" }, { transform: "translate(7px,-5px)" },
           { transform: "translate(-5px,-3px)" }, { transform: "translate(4px,3px)" }, { transform: "translate(0,0)" }],
          { duration: 420, easing: "ease-out" },
        );
      }
      const prevBest = readBest(modeRef.current);
      if (s.score > prevBest) { save(bestKey(modeRef.current), s.score); setBest(s.score); setNewBest(true); }
      setSavageMsg(pick(SAVAGE_MESSAGES));
      const roasts = s.score < 15 ? LOW_SCORE_ROASTS : s.score < 90 ? MID_SCORE_ROASTS : HIGH_SCORE_ROASTS;
      setScoreRoast(pick(roasts).replace("{score}", String(s.score)));
      window.setTimeout(() => { if (g.current.status === "dying") setStat("over"); }, 900);
    };

    const tick = (now: number) => {
      const s = g.current;
      if (s.queue.length) s.dir = s.queue.shift()!;
      const v = VEC[s.dir];
      const head = { x: s.snake[0].x + v.x, y: s.snake[0].y + v.y }, ghost = s.power === "ghost";
      const outside = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
      if (outside && (ghost || modeRef.current === "endless")) { head.x = (head.x + GRID) % GRID; head.y = (head.y + GRID) % GRID; }
      else if (outside) { die(); return; }
      const willEat = head.x === s.food.x && head.y === s.food.y;
      const willBonus = s.bonus && head.x === s.bonus.p.x && head.y === s.bonus.p.y;
      const body = willEat || willBonus ? s.snake : s.snake.slice(0, -1);
      if (!ghost && [...body, ...s.stones].some(p => p.x === head.x && p.y === head.y)) { die(); return; }
      s.prev = s.snake.map(p => ({ ...p }));
      s.snake = [head, ...s.snake];
      if (willEat || willBonus) {
        s.prev.push({ ...s.prev[s.prev.length - 1] });
        const kind = willBonus ? s.bonus!.kind : null, cx = (head.x + 0.5) * C, cy = (head.y + 0.5) * C;
        if (willEat) { s.combo = s.comboLeft > 0 ? Math.min(5, s.combo + 1) : 1; s.comboLeft = COMBO_MS; setCombo(s.combo); }
        const pts = kind === "star" ? 10 : kind ? 0 : (s.spirit ? 3 : 1) * s.combo * (s.power === "double" ? 2 : 1);
        s.score += pts;
        s.eatPulse = 1;
        setScore(s.score);
        const col = kind ? POWERS[kind].color : s.spirit ? "#7cf0ff" : "#ff5fb0";
        burst(cx, cy, col, kind ? 24 : 12);
        s.popups.push({ x: cx, y: cy - C * 0.4, text: kind ? POWERS[kind].label : `+${pts}`, life: 1, color: col });
        if (kind) {
          s.bonus = null; sfx.power();
          if (kind !== "star") { s.power = kind; s.powerLeft = POWERS[kind].ms; setPower(kind); }
        }
        if (willEat) {
          sfx.pick(s.combo * 2 - 2);
          s.eaten++;
          if (s.eaten >= 10) unlock("snake-10");
          if (s.eaten % 8 === 0) {
            s.stage++;
            // New stones keep clear of the head, so none can appear right in front of it.
            for (let n = 0; n < 3 && s.stones.length < 24; n++) {
              for (let tries = 0; tries < 30; tries++) {
                const q = freeCell([...s.snake, ...s.stones, s.food]);
                if (Math.abs(q.x - head.x) + Math.abs(q.y - head.y) > 6 && q.x > 0 && q.y > 0 && q.x < GRID - 1 && q.y < GRID - 1) { s.stones.push(q); break; }
              }
            }
            s.popups.push({ x: boardPx / 2, y: boardPx / 2, text: `Garden ${s.stage + 1}`, life: 1.5, color: "#ffffff" });
          }
          s.food = freeCell([...s.snake, ...s.stones]);
          s.spirit = Math.random() < 0.16;
          s.step = Math.max(MIN_STEP, START_STEP - s.eaten * 2.4);
          if (s.eaten % 5 === 0 && !s.bonus) {
            const kinds: Power[] = ["ghost", "slow", "double", "star"];
            s.bonus = { p: freeCell([...s.snake, ...s.stones, s.food]), born: now, until: now + 7500, kind: pick(kinds) };
          }
        }
      } else {
        s.snake.pop();
      }
    };

    let last = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = g.current;

      if (s.status === "playing") {
        s.acc += dt * 1000 * (s.power === "slow" ? 0.6 : 1);
        while (s.acc >= s.step && s.status === "playing") { s.acc -= s.step; tick(now); }
        if (s.comboLeft > 0) { s.comboLeft -= dt * 1000; if (s.comboLeft <= 0) { s.combo = 0; setCombo(0); } }
        if (s.power) {
          s.powerLeft -= dt * 1000;
          // Ghost never ends while the head is inside a stone or the body.
          const h0 = s.snake[0], inside = s.power === "ghost" && [...s.snake.slice(1), ...s.stones].some(p => p.x === h0.x && p.y === h0.y);
          if (s.powerLeft <= 0 && !inside) { s.power = null; setPower(null); }
        }
        if (comboBar.current) comboBar.current.style.transform = `scaleX(${Math.max(0, s.comboLeft / COMBO_MS)})`;
        if (powerBar.current && s.power) powerBar.current.style.transform = `scaleX(${Math.max(0, s.powerLeft / POWERS[s.power].ms)})`;
        if (s.bonus && now > s.bonus.until) s.bonus = null;
      }
      const alpha = s.status === "playing" ? Math.min(1, s.acc / s.step) : 1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      paintFloor();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(floor, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = now / 1000, st = STAGES[s.stage % STAGES.length];
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const ink = Math.max(2, C * 0.12);

      // Food: a pair of cherries, or now and then a blue spirit flame worth three.
      const fx = (s.food.x + 0.5) * C, fy = (s.food.y + 0.5) * C + Math.sin(t * 4) * C * 0.05;
      if (s.spirit) {
        const w = Math.sin(t * 11) * C * 0.09;
        for (const [r, c] of [[0.5, INK], [0.4, "#1fb7e6"], [0.25, "#7cf0ff"], [0.12, "#fff"]] as const) { const q = r * C; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(fx + w, fy - q * 1.6); ctx.bezierCurveTo(fx + q * 1.1, fy - q * 0.4, fx + q, fy + q, fx, fy + q); ctx.bezierCurveTo(fx - q, fy + q, fx - q * 1.1, fy - q * 0.4, fx + w, fy - q * 1.6); ctx.fill(); }
      } else {
        ctx.lineWidth = Math.max(1.6, C * 0.09); ctx.strokeStyle = "#5ef0b0"; ctx.beginPath(); ctx.moveTo(fx - C * 0.18, fy + C * 0.1); ctx.quadraticCurveTo(fx - C * 0.08, fy - C * 0.3, fx + C * 0.14, fy - C * 0.42); ctx.quadraticCurveTo(fx + C * 0.24, fy - C * 0.14, fx + C * 0.2, fy + C * 0.16); ctx.stroke();
        for (const [ox, oy] of [[-0.18, 0.16], [0.2, 0.22]]) { const x = fx + ox * C, y = fy + oy * C, r = C * 0.23; ctx.fillStyle = "#ff3f77"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = ink * 0.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = "#a3154c"; ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0.2, 2); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, 7); ctx.fill(); }
      }

      // Power: an inked medal with a ring that runs out.
      if (s.bonus) {
        const bx = (s.bonus.p.x + 0.5) * C, by = (s.bonus.p.y + 0.5) * C, left = Math.max(0, (s.bonus.until - now) / (s.bonus.until - s.bonus.born)), col = POWERS[s.bonus.kind].color, r = C * (0.52 + Math.sin(t * 6) * 0.04);
        if (left > 0.25 || Math.sin(t * 22) > -0.2) {
          ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(bx, by, r + ink, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill();
          ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = C * 0.1;
          if (s.bonus.kind === "ghost") { ctx.beginPath(); ctx.arc(bx, by - C * 0.05, C * 0.24, Math.PI, 0); ctx.lineTo(bx + C * 0.24, by + C * 0.26); ctx.lineTo(bx + C * 0.08, by + C * 0.16); ctx.lineTo(bx - C * 0.08, by + C * 0.26); ctx.lineTo(bx - C * 0.24, by + C * 0.16); ctx.fill(); ctx.fillStyle = "#fff"; for (const o of [-0.09, 0.09]) { ctx.beginPath(); ctx.arc(bx + o * C, by - C * 0.05, C * 0.055, 0, 7); ctx.fill(); } }
          else if (s.bonus.kind === "slow") { ctx.beginPath(); ctx.moveTo(bx - C * 0.2, by - C * 0.26); ctx.lineTo(bx + C * 0.2, by - C * 0.26); ctx.lineTo(bx - C * 0.2, by + C * 0.26); ctx.lineTo(bx + C * 0.2, by + C * 0.26); ctx.closePath(); ctx.fill(); ctx.stroke(); }
          else if (s.bonus.kind === "double") { ctx.font = `900 ${C * 0.6}px Montserrat, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("2", bx, by + C * 0.03); ctx.textBaseline = "alphabetic"; }
          else { ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? C * 0.14 : C * 0.33, a = (i / 10) * Math.PI * 2 - Math.PI / 2; ctx[i ? "lineTo" : "moveTo"](bx + Math.cos(a) * q, by + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
        }
        ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(2, C * 0.1); ctx.beginPath(); ctx.arc(bx, by, C * 0.78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); ctx.stroke();
      }

      // Snake: in-between positions joined into one inked, two-tone body.
      if (s.snake.length) {
        const pts = s.snake.map((p, i) => {
          const q = { ...(s.prev[i] ?? p) };
          // Stepping over an edge: slide in from just outside, not across the whole board.
          if (p.x - q.x > 1) q.x += GRID; else if (q.x - p.x > 1) q.x -= GRID;
          if (p.y - q.y > 1) q.y += GRID; else if (q.y - p.y > 1) q.y -= GRID;
          return { x: (q.x + (p.x - q.x) * alpha + 0.5) * C, y: (q.y + (p.y - q.y) * alpha + 0.5) * C };
        });
        const dying = s.status === "dying" || s.status === "over", deathT = dying ? Math.min(1, (now - s.deathAt) / 700) : 0, n = pts.length, ghost = s.power === "ghost";
        const width = (i: number) => C * (0.86 - (i / Math.max(6, n - 1)) * 0.5), next = (i: number) => Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y) < C * 1.9;
        const tube = (style: (i: number) => string, extra: number, dx = 0, dy = 0, thin = 1) => { for (let i = n - 1; i > 0; i--) { ctx.strokeStyle = style(i); ctx.lineWidth = Math.max(1, width(i) * thin + extra); ctx.beginPath(); ctx.moveTo(pts[i].x + dx, pts[i].y + dy); if (next(i)) ctx.lineTo(pts[i - 1].x + dx, pts[i - 1].y + dy); else ctx.lineTo(pts[i].x + dx + 0.01, pts[i].y + dy); ctx.stroke(); } };
        ctx.globalAlpha = (ghost ? 0.5 + 0.14 * Math.sin(t * 12) : 1) * (1 - deathT * 0.55);
        // tail flame
        if (!dying) { const e = pts[n - 1], a = pts[Math.max(0, n - 2)], ang = Math.atan2(e.y - a.y, e.x - a.x), z = C * (0.75 + 0.18 * Math.sin(t * 17)); ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(ang); for (const [k, c] of [[1.3, INK], [1, st.mark], [0.55, "#fff"]] as const) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-C * 0.1, -C * 0.2 * k); ctx.quadraticCurveTo(z * 0.6 * k, -C * 0.26 * k, z * k, Math.sin(t * 13) * C * 0.13); ctx.quadraticCurveTo(z * 0.6 * k, C * 0.26 * k, -C * 0.1, C * 0.2 * k); ctx.fill(); } ctx.restore(); }
        const body = dying ? "#ff4f6d" : st.body, dark = dying ? "#8f1735" : st.dark;
        const h = pts[0], v = VEC[s.dir], R = C * (0.5 + s.eatPulse * 0.12), face = Math.atan2(v.y, v.x);
        const skull = () => { ctx.beginPath(); ctx.moveTo(-R * 0.9, -R * 0.75); ctx.quadraticCurveTo(R * 0.2, -R * 1.25, R * 1.15, -R * 0.42); ctx.quadraticCurveTo(R * 1.42, 0, R * 1.15, R * 0.42); ctx.quadraticCurveTo(R * 0.2, R * 1.25, -R * 0.9, R * 0.75); ctx.closePath(); };
        // The head's outline goes under the body, so no line cuts across the neck.
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(face); skull(); ctx.lineWidth = ink * 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
        tube(() => INK, ink * 2); tube(() => dark, 0); tube(() => body, 0, -C * 0.05, -C * 0.07, 0.7);
        ctx.fillStyle = dying ? "#ffd0d8" : st.mark;
        for (let i = 2; i < n; i += 2) { const r = width(i) * 0.2; ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y - r); ctx.lineTo(pts[i].x + r, pts[i].y); ctx.lineTo(pts[i].x, pts[i].y + r); ctx.lineTo(pts[i].x - r, pts[i].y); ctx.fill(); }
        // head
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(face);
        skull(); ctx.fillStyle = body; ctx.fill();
        ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-R * 0.8, R * 0.72); ctx.quadraticCurveTo(R * 0.2, R * 1.1, R * 1.1, R * 0.4); ctx.quadraticCurveTo(R * 0.3, R * 0.5, -R * 0.8, R * 0.3); ctx.fill();
        for (const side of [-1, 1]) {
          const ex = R * 0.42, ey = side * R * 0.5;
          if (dying) { ctx.strokeStyle = INK; ctx.lineWidth = C * 0.09; const q = C * 0.1; ctx.beginPath(); ctx.moveTo(ex - q, ey - q); ctx.lineTo(ex + q, ey + q); ctx.moveTo(ex + q, ey - q); ctx.lineTo(ex - q, ey + q); ctx.stroke(); }
          else { const blink = Math.sin(t * 0.9) > 0.985 ? 0.15 : 1; ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(ex, ey, R * 0.37, R * 0.27 * blink + 1, side * 0.35, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex + R * 0.03, ey, R * 0.27, R * 0.17 * blink, side * 0.35, 0, 7); ctx.fill(); ctx.fillStyle = st.mark; ctx.beginPath(); ctx.arc(ex + R * 0.12, ey, R * 0.12 * blink, 0, 7); ctx.fill(); }
        }
        ctx.restore(); ctx.globalAlpha = 1;
      }
      s.eatPulse = Math.max(0, s.eatPulse - dt * 4);

      // Particles
      ctx.globalCompositeOperation = "lighter";
      s.particles = s.particles.filter(p => {
        p.life -= dt * 1.6;
        if (p.life <= 0) return false;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        return true;
      });
      ctx.globalCompositeOperation = "source-over";

      // Score pop-ups
      ctx.textAlign = "center";
      ctx.font = `italic 900 ${Math.round(C * 1.05)}px Montserrat, sans-serif`;
      s.popups = s.popups.filter(p => {
        p.life -= dt * 1.4;
        if (p.life <= 0) return false;
        p.y -= dt * C * 2;
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.lineWidth = C * 0.26; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        return true;
      });
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [boardPx, freeCell, setStat]);

  const changeMode = (m: Mode) => { if (status === "playing" || status === "paused" || status === "dying") return; setMode(m); setBest(readBest(m)); };
  const dpad = (d: Dir, Icon: typeof ChevronUp, cls: string) => (
    <button
      type="button"
      aria-label={d}
      onClick={() => turn(d)}
      className={`${cls} h-14 w-14 rounded-xl border-[3px] border-[#05040f] bg-[#231d5a] flex items-center justify-center text-white active:translate-y-0.5 active:bg-pink-500`}
    >
      <Icon size={22} />
    </button>
  );

  return (
    <section className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden pt-36 md:pt-24 pb-10 page-transition">
      <ArcadeBackdrop />

      <div className="relative z-10 flex flex-col items-center gap-3">
        <h2 className="arcade-title-sm">Snake <b>Glide</b></h2>
        <div className="flex flex-wrap justify-center gap-2 text-xs">
          <div className="arcade-chip tabular-nums"><span className="text-white/45">Score</span> <b key={score} className="inline-block text-pink-300" style={{ animation: "snakeBump 0.3s ease-out" }}>{score}</b></div>
          <div className="arcade-chip tabular-nums"><Trophy size={12} className="text-amber-300" /> <b className="text-amber-300">{best}</b></div>
          {status === "playing" || status === "paused"
            ? <button type="button" onClick={togglePause} aria-label="Pause" className="arcade-chip">{status === "paused" ? <Play size={14} /> : <Pause size={14} />}</button>
            : <>
                <button type="button" className="arcade-chip" aria-pressed={mode === "walls"} onClick={() => changeMode("walls")}><Square size={12} /> Walls</button>
                <button type="button" className="arcade-chip" aria-pressed={mode === "endless"} onClick={() => changeMode("endless")}><Endless size={14} /> Endless</button>
              </>}
          <MuteButton />
        </div>
        <div className="flex h-7 items-center gap-3 text-xs font-extrabold" style={{ width: boardPx }}>
          <div className="flex-1" style={{ opacity: combo > 1 ? 1 : 0.25 }}>
            <span className="italic text-cyan-300">Combo x{Math.max(1, combo)}</span>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-sm bg-black/60"><div ref={comboBar} className="h-full origin-left bg-cyan-300" style={{ transform: "scaleX(0)" }} /></div>
          </div>
          <div className="flex-1 text-right" style={{ opacity: power ? 1 : 0.25, color: power ? POWERS[power].color : "#fff" }}>
            <span className="italic">{power ? POWERS[power].label : "No power"}</span>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-sm bg-black/60">{power && <div ref={powerBar} className="h-full origin-right" style={{ background: POWERS[power].color }} />}</div>
          </div>
        </div>

        <div ref={shakeRef} className="fade-in-up delay-200" style={{ opacity: 0 }}>
          <div
            className="arcade-frame"
          >
            <div
              className="relative overflow-hidden touch-none cursor-pointer"
              style={{ width: boardPx, height: boardPx }}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onClick={() => { const st = g.current.status; if (st === "ready" || st === "over") start(); }}
            >
              <canvas ref={canvasRef} className="block" />

              {status !== "playing" && status !== "dying" && (
                <div className="arcade-panel">
                  {status === "over" ? (
                    <>
                      <p className="arcade-slam">{newBest ? "New best!" : "Wasted"}</p>
                      <p className="text-4xl font-black italic tabular-nums text-white">{score}</p>
                      <p className="max-w-[260px] text-xs font-medium text-white">{savageMsg}</p>
                      <p className="max-w-[250px] text-[11px] italic text-white/60">{scoreRoast}</p>
                      <p className="arcade-go">Tap or Space to try again</p>
                    </>
                  ) : status === "paused" ? (
                    <><p className="arcade-slam">Paused</p><p className="text-xs text-white/70">Space, P or tap to go on</p></>
                  ) : (
                    <>
                      <p className="arcade-slam">Hungry?</p>
                      <p className="max-w-[270px] text-xs text-white/80">Eat fast to build a combo. Every 5th cherry brings a power, every 8th a new garden.</p>
                      <p className="arcade-go">Tap or Space to start</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile D-pad */}
        <div className="md:hidden grid grid-cols-3 gap-2 mt-1 fade-in-up delay-300" style={{ opacity: 0 }}>
          <div />{dpad("up", ChevronUp, "")}<div />
          {dpad("left", ChevronLeft, "")}
          <div className="w-14 h-14" />
          {dpad("right", ChevronRight, "")}
          <div />{dpad("down", ChevronDown, "")}<div />
        </div>
      </div>

      <style>{`
        @keyframes snakeBump { 0% { transform: scale(1.5); color: #fff; } 100% { transform: scale(1); } }
      `}</style>
    </section>
  );
};

export default SnakeGame;
