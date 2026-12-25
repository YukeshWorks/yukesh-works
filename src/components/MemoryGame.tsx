import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, RotateCcw, Star, Timer, Trophy } from "lucide-react";
import { ArcadeBackdrop, CreatureArt, MuteButton } from "./ArcadeParts";
import { CREATURES, creature, readSaved, save, sfx } from "@/lib/arcade";
import { unlock } from "@/lib/siteEvents";

/*
 * Memory Match with the site's drawn creatures: a card comes alive when it turns over.
 * Three sizes, streaks for pairs found in a row, and one peek per round.
 */

const LEVELS = [
  { id: "easy", label: "Easy", pairs: 6, cols: "grid-cols-3 sm:grid-cols-4", max: "max-w-[330px] sm:max-w-[430px]" },
  { id: "normal", label: "Normal", pairs: 8, cols: "grid-cols-4", max: "max-w-[430px]" },
  { id: "hard", label: "Hard", pairs: 12, cols: "grid-cols-4 md:grid-cols-6", max: "max-w-[350px] md:max-w-[580px]" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];
const bestKey = (l: LevelId) => (l === "normal" ? "yw-memory-best" : `yw-memory-best-${l}`);

const WIN = ["Took you long enough. My WiFi loaded faster.", "Even a goldfish would've done it in fewer moves.", "Your brain cell (singular) is celebrating.", "GG. But also, {moves} moves? Really?"];
const PERFECT = ["Okay, who told you where the cards were?", "{moves} moves?! Fine. You're actually good."];
const MISS = ["Were you even looking?", "That wasn't it, chief.", "Bro is just guessing at this point.", "Those two don't even look alike.", "Wrong. Again. Shocking.", "Did you close your eyes? Be honest."];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const starsFor = (moves: number, pairs: number) => (moves <= pairs * 1.5 ? 3 : moves <= pairs * 2.25 ? 2 : 1);

interface Card { key: number; id: string; up: boolean; done: boolean }

const CardBack = () => (
  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
    <rect width="100" height="100" fill="#1b1650" />
    <path d="M0 0H100L0 100Z" fill="#241d66" />
    <g fill="none" strokeWidth="3" strokeLinejoin="round">
      <path d="M50 14 86 50 50 86 14 50Z" stroke="#05040f" strokeWidth="8" /><path d="M50 14 86 50 50 86 14 50Z" stroke="#ff5fb0" />
      <path d="M50 30 70 50 50 70 30 50Z" fill="#2f2785" stroke="#7cf0ff" />
    </g>
    <path d="M50 38c2 7 5 10 12 12-7 2-10 5-12 12-2-7-5-10-12-12 7-2 10-5 12-12Z" fill="#fff" />
    {[[9, 9], [91, 9], [9, 91], [91, 91]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.2" fill="#8f7bff" />)}
  </svg>
);

const MemoryGame = () => {
  const [level, setLevel] = useState<LevelId>("normal");
  const L = LEVELS.find(l => l.id === level)!;
  const [cards, setCards] = useState<Card[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [locked, setLocked] = useState(true);
  const [won, setWon] = useState(false);
  const [peeked, setPeeked] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [round, setRound] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const [note, setNote] = useState<{ key: number; text: string; good: boolean } | null>(null);
  const [shake, setShake] = useState<number[]>([]);
  const [pop, setPop] = useState<number[]>([]);
  const [winMsg, setWinMsg] = useState("");
  const [best, setBest] = useState(0);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const clear = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  const deal = useCallback((l: LevelId) => {
    clear();
    const n = LEVELS.find(x => x.id === l)!.pairs, ids = shuffle(CREATURES.map(c => c.id)).slice(0, n);
    setCards(shuffle([...ids, ...ids]).map((id, key) => ({ key, id, up: false, done: false })));
    setOpen([]); setMoves(0); setStreak(0); setWon(false); setPeeked(false); setPeeking(false); setSecs(0); setStarted(false); setNote(null); setShake([]); setPop([]);
    setBest(readSaved(bestKey(l), 0)); setRound(r => r + 1); setLocked(true);
    later(() => setLocked(false), n * 2 * 32 + 420);
  }, []);
  useEffect(() => { deal(level); }, [deal, level]);

  useEffect(() => {
    if (!started || won) return;
    const t = window.setInterval(() => setSecs(s => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [started, won]);

  const say = (text: string, good: boolean) => setNote({ key: Date.now(), text, good });

  const flip = (key: number) => {
    const c = cards[key];
    if (locked || !c || c.up || c.done || open.length >= 2) return;
    setStarted(true); sfx.flip();
    const next = cards.map(x => (x.key === key ? { ...x, up: true } : x)), now = [...open, key];
    setCards(next); setOpen(now);
    if (now.length < 2) return;
    const m = moves + 1, [a, b] = now.map(k => next[k]);
    setMoves(m); setLocked(true);
    if (a.id === b.id) later(() => {
      const done = next.map(x => (x.id === a.id ? { ...x, done: true } : x)), s = streak + 1;
      setCards(done); setOpen([]); setLocked(false); setStreak(s); setPop([a.key, b.key]);
      later(() => setPop([]), 700);
      say(s > 1 ? `${creature(a.id).name}! ${s} in a row` : `${creature(a.id).name}!`, true);
      if (done.every(x => x.done)) {
        const st = starsFor(m, L.pairs);
        sfx.win(); setWon(true); setNote(null);
        if (st === 3) unlock("total-recall");
        setWinMsg(pick(st === 3 ? PERFECT : WIN).replace("{moves}", String(m)));
        if (!best || m < best) { setBest(m); save(bestKey(level), m); }
      } else sfx.pick(s);
    }, 430);
    else {
      setStreak(0);
      later(() => { setShake(now); sfx.wrong(); say(pick(MISS), false); }, 430);
      later(() => { setShake([]); setCards(p => p.map(x => (now.includes(x.key) ? { ...x, up: false } : x))); setOpen([]); setLocked(false); }, 1000);
    }
  };

  const peek = () => {
    if (locked || peeked || won || open.length) return;
    setPeeked(true); setPeeking(true); setLocked(true); setStarted(true); setMoves(m => m + 2); sfx.power();
    later(() => { setPeeking(false); setLocked(false); }, 1300);
  };

  const found = cards.filter(c => c.done).length / 2, stars = starsFor(moves, L.pairs);

  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 pb-10 pt-36 md:pt-24 page-transition">
      <ArcadeBackdrop />
      <div className="relative z-10 flex w-full flex-col items-center gap-3">
        <h2 className="arcade-title-sm">Memory <b>Match</b></h2>
        <div className="flex flex-wrap justify-center gap-2">
          {LEVELS.map(l => <button key={l.id} type="button" className="arcade-chip" aria-pressed={l.id === level} onClick={() => (l.id === level ? deal(level) : setLevel(l.id))}>{l.label}</button>)}
          <button type="button" className="arcade-chip disabled:opacity-40" onClick={peek} disabled={peeked || won} title="Show every card for a moment. Costs 2 moves."><Eye size={14} /> Peek</button>
          <MuteButton />
        </div>
        <div className="flex flex-wrap justify-center gap-2 text-xs">
          <div className="arcade-chip tabular-nums"><span className="text-white/45">Moves</span> <b className="text-pink-300">{moves}</b></div>
          <div className="arcade-chip tabular-nums"><Timer size={12} className="text-cyan-300" /> <b className="text-cyan-300">{fmt(secs)}</b></div>
          <div className="arcade-chip" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map(i => <Star key={i} size={13} className={i <= stars ? "fill-amber-300 text-amber-300" : "text-white/20"} />)}</div>
          {best > 0 && <div className="arcade-chip tabular-nums"><Trophy size={12} className="text-amber-300" /> <b className="text-amber-300">{best}</b></div>}
        </div>
        <div className={`h-2 w-full overflow-hidden rounded-sm border-2 border-[#05040f] bg-black/60 ${L.max}`}>
          <div className="h-full bg-gradient-to-r from-pink-400 to-cyan-300 transition-[width] duration-500" style={{ width: `${(found / L.pairs) * 100}%` }} />
        </div>

        <div className="relative w-full flex justify-center">
          <div key={round} className={`grid w-full gap-2 sm:gap-2.5 ${L.cols} ${L.max}`} style={{ perspective: 900 }}>
            {cards.map((c, i) => {
              const up = c.up || c.done || peeking, lively = c.up || pop.includes(c.key);
              return (
                <button key={c.key} type="button" onClick={() => flip(c.key)} disabled={c.done} aria-label={up ? creature(c.id).name : `Hidden card ${i + 1}`} className="mem-card" style={{ animationDelay: `${i * 32}ms` }}>
                  <span className={`mem-inner ${shake.includes(c.key) ? "mem-shake" : pop.includes(c.key) ? "mem-pop" : ""}`} style={{ transform: `rotateY(${up ? 180 : 0}deg)` }}>
                    <span className="mem-face"><CardBack /></span>
                    <span className={`mem-face mem-front ${c.done ? "is-done" : ""}`}>{up && <CreatureArt id={c.id} still={!lively} className="w-[84%]" />}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {won && (
            <div className={`arcade-panel mx-auto w-full rounded-xl ${L.max}`} style={{ background: "rgba(6, 4, 22, 0.84)" }}>
              <p className="arcade-slam">All found!</p>
              <div className="flex gap-1">{[1, 2, 3].map(i => <Star key={i} size={34} className={i <= stars ? "fill-amber-300 text-amber-300" : "text-white/20"} style={{ animation: `arcadeSlam 0.4s ease-out ${0.25 + i * 0.14}s both` }} />)}</div>
              <p className="max-w-[270px] text-sm text-white/80">{winMsg}</p>
              <p className="text-xs tabular-nums text-white/60">{moves} moves · {fmt(secs)}</p>
              <button type="button" className="arcade-go" onClick={() => deal(level)}>Deal again</button>
            </div>
          )}
        </div>
        <p key={note?.key} className={`h-6 text-sm font-bold ${note?.good ? "text-cyan-300" : "text-pink-300"}`} style={{ animation: note ? "memNote 1.9s ease-out both" : undefined }} aria-live="polite">{note?.text}</p>
        <button type="button" className="arcade-chip" onClick={() => deal(level)}><RotateCcw size={13} /> Shuffle and restart</button>
      </div>
    </section>
  );
};

export default MemoryGame;
