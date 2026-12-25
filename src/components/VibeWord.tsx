import { useEffect, useRef } from "react";

const SLICES = 18;

/** One big word cut into slices that ripple sideways like a sound wave. Moving the mouse turns it up. */
const VibeWord = ({ text, play }: { text: string; play: boolean }) => {
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !play || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const parts = [...el.children] as HTMLElement[];
    let raf = 0, visible = true, energy = 1, lx = 0, ly = 0;
    const onMove = (e: PointerEvent) => {
      energy = Math.min(1, energy + Math.hypot(e.clientX - lx, e.clientY - ly) / 900);
      lx = e.clientX; ly = e.clientY;
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      energy *= 0.965;
      const t = now / 1000, amp = el.offsetHeight * (0.007 + energy * 0.075);
      parts.forEach((p, i) => {
        const wave = Math.sin(i * 0.75 - t * 7) * 0.65 + Math.sin(i * 1.9 + t * 11) * 0.35;
        p.style.transform = `translateX(${(wave * amp).toFixed(1)}px)`;
      });
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("pointermove", onMove); };
  }, [play]);

  return (
    <span ref={box} className={`vibe ${play ? "is-in" : ""}`}>
      {Array.from({ length: SLICES }, (_, i) => (
        // Slices overlap by a hair so no gaps show between them.
        <span key={i} style={{ clipPath: `inset(${(i / SLICES) * 100}% -20% ${Math.max(0, 100 - ((i + 1) / SLICES) * 100 - 0.4)}% -20%)` }}>{text}</span>
      ))}
    </span>
  );
};

export default VibeWord;
