import { useEffect, useRef, useState } from "react";
import { Instagram, Linkedin } from "lucide-react";
import cutout from "@/assets/profile-cutout.webp";
import rim from "@/assets/profile-rim.webp";
import fireSheet from "@/assets/about-fire-sheet.webp";
import pixelEyes from "@/assets/pixel-eyes.gif";
import SpritePlayer from "./SpritePlayer";
import { navigate } from "@/lib/siteEvents";

const InfoSection = () => {
  const [ready, setReady] = useState(false);
  const man = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const hot = useRef<HTMLDivElement>(null);

  // The cursor is a light: the rim of the portrait burns white-hot near it, and the layers
  // shift against each other. Without a mouse the light travels around the outline by itself.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let raf = 0, dirty = false, mx = 0, my = 0, last = 0;
    const light = (x: number, y: number) => {
      hot.current?.style.setProperty("--mx", `${x}px`);
      hot.current?.style.setProperty("--my", `${y}px`);
    };
    const follow = () => {
      dirty = false;
      const r = man.current?.getBoundingClientRect();
      if (r) light(mx - r.left, my - r.top);
      const dx = mx / window.innerWidth - 0.5, dy = my / window.innerHeight - 0.5;
      if (word.current) word.current.style.transform = `translate(${dx * -34}px, ${dy * -18}px)`;
    };
    const onMove = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY;
      if (!dirty) { dirty = true; raf = requestAnimationFrame(follow); }
    };
    const orbit = (now: number) => {
      raf = requestAnimationFrame(orbit);
      if (now - last < 40 || !man.current) return;
      last = now;
      const a = now / 1100, w = man.current.offsetWidth, h = man.current.offsetHeight;
      light(w * (0.55 + 0.4 * Math.cos(a)), h * (0.34 + 0.24 * Math.sin(a)));
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });
    else raf = requestAnimationFrame(orbit);
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);

  const rimMask = { "--rim": `url(${rim})` } as React.CSSProperties;
  const delay = (s: number) => ({ "--d": `${s}s` }) as React.CSSProperties;

  return (
    <section className={`relative flex min-h-[100svh] flex-col overflow-hidden bg-background ${ready ? "about-in" : ""}`}>
      <div className="about-stage">
        <div ref={word} className="about-word" aria-hidden="true">
          {"VIBE".split("").map((c, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{c}</span>)}
        </div>
        <div ref={man} className="about-man" style={rimMask}>
          <img src={cutout} alt="Portrait of Yukesh" fetchPriority="high" decoding="async" onLoad={() => setReady(true)} onError={() => setReady(true)} />
          <div className="about-rim about-rim-tint" />
          <div className="about-rim about-rim-glow" />
          <div ref={hot} className="about-rim about-rim-hot" />
        </div>
        {/* In front of the portrait: hides where the photo ends at the sleeve. */}
        <SpritePlayer src={fireSheet} cols={3} rows={4} frameMs={83} className="about-fire" />
        <div className="about-shade" />
      </div>

      <div className="relative z-10 mt-auto w-full px-5 pb-16 pt-[56svh] md:px-[clamp(1.25rem,6vw,7rem)] md:pb-10 md:pt-[50vh]">
        <div className="max-w-[30rem]">
          <h1 className="about-rise font-display text-2xl font-extrabold leading-tight text-foreground md:text-4xl" style={delay(0.7)}>
            The guy you'll vibe with
          </h1>
          <p className="about-rise mt-3 text-base leading-relaxed text-foreground/80" style={delay(0.82)}>
            I mess around with whatever catches my attention. Kinda forgetful, a little off-minded. But hey, I'm easy to vibe with!
          </p>
          <div className="about-rise mt-5 flex flex-wrap items-center gap-x-6 gap-y-1" style={delay(0.94)}>
            <img src={pixelEyes} alt="" className="h-9 w-9 rounded-md" />
            <button type="button" className="about-link" onClick={() => navigate({ kind: "tab", tab: "ideas" })}>See what I'm building</button>
            <button type="button" className="about-link" onClick={() => navigate({ kind: "games-menu" })}>Play my games</button>
          </div>
          <div className="about-rise mt-2 flex flex-wrap items-center gap-x-6 gap-y-1" style={delay(1.06)}>
            <a className="about-link" href="https://instagram.com/yuk3shh" target="_blank" rel="noopener noreferrer"><Instagram size={16} aria-hidden="true" /> @yuk3shh</a>
            <a className="about-link" href="https://www.linkedin.com/in/yukesh-kumar-a01647322" target="_blank" rel="noopener noreferrer"><Linkedin size={16} aria-hidden="true" /> LinkedIn</a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default InfoSection;
