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
  /** Keep only as many pixels as the element shows. Its CSS must set the width. */
  fit?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Plays a sprite sheet on a canvas, in plain frame order (1, 2, 3…).
 * Stops drawing while off screen or in a hidden tab, and holds frame 1 under reduced motion.
 */
const SpritePlayer = ({ src, cols, rows, frameMs, loop = true, playing = true, onEnd, fit = false, className, style }: SpritePlayerProps) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const total = cols * rows;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let timer = 0, start = 0, shown = -1, visible = true, dead = false, loaded = false;

    const img = new Image();
    let sheet: HTMLImageElement | ImageBitmap = img, sw = 0, sh = 0;
    const draw = (f: number) => {
      if (f === shown) return;
      shown = f;
      const w = sw / cols, h = sh / rows;
      if (canvas.width !== Math.round(w) || canvas.height !== Math.round(h)) { canvas.width = Math.round(w); canvas.height = Math.round(h); }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(sheet, (f % cols) * w, Math.floor(f / cols) * h, w, h, 0, 0, canvas.width, canvas.height);
    };
    // A frame lasts 40 to 110 ms, so wake up once per frame and not once per screen refresh.
    const tick = () => {
      if (dead) return;
      const now = performance.now();
      if (!start) start = now;
      const n = Math.floor((now - start) / frameMs);
      if (!loop && n >= total) { endRef.current?.(); return; }
      draw(n % total);
      timer = window.setTimeout(tick, frameMs - ((now - start) % frameMs) + 1);
    };
    const run = () => {
      window.clearTimeout(timer);
      if (!dead && playing && !still && visible && !document.hidden) tick();
    };
    const ready = () => { if (dead) return; draw(0); if (playing && still && !loop) endRef.current?.(); else run(); };
    img.onload = async () => {
      sw = img.naturalWidth; sh = img.naturalHeight;
      // Shrink the sheet to the size it is shown at: same look, a fraction of the memory.
      const want = Math.ceil(canvas.clientWidth * (window.devicePixelRatio || 1) * 1.05), have = sw / cols;
      if (fit && want > 8 && want < have * 0.85 && "createImageBitmap" in window) {
        const w = want * cols, h = Math.round((sh / rows) * (want / have)) * rows;
        const small = await createImageBitmap(img, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" }).catch(() => null);
        if (dead) { small?.close(); return; }
        if (small && small.width === w) { sheet = small; sw = w; sh = h; img.onload = null; img.src = ""; }
      }
      loaded = true;
      ready();
    };
    img.onerror = () => { if (!dead && playing && !loop) endRef.current?.(); };
    img.src = src;

    const io = loop ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (loaded) run(); }) : null;
    io?.observe(canvas);
    const wake = () => { if (loaded) run(); };
    document.addEventListener("visibilitychange", wake);
    return () => { dead = true; window.clearTimeout(timer); io?.disconnect(); document.removeEventListener("visibilitychange", wake); if ("close" in sheet) sheet.close(); };
  }, [src, cols, rows, frameMs, loop, playing, fit]);

  return <canvas ref={ref} aria-hidden="true" className={className} style={style} />;
};

export default SpritePlayer;
