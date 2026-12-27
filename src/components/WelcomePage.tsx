import { lazy, Suspense, useCallback, useState, useEffect, useRef } from "react";
import { ArrowLeft, ChevronRight, Download, ExternalLink, Folder, Loader2 } from "lucide-react";
import projectsFolder from "@/assets/projects-folder.jpg";
import { saveLockedFile, type LockerItem } from "@/lib/locker";

const VaultGallery = lazy(() => import("@/components/VaultGallery"));
const LOGOS = import.meta.glob<string>("../assets/apps/icons/*.webp", { eager: true, query: "?url", import: "default" });
const LOCK_AFTER = 5 * 60_000;

interface WelcomePageProps {
  files: LockerItem[];
  onBack: () => void;
}

const TITLE = "Welcome, Agent.";

/*
 * Entrance sequence (phase):
 * 1 hands slide in from both sides   2 folder pops in with a glow
 * 3 title types out                   4 subtitle   5 file card
 */
const WelcomePage = ({ files, onBack }: WelcomePageProps) => {
  const [busy, setBusy] = useState(-1);
  const [error, setError] = useState("");
  const [galleryKey, setGalleryKey] = useState("");
  const closeGallery = useCallback(() => setGalleryKey(""), []);

  // Lock again after five quiet minutes, also when the phone was asleep or in another app.
  const lock = useRef(onBack);
  lock.current = onBack;
  const active = useRef(() => {});
  const stayOpen = useCallback(() => active.current(), []);
  useEffect(() => {
    let last = Date.now();
    let locked = false;
    const check = () => { if (!locked && Date.now() - last > LOCK_AFTER) { locked = true; lock.current(); } };
    const touch = () => { check(); last = Date.now(); };
    active.current = touch;
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach(e => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener("visibilitychange", check);
    const t = window.setInterval(check, 10_000);
    return () => { events.forEach(e => window.removeEventListener(e, touch)); document.removeEventListener("visibilitychange", check); window.clearInterval(t); };
  }, []);

  const save = async (item: LockerItem, i: number) => {
    if (!item.file || busy >= 0) return;
    setBusy(i);
    setError("");
    try { await saveLockedFile(item.file); } catch { setError(`${item.title} didn't download. Check your connection and try again.`); }
    setBusy(-1);
  };
  const [imgLoaded, setImgLoaded] = useState(false);
  const [phase, setPhase] = useState(0);
  const [typed, setTyped] = useState(0);

  // Start even if the image is slow, so the page never sits empty.
  useEffect(() => {
    const t = window.setTimeout(() => setImgLoaded(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!imgLoaded) return;
    const timers = [
      window.setTimeout(() => setPhase(1), 100),
      window.setTimeout(() => setPhase(2), 950),
      window.setTimeout(() => setPhase(3), 1400),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [imgLoaded]);

  // Typewriter for the title, then reveal the rest.
  useEffect(() => {
    if (phase < 3) return;
    if (typed < TITLE.length) {
      const t = window.setTimeout(() => setTyped(n => n + 1), 55);
      return () => window.clearTimeout(t);
    }
    const a = window.setTimeout(() => setPhase(p => Math.max(p, 4)), 150);
    const b = window.setTimeout(() => setPhase(p => Math.max(p, 5)), 450);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [phase, typed]);

  const ease = "cubic-bezier(0.16, 1, 0.3, 1)";

  return (
    <section className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden pt-32 pb-16"
      style={{ background: "#000" }}>

      {/* Back */}
      <button
        onClick={onBack}
        className="absolute top-24 left-6 px-4 py-2 rounded-full flex items-center gap-2 text-white/60 hover:text-white transition-all duration-300 hover:scale-105 z-20"
        style={{
          background: "rgba(0,0,0,0.5)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255,255,255,0.1)",
        }}
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="text-sm">Lock</span>
      </button>

      {/* Artwork sits in the flow above the text, so nothing overlaps. */}
      <div
        className="relative w-[min(94vw,880px)] select-none pointer-events-none"
        style={{
          aspectRatio: "734 / 336",
          // Feather the artwork's edges into the page so no rectangle shows.
          WebkitMaskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)",
          maskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)",
        }}
        aria-hidden="true"
      >
        <img src={projectsFolder} alt="" className="hidden" onLoad={() => setImgLoaded(true)} />

        {/* Left hand */}
        <img
          src={projectsFolder}
          alt=""
          className="absolute inset-0 w-full h-full"
          style={{
            clipPath: "inset(0 56% 0 0)",
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? "translateX(0)" : "translateX(-12%)",
            transition: `opacity 0.9s ${ease}, transform 1.1s ${ease}`,
          }}
        />
        {/* Right hand */}
        <img
          src={projectsFolder}
          alt=""
          className="absolute inset-0 w-full h-full"
          style={{
            clipPath: "inset(0 0 0 53%)",
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? "translateX(0)" : "translateX(12%)",
            transition: `opacity 0.9s ${ease}, transform 1.1s ${ease}`,
          }}
        />

        {/* Folder */}
        <img
          src={projectsFolder}
          alt=""
          className="absolute inset-0 w-full h-full"
          style={{
            clipPath: "inset(0 47% 0 44%)",
            transformOrigin: "47.5% 50%",
            opacity: phase >= 2 ? 1 : 0,
            transform: phase >= 2 ? "scale(1)" : "scale(0.4)",
            transition: "opacity 0.4s ease-out, transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)",
            animation: phase >= 3 ? "welcomeFloat 4s ease-in-out infinite 0.7s" : "none",
          }}
        />
        {/* Glow over the folder (screen blend lights it without hiding it) */}
        <div
          className="absolute rounded-full"
          style={{
            left: "47.5%",
            top: "50%",
            width: "18%",
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            background: "radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(56,189,248,0.08) 45%, transparent 70%)",
            opacity: phase >= 2 ? 1 : 0,
            transition: "opacity 0.8s ease-out",
            mixBlendMode: "screen",
            animation: phase >= 2 ? "welcomeGlow 3s ease-in-out infinite" : "none",
          }}
        />

      </div>

      <div className="relative z-10 flex flex-col items-center px-6 max-w-lg w-full mx-auto text-center mt-6">
        {/* Title */}
        <h1
          className="font-display text-2xl md:text-4xl font-extrabold tracking-tight text-white mb-2 min-h-[1.3em]"
          style={{ textShadow: "0 2px 20px rgba(0,0,0,0.5)" }}
          aria-label={TITLE}
        >
          <span aria-hidden="true">{TITLE.slice(0, typed)}</span>
          <span
            aria-hidden="true"
            className="inline-block w-[0.08em] h-[0.9em] ml-1 align-[-0.05em] bg-sky-400"
            style={{
              opacity: phase >= 3 ? 1 : 0,
              animation: "welcomeCaret 1s steps(1) infinite",
            }}
          />
        </h1>

        {/* Subtitle */}
        <p
          className="text-white/50 text-sm md:text-base mb-8 tracking-wide"
          style={{
            opacity: phase >= 4 ? 1 : 0,
            transform: `translateY(${phase >= 4 ? 0 : 12}px)`,
            transition: `opacity 0.7s ${ease}, transform 0.7s ${ease}`,
          }}
        >
          Access your classified files below.
        </p>

        <ul className="w-full max-w-sm space-y-3">
          {files.map((item, i) => {
            const icon = item.icon && LOGOS[`../assets/apps/icons/${item.icon}.webp`];
            const Action = busy === i ? Loader2 : item.app ? ChevronRight : item.href ? ExternalLink : Download;
            const body = (
              <>
                {icon
                  ? <img src={icon} alt="" width={256} height={256} className="h-12 w-12 rounded-[24%] border border-white/10" />
                  : <span className="grid h-12 w-12 place-items-center rounded-[24%] border border-white/10 text-sky-300"><Folder size={22} aria-hidden /></span>}
                <span className="min-w-0 flex-1">
                  <span className="mb-1 block font-display text-sm font-bold tracking-wide text-white">{item.title}</span>
                  <span className="block text-xs text-white/60">{busy === i ? "Downloading and unlocking…" : item.note}</span>
                </span>
                <Action className={`h-4 w-4 shrink-0 text-white/60 group-hover:text-white ${busy === i ? "animate-spin" : ""}`} aria-hidden />
              </>
            );
            const cls = "group flex w-full items-center gap-4 rounded-xl border border-white/10 bg-black/50 p-4 text-left transition-transform duration-300 hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400";
            return (
              <li
                key={item.title}
                style={{
                  opacity: phase >= 5 ? 1 : 0,
                  transform: `translateY(${phase >= 5 ? 0 : 20}px)`,
                  transition: `opacity 0.7s ${ease} ${i * 0.1}s, transform 0.7s ${ease} ${i * 0.1}s`,
                }}
              >
                {item.href
                  ? <a className={cls} href={item.href} target="_blank" rel="noopener noreferrer">{body}</a>
                  : <button type="button" className={cls} onClick={() => (item.app ? setGalleryKey(item.key ?? "") : save(item, i))} aria-busy={busy === i}>{body}</button>}
              </li>
            );
          })}
        </ul>
        <p role="alert" className="mt-4 min-h-[1.25rem] text-sm text-red-300">{error}</p>
      </div>

      {galleryKey && <Suspense fallback={null}><VaultGallery vaultKey={galleryKey} onClose={closeGallery} onActive={stayOpen} /></Suspense>}

      {/* Faint scanlines for the "classified" feel — on top so they cover the artwork evenly. */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.035] z-[5]"
        style={{ background: "repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 4px)" }}
      />

      {/* Bottom accent */}
      <div
        className="absolute bottom-10 left-1/2 -translate-x-1/2 h-px bg-white/15"
        style={{
          width: phase >= 5 ? 48 : 0,
          transition: `width 1s ${ease}`,
        }}
      />

      <style>{`
        @keyframes welcomeGlow {
          0%, 100% { opacity: 0.7; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.15); }
        }
        @keyframes welcomeFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2.5%); }
        }
        @keyframes welcomeCaret {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </section>
  );
};

export default WelcomePage;
