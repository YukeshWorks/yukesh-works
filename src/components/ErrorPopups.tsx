import { useCallback, useEffect, useRef, useState } from "react";
import errorSheet from "@/assets/error-shatter-sheet.webp";
import LiveSprite from "./LiveSprite";
import SpritePlayer from "./SpritePlayer";

/*
 * The hero art is full of error windows, so the page has some of its own:
 * click any empty part of the hero and one opens there. "OK" smashes it (12-frame sheet),
 * "Yes" smashes it and two more open.
 */

const MESSAGES = [
  "Too much curiosity detected",
  "Sleep.exe not found",
  "Creativity overflow",
  "Brain has 42 tabs open",
  "Vibe levels are critical",
  "Boredom was deleted",
  "Reality failed to load",
];
const MAX = 5;
const W = 380, H = 337;

interface Popup { id: number; x: number; y: number; msg: string; smashed: boolean }

const ErrorPopups = ({ ready }: { ready: boolean }) => {
  const [popups, setPopups] = useState<Popup[]>([]);
  const layer = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const touched = useRef(false);

  const open = useCallback((x: number, y: number) => {
    const box = layer.current?.getBoundingClientRect();
    if (!box) return;
    // Keep the visible window (about 250 × 145 inside the frame) on screen.
    const px = Math.min(Math.max(x, 135), box.width - 135);
    const py = Math.min(Math.max(y, 165), box.height - 95);
    const id = nextId.current++;
    setPopups(p => (p.filter(q => !q.smashed).length >= MAX ? p : [...p, { id, x: px, y: py, msg: MESSAGES[id % MESSAGES.length], smashed: false }]));
  }, []);

  // One window opens by itself, so people find out they can play with them.
  useEffect(() => {
    if (!ready || window.innerWidth < 1024) return;
    const t = window.setTimeout(() => {
      if (touched.current) return;
      // In front of the big hologram window in the picture, never over her.
      const pic = document.querySelector(".scene-move")?.getBoundingClientRect(), box = layer.current?.getBoundingClientRect();
      if (pic && box) open(pic.left - box.left + pic.width * 0.527, pic.top - box.top + pic.height * 0.33);
    }, 2200);
    return () => window.clearTimeout(t);
  }, [ready, open]);

  const smash = (p: Popup, more: boolean) => {
    touched.current = true;
    setPopups(all => all.map(q => (q.id === p.id ? { ...q, smashed: true } : q)));
    if (more) {
      window.setTimeout(() => open(p.x - 150, p.y - 70), 420);
      window.setTimeout(() => open(p.x + 130, p.y + 90), 560);
    }
  };

  return (
    <div
      ref={layer}
      className="absolute inset-0 z-[5]"
      onClick={e => {
        if (e.target !== e.currentTarget) return;
        touched.current = true;
        const r = e.currentTarget.getBoundingClientRect();
        open(e.clientX - r.left, e.clientY - r.top);
      }}
    >
      {ready && (
        <button
          type="button"
          aria-label="Poke the little window"
          className="home-pal"
          onClick={e => {
            touched.current = true;
            const r = e.currentTarget.getBoundingClientRect(), box = layer.current!.getBoundingClientRect();
            open(r.left - box.left + r.width / 2, r.top - box.top - 90);
          }}
        >
          <LiveSprite name="window" ms={85} />
        </button>
      )}
      {popups.map(p => (
        <div key={p.id} className="err-pop pointer-events-none absolute" style={{ left: p.x - W / 2, top: p.y - H / 2, width: W, height: H, zIndex: p.smashed ? 2 : 1 }}>
          <SpritePlayer
            src={errorSheet} cols={4} rows={3} frameMs={70} loop={false} playing={p.smashed}
            onEnd={() => setPopups(all => all.filter(q => q.id !== p.id))}
            className="absolute inset-0 h-full w-full"
          />
          {!p.smashed && (
            <div role="status" className="pointer-events-auto absolute flex flex-col justify-between" style={{ left: 152, top: 146, width: 150, height: 90 }}>
              <p className="pt-2 font-mono text-[12px] leading-snug text-white">{p.msg}</p>
              <div className="flex gap-2 pb-1">
                <button type="button" className="err-btn" onClick={() => smash(p, false)}>OK</button>
                <button type="button" className="err-btn" onClick={() => smash(p, true)}>Yes</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default ErrorPopups;
