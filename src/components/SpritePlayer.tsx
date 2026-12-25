import { useEffect, useRef } from "react";

interface SpritePlayerProps {
  src: string;
  cols: number;
  rows: number;
  /** Milliseconds each frame stays on screen. */
  frameMs: number;
  loop?: boolean;
  playing?: boolean;
  onEnd?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Plays a sprite sheet on a canvas, in plain frame order (1, 2, 3…).
 * Stops drawing while off screen or in a hidden tab, and holds frame 1 under reduced motion.
 */
const SpritePlayer = ({ src, cols, rows, frameMs, loop = true, playing = true, onEnd, className, style }: SpritePlayerProps) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const total = cols * rows;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, start = 0, shown = -1, visible = true, dead = false;

    const img = new Image();
    const draw = (f: number) => {
      if (f === shown) return;
      shown = f;
      const w = img.naturalWidth / cols, h = img.naturalHeight / rows;
      if (canvas.width !== Math.round(w) || canvas.height !== Math.round(h)) { canvas.width = Math.round(w); canvas.height = Math.round(h); }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (f % cols) * w, Math.floor(f / cols) * h, w, h, 0, 0, canvas.width, canvas.height);
    };
    const tick = (now: number) => {
      if (!start) start = now;
      const n = Math.floor((now - start) / frameMs);
      if (!loop && n >= total) { endRef.current?.(); return; }
      draw(n % total);
      raf = requestAnimationFrame(tick);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (!dead && playing && !still && visible) raf = requestAnimationFrame(tick);
    };
    img.onload = () => { if (dead) return; draw(0); if (playing && still && !loop) endRef.current?.(); else run(); };
    img.onerror = () => { if (!dead && playing && !loop) endRef.current?.(); };
    img.src = src;

    const io = loop ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (img.complete) run(); }) : null;
    io?.observe(canvas);
    return () => { dead = true; cancelAnimationFrame(raf); io?.disconnect(); };
  }, [src, cols, rows, frameMs, loop, playing]);

  return <canvas ref={ref} aria-hidden="true" className={className} style={style} />;
};

export default SpritePlayer;
