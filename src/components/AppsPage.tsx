import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { BIOPULSE_URL } from "@/lib/biopulse";
import { SHATTERED_CROWNS_URL } from "@/lib/shatteredCrowns";
import { cover } from "@/lib/covers";
import { MY_GALLERY_APK, WEB_TOOLS_URL } from "@/lib/downloads";
import SceneGlow from "./SceneGlow";
import Scene from "./Scene";
import LiveSprite from "./LiveSprite";
import bg from "@/assets/art/bg-apps.webp";
import bgMd from "@/assets/art/bg-apps-md.webp";
import qr from "@/assets/pulsedeck/upi-qr.png";
import jarSheet from "@/assets/apps/donate-jar-sheet.webp";
const BASE = import.meta.env.BASE_URL;

const DOCUFLOW_APK = `${WEB_TOOLS_URL}docuflow/DocuFlow-1.3.0.apk`;
const NOVA_APK = `${WEB_TOOLS_URL}nova/NOVA-2.1.apk`;

const LOGOS = import.meta.glob<string>("../assets/apps/icons/*.webp", { eager: true, query: "?url", import: "default" });
const logo = (id: string) => LOGOS[`../assets/apps/icons/${id.replace("-windows", "")}.webp`];

type AppTile = { id: string; name: string; href: string };

/** Phone and Windows apps: tap to download. */
const APKS: AppTile[] = [
  { id: "aod", name: "PulseDeck AOD", href: `${BASE}downloads/pulsedeck/PulseDeck-AOD-1.4.apk` },
  { id: "pulsedeck", name: "PulseDeck", href: `${BASE}downloads/pulsedeck/PulseDeck-Android-2.8.apk` },
  { id: "bl1nk", name: "BL1NK", href: `${BASE}downloads/BL1NK.apk` },
  { id: "gallery", name: "My Gallery", href: MY_GALLERY_APK },
  { id: "docuflow", name: "DocuFlow", href: DOCUFLOW_APK },
  { id: "ringshift", name: "RingShift", href: `${BASE}downloads/ringshift/RingShift-1.1.0.apk` },
  { id: "nova", name: "NOVA", href: NOVA_APK },
  { id: "mycloudpc", name: "My Cloud PC", href: `${BASE}downloads/mycloudpc/MyCloudPC-2.2.apk` },
  { id: "jarvis", name: "JARVIS Speaker", href: `${BASE}downloads/jarvis-speaker/JARVIS-Speaker-1.1.apk` },
  { id: "jarvis-windows", name: "JARVIS for Windows", href: `${BASE}downloads/jarvis-speaker/JARVIS-Speaker-Windows-Setup.exe` },
];

/** Everything that opens in the browser. */
const WEB: AppTile[] = [
  { id: "extension", name: "PulseDeck for Chrome", href: `${BASE}extension/` },
  { id: "inkdex", name: "Inkdex", href: `${WEB_TOOLS_URL}inkdex/` },
  { id: "pixelforge", name: "Pixelforge", href: `${WEB_TOOLS_URL}pixelforge/` },
  { id: "biopulse", name: "BioPulse", href: BIOPULSE_URL },
  { id: "crowns", name: "Shattered Crowns", href: SHATTERED_CROWNS_URL },
  { id: "nine17", name: "The 9:17", href: `${BASE}the-917/` },
  { id: "orbit", name: "Orbit Forge", href: `${BASE}orbit-forge/` },
  { id: "umbra", name: "Umbra Duel", href: `${BASE}umbra-duel/` },
  { id: "wallop", name: "Wallop Grumbo", href: `${BASE}wallop-grumbo/` },
];

/** Until an app has its own logo, its cover art stands in. */
const COVER: Record<string, string> = { extension: "pulsedeck" };

const Tile = ({ app, apk }: { app: AppTile; apk?: boolean }) => (
  <a
    href={app.href}
    download={apk || undefined}
    aria-label={`${apk ? "Download" : "Open"} ${app.name}`}
    className="group flex min-w-0 flex-col items-center gap-2.5 rounded-2xl p-2 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
  >
    <img src={logo(app.id) ?? cover(COVER[app.id] ?? app.id)} alt="" width={256} height={256} className="aspect-square w-full max-w-[112px] rounded-[24%] border border-white/10 object-cover transition-transform duration-150 group-hover:-translate-y-1" />
    <span className="line-clamp-2 text-sm font-semibold leading-tight text-foreground">{app.name}</span>
    <span className={`mt-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-[13px] sm:px-4 sm:text-sm font-semibold ${apk ? "bg-primary text-primary-foreground" : "border border-white/20 bg-black/50 text-foreground"}`}>
      {apk ? <Download className="h-4 w-4" aria-hidden /> : <ExternalLink className="h-4 w-4" aria-hidden />} {apk ? "Download" : "Open"}
    </span>
  </a>
);

const grid = "-mx-3 grid grid-cols-3 gap-x-1 gap-y-7 rounded-3xl border border-white/10 bg-background/85 px-1 py-5 sm:mx-0 sm:grid-cols-4 sm:gap-x-3 sm:px-4 lg:grid-cols-6";

const UPI_ID = "mailtoyukesh33-1@okicici";
const UPI_LINK = `upi://pay?pa=${UPI_ID}&pn=Yukesh%20Kumar&tn=Support%20YukeshWorks&cu=INR`;
const TIPS = ["Thanks, Sir!", "Ka-ching!", "Coin for the arcade!", "The jar is happy!", "Legend. 🪙"];
const FRAMES = 12;
const COLS = 6;
const ROWS = 4;

/** One jar, one sheet: frames 0-11 are the resting loop, 12-23 the coin drop, all drawn in the same spot. */
const TipJar = ({ drop }: { drop: number }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = (f: number) => {
      el.style.backgroundPosition = `${((f % COLS) * 100) / (COLS - 1)}% ${(Math.floor(f / COLS) * 100) / (ROWS - 1)}%`;
    };
    let f = drop > 0 ? FRAMES : 0;
    show(f);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) { show(0); return; }
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(el);
    const t = window.setInterval(() => {
      if (!visible) return;
      f = f === FRAMES * 2 - 1 || f === FRAMES - 1 ? 0 : f + 1;
      show(f);
    }, 90);
    return () => { window.clearInterval(t); io.disconnect(); };
  }, [drop]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="h-full w-full bg-no-repeat"
      style={{ backgroundImage: `url(${jarSheet})`, backgroundSize: `${COLS * 100}% ${ROWS * 100}%` }}
    />
  );
};

const DonateBox = () => {
  const [drop, setDrop] = useState(0);
  const busyUntil = useRef(0);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const tip = () => {
    if (Date.now() < busyUntil.current) return;
    busyUntil.current = Date.now() + FRAMES * 90;
    setMsg(TIPS[Math.floor(Math.random() * TIPS.length)]);
    setDrop((d) => d + 1);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(UPI_ID); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  return (
    <div className="panel mt-16 p-6 md:p-8">
      <h2 className="font-display text-2xl font-bold text-foreground">Donate</h2>
      <p className="mt-2 text-foreground/70 max-w-xl">
        Scan with any UPI app, or tap the jar.
      </p>
      <div className="mt-6 grid grid-cols-2 items-center gap-4 sm:flex sm:justify-center sm:gap-12">
        <button type="button" onClick={tip} aria-label="Tip a coin" className="relative mx-auto block w-32 h-32 sm:w-40 sm:h-40">
          <TipJar drop={drop} />
        </button>
        <img src={qr} alt="UPI QR code to donate to Yukesh Kumar" loading="lazy" className="mx-auto w-32 h-32 sm:w-40 sm:h-40 rounded-xl bg-white p-2" style={{ imageRendering: "pixelated" }} />
      </div>
      <p className="mt-3 h-5 text-center text-sm text-primary" aria-live="polite">{msg}</p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:mx-auto sm:max-w-md">
        <button type="button" onClick={tip} className="col-span-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">
          Tip a coin
        </button>
        <button type="button" onClick={copy} className="rounded-full border border-white/15 px-3 py-2.5 text-sm font-semibold text-foreground hover:border-primary sm:col-span-2">
          {copied ? "Copied" : "Copy UPI ID"}
        </button>
        <a href={UPI_LINK} className="rounded-full border border-white/15 px-3 py-2.5 text-center text-sm font-semibold text-foreground hover:border-primary sm:hidden">Pay with UPI</a>
      </div>
      <p className="mt-4 text-center text-xs text-foreground/50 break-all">{UPI_ID}</p>
    </div>
  );
};



const AppsPage = () => (
  <section className="page-transition relative min-h-[100svh] overflow-hidden bg-background px-5 pb-16">
    <Scene name="apps" src={bg} srcMd={bgMd} phoneFocus="76% 45%">
      <SceneGlow scene="apps" pic={bgMd} />
      <LiveSprite name="jelly" ms={105} x={64} y={21} w={11} move="drift" trip={14} />
      <LiveSprite name="jelly" ms={120} x={80} y={34} w={5} move="drift" trip={11} delay={5} />
      <LiveSprite name="koi" ms={95} x={104} y={24} w={7} move="cross" trip={31} delay={22} />
    </Scene>
    <div className="relative z-10 mx-auto max-w-4xl pt-28">
      <h1 className="mb-6 font-display text-3xl font-extrabold text-foreground">Apps</h1>
      <div className={grid}>{APKS.map((a) => <Tile key={a.id} app={a} apk />)}</div>
      <h2 className="mb-6 mt-14 font-display text-xl font-bold text-foreground">Open in browser</h2>
      <div className={grid}>{WEB.map((a) => <Tile key={a.id} app={a} />)}</div>
      <DonateBox />
      <p className="mt-12 text-center text-xs text-muted-foreground">Made by Yukesh Kumar · YukeshWorks</p>
    </div>
  </section>
);

export default AppsPage;
