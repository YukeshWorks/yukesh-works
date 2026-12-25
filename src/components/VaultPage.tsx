import { useState, useCallback, useRef, useEffect } from "react";
import { Sparkles, Brain, TreePalm, ArrowLeft, Joystick, Worm, Footprints, Rocket, Ghost, Swords, Castle } from "lucide-react";
import SnakeGame from "./SnakeGame";
import RainbowScratch from "./RainbowScratch";
import MemoryGame from "./MemoryGame";
import IslandCreator from "./IslandCreator";
import DinoGame from "./DinoGame";
import OrbitForgeGame from "./OrbitForgeGame";
import ChessGame from "./ChessGame";
import Nine17Game from "./Nine17Game";
import UmbraDuelGame from "./UmbraDuelGame";
import ShatteredCrownsGame from "./ShatteredCrownsGame";
import { KnightIcon } from "./chessPieces";
import LiveSprite from "./LiveSprite";
import VaultLamp from "./VaultLamp";
import { onNavigate, peekPending, clearPending, trackGame, type GameId } from "@/lib/siteEvents";
import { cover } from "@/lib/covers";
import SceneGlow from "./SceneGlow";
import Scene from "./Scene";
import gamesBg from "@/assets/art/bg-games.webp";
import gamesBgMd from "@/assets/art/bg-games-md.webp";

type VaultSection = "main" | "games-menu" | "snake" | "scratch" | "memory" | "island" | "dino" | "orbit" | "chess" | "nine17" | "umbra" | "crowns";

type IconComp = React.ComponentType<{ size?: number | string; className?: string; style?: React.CSSProperties }>;
const VAULT_ITEMS: { id: VaultSection; icon: IconComp; title: string; subtitle: string; accent: string }[] = [
  { id: "snake", icon: Worm, title: "Snake Glide", subtitle: "Eat, grow, don't crash", accent: "45, 212, 191" },
  { id: "scratch", icon: Sparkles, title: "Rainbow Scratch", subtitle: "Reveal hidden colors", accent: "232, 121, 249" },
  { id: "memory", icon: Brain, title: "Memory Match", subtitle: "Find all the pairs", accent: "167, 139, 250" },
  { id: "island", icon: TreePalm, title: "Island Creator", subtitle: "Build your paradise", accent: "56, 189, 248" },
  { id: "dino", icon: Footprints, title: "Chrome Dino", subtitle: "Jump the cactus", accent: "251, 191, 36" },
  { id: "chess", icon: KnightIcon, title: "Chess Arena", subtitle: "Play the computer or a friend online", accent: "245, 200, 107" },
  { id: "orbit", icon: Rocket, title: "Orbit Forge", subtitle: "Build rockets, fly the cosmos", accent: "255, 180, 84" },
  { id: "nine17", icon: Ghost, title: "The 9:17", subtitle: "A ghost story at a dead station", accent: "143, 196, 207" },
  { id: "umbra", icon: Swords, title: "Umbra Duel", subtitle: "Silhouette sword fights, 2 players", accent: "239, 108, 92" },
  { id: "crowns", icon: Castle, title: "Shattered Crowns", subtitle: "Six kingdoms at war for one crown", accent: "241, 194, 90" },
];

// Card that tilts toward the cursor and carries a spotlight under it.
const TiltCard = ({ item, index, onOpen }: { item: (typeof VAULT_ITEMS)[number]; index: number; onOpen: () => void }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
    el.style.transform = `perspective(700px) rotateX(${(0.5 - py) * 14}deg) rotateY(${(px - 0.5) * 16}deg) translateZ(6px)`;
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ""; };
  const Icon = item.icon;
  return (
    <div style={{ animation: `vaultCardIn 0.7s cubic-bezier(0.16,1,0.3,1) ${0.1 + index * 0.05}s both` }}>
      <button
        ref={ref}
        type="button"
        data-slash
        onClick={onOpen}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="game-card group"
        style={{ ["--accent" as string]: item.accent }}
      >
        <img src={cover(item.id)} alt="" loading="lazy" />
        <span className="game-card-text">
          <strong><Icon size={16} style={{ color: `rgb(${item.accent})` }} /> {item.title}</strong>
          <small>{item.subtitle}</small>
        </span>
      </button>
    </div>
  );
};

const VaultPage = () => {
  // A game picked in the command palette opens straight away.
  const [activeSection, setActiveSection] = useState<VaultSection>(() => {
    // Only look here: React may throw this render away and run it again. Cleared once mounted, below.
    const p = peekPending();
    return p?.kind === "game" ? p.game : p?.kind === "games-menu" ? "games-menu" : "main";
  });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [contentVisible, setContentVisible] = useState(false);

  // The Games button appears once the lamp has flickered on.
  const handleLampReady = useCallback(() => setContentVisible(true), []);

  useEffect(() => {
    if (activeSection !== "main" && activeSection !== "games-menu") trackGame(activeSection as GameId);
  }, [activeSection]);

  const navigateRef = useRef<(s: VaultSection) => void>(() => {});
  useEffect(() => {
    const p = peekPending();
    if (p?.kind === "game" || p?.kind === "games-menu") clearPending();
  }, []);
  useEffect(() => onNavigate(req => {
    if (req.kind === "game") { clearPending(); navigateRef.current(req.game); }
    if (req.kind === "games-menu") { clearPending(); navigateRef.current("games-menu"); }
  }), []);

  const navigateTo = (section: VaultSection) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveSection(section);
      setTimeout(() => setIsTransitioning(false), 50);
    }, 300);
  };

  navigateRef.current = navigateTo;

  const transClass = isTransitioning
    ? "animate-[pageFadeOut_0.3s_ease-in_forwards]"
    : "animate-[pageEnter_0.6s_cubic-bezier(0.16,1,0.3,1)_forwards]";

  const backButton = (target: VaultSection = "main") => (
    <button
      onClick={() => navigateTo(target)}
      className="fixed top-24 left-4 z-50 bg-black/60 backdrop-blur-sm border border-white/10 px-3 py-2 rounded-xl flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors"
    >
      <ArrowLeft size={16} />
      Back
    </button>
  );

  // Individual game views
  if (activeSection === "snake") {
    return <div className={transClass}>{backButton("games-menu")}<SnakeGame /></div>;
  }
  if (activeSection === "scratch") {
    return (
      <div className={transClass}>
        {backButton("games-menu")}
        <section className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden pt-28 md:pt-16 page-transition">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#2b0f3a_0%,#06050a_60%)]" />
          <div className="absolute top-1/4 right-1/5 w-72 h-72 bg-fuchsia-500/10 rounded-full blur-3xl animate-float-slow" />
          <div className="absolute bottom-1/4 left-1/5 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl animate-float-slow" style={{ animationDelay: "3s" }} />
          <div className="relative z-10 flex flex-col items-center gap-4 pt-8 pb-10">
            <div className="text-center mb-1 fade-in-up">
              <h2 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight">
                <span className="text-white">Rainbow</span>
                <span className="ml-2 bg-gradient-to-r from-rose-400 via-amber-300 to-sky-400 bg-clip-text text-transparent">Scratch</span>
              </h2>
              <p className="text-white/40 text-xs mt-1">Scratch the foil. Something colourful is hiding.</p>
            </div>
            <RainbowScratch />
          </div>
        </section>
      </div>
    );
  }
  if (activeSection === "memory") {
    return <div className={transClass}>{backButton("games-menu")}<MemoryGame /></div>;
  }
  if (activeSection === "island") {
    return <div className={transClass}>{backButton("games-menu")}<IslandCreator /></div>;
  }
  if (activeSection === "chess") {
    return <div className={transClass}>{backButton("games-menu")}<ChessGame /></div>;
  }
  if (activeSection === "umbra") {
    return <div className={transClass}>{backButton("games-menu")}<UmbraDuelGame /></div>;
  }
  if (activeSection === "crowns") {
    return <div className={transClass}>{backButton("games-menu")}<ShatteredCrownsGame /></div>;
  }
  if (activeSection === "nine17") {
    return <div className={transClass}>{backButton("games-menu")}<Nine17Game /></div>;
  }
  if (activeSection === "orbit") {
    return <div className={transClass}>{backButton("games-menu")}<OrbitForgeGame /></div>;
  }

  if (activeSection === "dino") {
    return <div className={transClass}>{backButton("games-menu")}<DinoGame /></div>;
  }

  // Games submenu
  if (activeSection === "games-menu") {
    return (
      <section className={`relative min-h-screen overflow-hidden bg-background px-5 pb-20 pt-40 md:pt-28 ${isTransitioning ? 'animate-[pageFadeOut_0.3s_ease-in_forwards]' : 'page-transition'}`}>
        <Scene name="games" src={gamesBg} srcMd={gamesBgMd} shade="center" phoneFocus="50% 30%"><SceneGlow scene="games" pic={gamesBgMd} /></Scene>
        {backButton("main")}
        <div className="relative z-10 mx-auto w-full max-w-6xl">
          <div className="fade-in-up mb-8 text-center">
            <div className="flex items-center justify-center gap-3 md:gap-8">
              <LiveSprite name="key" ms={95} className="w-12 shrink-0 md:w-20" move="float" trip={4} />
              <h2 className="page-title arcade-title">The <b>arcade</b></h2>
              <LiveSprite name="coin" ms={80} className="w-14 shrink-0 md:w-24" move="float" trip={4} delay={2} />
            </div>
            <p className="page-lede mx-auto">Ten games, all free. Pick one.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {VAULT_ITEMS.map((item, i) => (
              <TiltCard key={item.id} item={item} index={i} onOpen={() => navigateTo(item.id)} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Main vault entrance
  return (
    <section className={`min-h-screen flex flex-col items-center relative overflow-hidden page-transition ${isTransitioning ? 'animate-[pageFadeOut_0.3s_ease-in_forwards]' : ''}`}>
      <div className="absolute inset-0 bg-black" />
      <VaultLamp onReady={handleLampReady}>
        <div
          style={{
            opacity: contentVisible ? 1 : 0,
            transform: contentVisible ? "translateY(0) scale(1)" : "translateY(16px) scale(0.96)",
            transition: "opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1), transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <button
            onClick={() => navigateTo("games-menu")}
            className="vault-games-btn group relative rounded-xl px-8 py-3 flex items-center gap-3 cursor-pointer
                       hover:scale-[1.05] active:scale-[0.95] transition-transform duration-300"
          >
            <Joystick className="relative text-white/70 group-hover:text-white transition-colors duration-300 group-hover:-rotate-12" size={18} />
            <span className="relative font-display text-sm font-bold text-white/85 group-hover:text-white transition-colors duration-300 tracking-widest uppercase">
              Games
            </span>
          </button>
        </div>
      </VaultLamp>
    </section>
  );
};

export default VaultPage;
