import { useState, useEffect, useCallback, memo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Linkedin, Instagram, Mail, MessageCircle } from "lucide-react";
import offlineCloud from "@/assets/offline-cloud.gif";
import PortfolioModal from "./PortfolioModal";
import ContactModal from "./ContactModal";
import SceneGlow from "./SceneGlow";
import Scene from "./Scene";
import HomeGirl from "./HomeGirl";
import MusicNotes from "./MusicNotes";
import bg from "@/assets/art/bg-home.webp";
import bgMd from "@/assets/art/bg-home-md.webp";
import AudioController from "./AudioController";
import ErrorPopups from "./ErrorPopups";
import { Magnetic, PointerTilt, ScrambleText } from "./HeroFx";

const formatTime = (date: Date) => date.toLocaleTimeString("en-US", {
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
});

const formatDate = (date: Date) => date.toLocaleDateString("en-US", {
  month: "short", day: "2-digit",
});

// Isolated so the per-second tick only re-renders the clock, not the whole hero.
const Clock = memo(() => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(new Date());
      // Align to the next whole second so digits flip on time without drift.
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000));
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="absolute bottom-5 right-5 z-20">
      <div className="flex flex-col items-end gap-0.5">
        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          {formatTime(now).split("").map((char, i) => (
            <span key={`${i}-${char}`} className="inline-block text-base md:text-lg text-foreground/60 tracking-[0.15em]" style={{ animation: char !== ":" && char !== " " ? "digitFlip 0.45s cubic-bezier(0.16, 1, 0.3, 1)" : "none" }}>{char}</span>
          ))}
        </div>
        <span className="text-[10px] font-heading tracking-[0.3em] uppercase text-muted-foreground/30">{formatDate(now)}</span>
      </div>
      <style>{`
        @keyframes digitFlip {
          0% { transform: translateY(-40%); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
});
Clock.displayName = "Clock";

const HomePage = () => {
  const [isPortfolioOpen, setIsPortfolioOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [beatIntensity, setBeatIntensity] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [contentVisible, setContentVisible] = useState(false);

  const handleBgLoaded = useCallback(() => {
    requestAnimationFrame(() => setContentVisible(true));
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleBeat = useCallback((intensity: number) => {
    setBeatIntensity(intensity);
    window.setTimeout(() => setBeatIntensity(0), 150);
  }, []);

  return (
    <section className="min-h-screen flex items-center relative overflow-hidden page-transition">
      <Scene name="home" src={bg} srcMd={bgMd} focus="100% 8%" phoneFocus="62% 0%" onLoaded={handleBgLoaded}><HomeGirl /><SceneGlow scene="home" pic={bgMd} /><MusicNotes /></Scene>
      {beatIntensity > 0 && <div className="absolute inset-0 bg-primary/10 pointer-events-none" style={{ opacity: beatIntensity * 0.4 }} />}
      <AudioController onBeat={handleBeat} />

      <ErrorPopups ready={contentVisible} />

      <div className="container mx-auto px-6 relative z-10 pt-24 pb-20 md:pb-8 hero-pad pointer-events-none">
        <PointerTilt className="w-fit max-w-full [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <div
            className="inline-flex items-center gap-2 mb-5 px-3 py-1.5 rounded-2xl glass text-[10px] font-heading tracking-[0.2em] uppercase border-2 border-foreground/20 transition-all duration-500 ease-out"
            style={{ opacity: contentVisible ? 1 : 0, transform: contentVisible ? "translateX(0)" : "translateX(-30px)", transitionDelay: "200ms" }}
          >
            {!isOnline ? (
              <><img src={offlineCloud} alt="Offline" className="w-5 h-5" /><span className="text-muted-foreground">Offline</span></>
            ) : (
              <><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /><span className="text-green-400">Online</span></>
            )}
          </div>

          <h1 className="relative leading-none" aria-label="Hi, I'm Yukesh Kumar">
            <span
              className="mb-3 block font-heading text-xl font-extrabold text-foreground/90 md:text-3xl"
              style={{ opacity: contentVisible ? 1 : 0, transform: contentVisible ? "none" : "translateY(14px)", transition: "all 0.5s ease-out 0.3s" }}
              aria-hidden="true"
            >
              Hi, I'm
            </span>
            <span className={`hero-name ${contentVisible ? "is-in" : ""}`} aria-hidden="true">
              <span className="hero-line hero-line-1" data-text="YUKESH"><ScrambleText text="YUKESH" play={contentVisible} duration={700} /></span>
              <span className="hero-line hero-line-2" data-text="KUMAR"><ScrambleText text="KUMAR" play={contentVisible} duration={900} /></span>
            </span>
          </h1>

          <p
            className="text-foreground/75 text-base md:text-lg mt-6 max-w-md leading-relaxed font-medium transition-all duration-500 ease-out font-mono"
            style={{ textShadow: "1px 1px 0px rgba(0,0,0,0.1)", opacity: contentVisible ? 1 : 0, transform: contentVisible ? "translateX(0)" : "translateX(-20px)", transitionDelay: "500ms", letterSpacing: "0.05em" }}
          >
            Lost in thoughts, found in creativity.
          </p>

          <div
            className="flex flex-wrap items-start gap-3 mt-6 transition-all duration-500 ease-out"
            style={{ opacity: contentVisible ? 1 : 0, transform: contentVisible ? "translateX(0)" : "translateX(30px)", transitionDelay: "650ms" }}
          >
            <Magnetic>
            <button
              type="button"
              onClick={() => setIsPortfolioOpen(true)}
              className="px-5 py-2.5 rounded-2xl bg-primary text-primary-foreground text-xs font-heading uppercase tracking-[0.2em] hover:scale-105 active:scale-95 transition-transform duration-200 border-3 border-black"
              style={{ boxShadow: "3px 3px 0px rgba(0,0,0,0.3)" }}
            >
              View Work
            </button>
            </Magnetic>
            <Magnetic>
            <button
              type="button"
              onClick={() => setIsContactOpen(true)}
              className="px-5 py-2.5 rounded-2xl glass text-xs font-heading uppercase tracking-[0.2em] hover:bg-primary/10 hover:scale-105 active:scale-95 transition-all duration-200 border-2 border-foreground/30"
              style={{ boxShadow: "3px 3px 0px rgba(0,0,0,0.1)" }}
            >
              Contact
            </button>
            </Magnetic>
            <Magnetic>
            <a
              href="https://t.me/Yukesh_tg"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-2xl glass text-xs font-heading uppercase tracking-[0.2em] hover:bg-primary/10 hover:scale-105 active:scale-95 transition-all duration-200 border-2 border-foreground/30 inline-flex items-center justify-center"
            >
              Telegram
            </a>
            </Magnetic>
          </div>

          <div
            className="mt-5 flex flex-wrap gap-4 transition-all duration-500 ease-out"
            style={{ opacity: contentVisible ? 1 : 0, transform: contentVisible ? "none" : "translateY(24px)", transitionDelay: "780ms" }}
          >
            <Link to="/services" className="win-card win-card-hot">
              <span className="win-bar"><span>New</span><i aria-hidden="true" /></span>
              <span className="win-body">
                <strong>Digital Services <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></strong>
                <small>Resumes, posters and QR menus</small>
              </span>
            </Link>
            <a href="https://yukeshworks.github.io/bio-pulse/" target="_blank" rel="noopener noreferrer" className="win-card">
              <span className="win-bar"><span>Live</span><i aria-hidden="true" /></span>
              <span className="win-body">
                <strong>BioPulse <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></strong>
                <small>Daily biotech news</small>
              </span>
            </a>
          </div>

          <div
            className="flex items-center gap-3 mt-8 text-muted-foreground transition-all duration-500 ease-out"
            style={{ opacity: contentVisible ? 1 : 0, transform: contentVisible ? "translateX(0)" : "translateX(-25px)", transitionDelay: "800ms" }}
          >
            <span className="text-[10px] font-heading tracking-[0.3em] uppercase opacity-70">Connect</span>
            <div className="w-8 h-0.5 bg-foreground/30 rounded-full" />
            <div className="flex gap-2">
              <a aria-label="LinkedIn" href="https://www.linkedin.com/in/yukesh-kumar-a01647322" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-xl glass flex items-center justify-center hover:scale-110 hover:text-primary transition-all duration-200 border-2 border-foreground/20"><Linkedin className="w-4 h-4" /></a>
              <a aria-label="Instagram" href="https://instagram.com/yuk3shh" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-xl glass flex items-center justify-center hover:scale-110 hover:text-primary transition-all duration-200 border-2 border-foreground/20"><Instagram className="w-4 h-4" /></a>
              <a aria-label="Email" href="mailto:mailtoyukesh33@gmail.com" className="w-8 h-8 rounded-xl glass flex items-center justify-center hover:scale-110 hover:text-primary transition-all duration-200 border-2 border-foreground/20"><Mail className="w-4 h-4" /></a>
              <a aria-label="WhatsApp" href="https://wa.me/918189936361" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-xl glass flex items-center justify-center hover:scale-110 hover:text-primary transition-all duration-200 border-2 border-foreground/20"><MessageCircle className="w-4 h-4" /></a>
            </div>
          </div>
        </PointerTilt>
      </div>

      <Clock />

      <PortfolioModal isOpen={isPortfolioOpen} onClose={() => setIsPortfolioOpen(false)} />
      <ContactModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </section>
  );
};

export default HomePage;
