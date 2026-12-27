import { useEffect, useRef, useState } from "react";
import { BellRing, Castle, Download, ExternalLink, FileSearch, FileText, FlaskConical, Gamepad2, ImageUpscale, Images, Smartphone, Monitor } from "lucide-react";
import { navigate } from "@/lib/siteEvents";
import { BIOPULSE_URL } from "@/lib/biopulse";
import { SHATTERED_CROWNS_URL } from "@/lib/shatteredCrowns";
import { cover } from "@/lib/covers";
import SceneGlow from "./SceneGlow";
import Scene from "./Scene";
import LiveSprite from "./LiveSprite";
import bg from "@/assets/art/bg-apps.webp";
import bgMd from "@/assets/art/bg-apps-md.webp";
import qr from "@/assets/pulsedeck/upi-qr.png";
import jarSheet from "@/assets/apps/donate-jar-sheet.webp";
import hex from "@/assets/apps/hex.webp";
import hexStill from "@/assets/apps/hex-still.webp";
import aod from "@/assets/apps/aod.webp";
import aodStill from "@/assets/apps/aod-still.webp";
import docuHome from "@/assets/apps/docuflow-home.webp";
import docuTools from "@/assets/apps/docuflow-tools.webp";
const BASE = import.meta.env.BASE_URL;

// Heavy files, so only the GitHub Pages build serves these (see deploy-pages.yml).
const WEB_TOOLS_URL = "https://yukeshworks.github.io/yukesh-works/";
const DOCUFLOW_APK = `${WEB_TOOLS_URL}docuflow/DocuFlow-1.2.0.apk`;
const MY_GALLERY_APK = `${WEB_TOOLS_URL}my-gallery/MyGallery-2.0.apk`;

type Category = "Phone and PC apps" | "Tools and science" | "Games";
const CATEGORIES: Category[] = ["Phone and PC apps", "Tools and science", "Games"];

type AppEntry = {
  name: string;
  category: Category;
  kind: string;
  text: string;
  icon: typeof Gamepad2;
  art: string;
  open?:
    | { kind: "link"; label: string; href: string }
    | { kind: "tab"; label: string; tab: "app" | "pulsedeck" };
  downloads: { label: string; file: string }[];
};

const apps: AppEntry[] = [
  {
    name: "BL1NK",
    art: "bl1nk",
    category: "Phone and PC apps",
    kind: "Android · Life OS",
    text: "A dark, offline-first life app with six areas: Plan, Fuel, Train, Route, Mind and Spend.",
    icon: Smartphone,
    open: { kind: "tab", label: "Open BL1NK", tab: "app" },
    downloads: [{ label: "Download APK", file: "downloads/BL1NK.apk" }],
  },
  {
    name: "PulseDeck",
    art: "pulsedeck",
    category: "Phone and PC apps",
    kind: "Windows · Browser · Android",
    text: "Tiny living creatures that roam your screen, react to you, and help with messages, music, focus and your clipboard.",
    icon: Monitor,
    open: { kind: "tab", label: "Open PulseDeck", tab: "pulsedeck" },
    downloads: [
      { label: "Windows installer", file: "downloads/pulsedeck/PulseDeck-Windows-Setup.exe" },
      { label: "Android APK", file: "downloads/pulsedeck/PulseDeck-Android-2.1.apk" },
      { label: "Browser extension", file: "downloads/pulsedeck/PulseDeck-Extension.zip" },
      { label: "Source code", file: "downloads/pulsedeck/PulseDeck-Source.zip" },
    ],
  },
  {
    name: "DocuFlow",
    art: "docuflow",
    category: "Phone and PC apps",
    kind: "Android · Documents",
    text: "Read, edit, convert and scan PDF, Word, Excel and PowerPoint files. 48 tools that work on your phone.",
    icon: FileText,
    downloads: [{ label: "Download APK", file: DOCUFLOW_APK }],
  },
  {
    name: "My Gallery",
    art: "mygallery",
    category: "Phone and PC apps",
    kind: "Android 10+ · Photo backup",
    text: "Keeps your photos, videos, music and documents in your own Telegram bot chat. Auto backup, photo search by word, and a duplicate finder.",
    icon: Images,
    downloads: [{ label: "Download APK", file: MY_GALLERY_APK }],
  },
  {
    name: "RingShift",
    art: "ringshift",
    category: "Phone and PC apps",
    kind: "Android · Ringer scheduler",
    text: "Switches your phone between Ring, Vibrate and Silent on a daily schedule, even when the app is closed.",
    icon: BellRing,
    downloads: [{ label: "Download APK", file: "downloads/ringshift/RingShift-1.1.0.apk" }],
  },
  {
    name: "Inkdex",
    art: "inkdex",
    category: "Tools and science",
    kind: "Web · PDF search",
    text: "Finds your PDFs by what is written inside them, not by file name. Add your files and search.",
    icon: FileSearch,
    open: { kind: "link", label: "Open Inkdex", href: `${WEB_TOOLS_URL}inkdex/` },
    downloads: [],
  },
  {
    name: "Pixelforge",
    art: "pixelforge",
    category: "Tools and science",
    kind: "Web · Image upscaler and PDF maker",
    text: "Upscales images 2x, 3x or 4x with AI in your browser, views PDFs, and turns images into a PDF.",
    icon: ImageUpscale,
    open: { kind: "link", label: "Open Pixelforge", href: `${WEB_TOOLS_URL}pixelforge/` },
    downloads: [],
  },
  {
    name: "BioPulse",
    art: "biopulse",
    category: "Tools and science",
    kind: "Web · Daily biotech news",
    text: "One evidence-labelled sentence about biotech each day, plus an explorer that shows which living things contain a compound.",
    icon: FlaskConical,
    open: { kind: "link", label: "Open BioPulse", href: BIOPULSE_URL },
    downloads: [],
  },
  {
    name: "Shattered Crowns",
    art: "crowns",
    category: "Games",
    kind: "Web · Strategy game",
    text: "Six kingdoms at war for one crown. A large game, so use Wi-Fi the first time.",
    icon: Castle,
    open: { kind: "link", label: "Play in browser", href: SHATTERED_CROWNS_URL },
    downloads: [],
  },
  {
    name: "The 9:17",
    art: "nine17",
    category: "Games",
    kind: "Web · Horror point-and-click",
    text: "A ghost story at Ashgrove Station. Sound on, lights off, about 15 minutes.",
    icon: Gamepad2,
    open: { kind: "link", label: "Play in browser", href: `${BASE}the-917/` },
    downloads: [{ label: "Download game (.zip)", file: "the-917/the-917.zip" }],
  },
  {
    name: "Orbit Forge",
    art: "orbit",
    category: "Games",
    kind: "Web · Game",
    text: "A browser game. Play it online or download the zip to keep it offline.",
    icon: Gamepad2,
    open: { kind: "link", label: "Play in browser", href: `${BASE}orbit-forge/` },
    downloads: [{ label: "Download game (.zip)", file: "orbit-forge/orbit-forge.zip" }],
  },
  {
    name: "Umbra Duel",
    art: "umbra",
    category: "Games",
    kind: "Web · Silhouette fighting game",
    text: "A silhouette martial arts versus game, played in the browser.",
    icon: Gamepad2,
    open: { kind: "link", label: "Play in browser", href: `${BASE}umbra-duel/` },
    downloads: [{ label: "Download game (.zip)", file: "umbra-duel/umbra-duel.zip" }],
  },
];

const btn =
  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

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
        Everything here is free. If you like something, scan the QR with any UPI app, or tap the jar to drop a coin.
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



const REL = `${import.meta.env.BASE_URL}downloads/pulsedeck/`;

const Moving = ({ src, still, alt, className }: { src: string; still: string; alt: string; className: string }) => (
  <picture>
    <source srcSet={still} media="(prefers-reduced-motion: reduce)" />
    <img src={src} alt={alt} loading="lazy" className={className} />
  </picture>
);

const Phone = ({ children, wallpaper }: { children: React.ReactNode; wallpaper?: string }) => (
  <div className="relative mx-auto w-full max-w-[210px] aspect-[9/16] overflow-hidden rounded-[30px] border-[6px] border-neutral-800 bg-black" style={{ background: wallpaper }}>
    <div className="absolute left-1/2 top-2.5 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-black ring-1 ring-white/10" />
    {children}
  </div>
);

const featured = [
  {
    name: "PulseDeck",
    meta: "Version 2.1 · Android 8 and up · 19 MB",
    text: "Puts a transparent animation straight on your wallpaper, with no box around it. Pick one of 54 built-in characters or use your own.",
    points: [
      "8 live pixel widgets: battery, weather, water, focus, streak, exam and time",
      "Your own image, GIF, short video or PNG frames",
      "Remove a black, white or green background",
      "Position, size, speed, motion, glow, opacity and rotation",
      "Edge panel, RAM tools and duplicate finder",
    ],
    file: "PulseDeck-Android-2.1.apk",
    more: { href: `${import.meta.env.BASE_URL}pulsedeck`, label: "About PulseDeck" },
    phone: (
      <Phone wallpaper="linear-gradient(150deg,#24304a,#14161f 55%,#2b1b3d)">
        <p className="mt-12 text-center font-display text-3xl font-semibold text-white">20:43</p>
        <Moving src={hex} still={hexStill} alt="Hex, a void spider, animated on a phone home screen" className="mx-auto mt-6 w-[78%]" />
        <p className="mx-auto mt-2 w-fit rounded-full border border-white/10 bg-black/60 px-3 py-1 text-[9px] text-white">RAM 39 · BAT 81 · DISK 63</p>
      </Phone>
    ),
  },
  {
    name: "PulseDeck AOD",
    meta: "Version 1.3 · Android 7 and up · under 1 MB",
    text: "An always-on display that appears by itself when you lock your phone. 54 characters: spiders that hunt, a kickboxer, a campfire, bats, a jellyfish and more.",
    points: [
      "Lights around your front camera: ring, pulse, smile and more",
      "Charging effects, or your own GIF or video",
      "Night mode with a schedule",
      "Set the position, size and brightness",
      "New scenes arrive by themselves (needs internet the first time)",
    ],
    file: "PulseDeck-AOD-1.3.apk",
    more: { href: "/aod/", label: "Try it in the browser" },
    phone: (
      <Phone>
        <Moving src={aod} still={aodStill} alt="Glowing jellyfish inside a web that fills while the phone charges" className="h-full w-full object-cover" />
      </Phone>
    ),
  },
];

const slug = (c: string) => c.toLowerCase().replace(/ /g, "-");

const AppsPage = () => (
  <section className="page-transition relative min-h-[100svh] overflow-hidden bg-background px-5 pb-16">
    <Scene name="apps" src={bg} srcMd={bgMd} phoneFocus="76% 45%">
      <SceneGlow scene="apps" pic={bgMd} />
      <LiveSprite name="jelly" ms={105} x={64} y={21} w={11} move="drift" trip={14} />
      <LiveSprite name="jelly" ms={120} x={80} y={34} w={5} move="drift" trip={11} delay={5} />
      <LiveSprite name="koi" ms={95} x={104} y={24} w={7} move="cross" trip={31} delay={22} />
    </Scene>
    <div className="relative z-10 mx-auto max-w-6xl">
      <div className="page-hero">
        <h1 className="page-title">App <b>market</b></h1>
        <p className="page-lede">Everything I've built, free to try. Download it or open it in the browser.</p>
        <nav aria-label="App categories" className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
          {CATEGORIES.map((c) => <a key={c} href={`#${slug(c)}`} className="about-link">{c}</a>)}
        </nav>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {featured.map((a) => (
          <article key={a.name} className="flex min-w-0 flex-col gap-6 panel p-6">
            {a.phone}
            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="font-display text-2xl font-bold text-foreground">{a.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{a.meta}</p>
              <p className="mt-3 text-foreground/80">{a.text}</p>
              <ul className="mt-4 grid list-disc gap-1.5 pl-5 text-sm text-foreground/70 marker:text-primary">
                {a.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-6">
                <a href={REL + a.file} download={a.file} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                  <Download className="h-5 w-5" aria-hidden /> Download APK
                </a>
                <a href={a.more.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground/80 underline-offset-4 hover:underline">
                  {a.more.label} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              </div>
            </div>
          </article>
        ))}
        <article className="grid min-w-0 items-center gap-8 panel p-6 md:grid-cols-2 lg:col-span-2">
          <div className="grid min-w-0 grid-cols-2 gap-4 sm:gap-6">
            <Phone><img src={docuHome} alt="DocuFlow home screen with documents and popular tools" loading="lazy" className="h-full w-full object-cover" /></Phone>
            <Phone><img src={docuTools} alt="DocuFlow tools screen with AI summary, Translate and Workflows" loading="lazy" className="h-full w-full object-cover" /></Phone>
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-foreground">DocuFlow</h2>
            <p className="mt-1 text-sm text-muted-foreground">Version 1.2.0 · Android 8 and up · 64 MB</p>
            <p className="mt-3 text-foreground/80">PDF, Word, Excel and PowerPoint in one app. Your documents stay on your phone.</p>
            <ul className="mt-4 grid list-disc gap-1.5 pl-5 text-sm text-foreground/70 marker:text-primary">
              <li>Edit PDFs and add pages anywhere, without turning them into pictures</li>
              <li>Merge, split with page previews, compress, sign, lock and convert files</li>
              <li>Scan paper with the camera and search the words inside</li>
              <li>AI summary, PDF/A and one-tap workflows</li>
              <li>Translate into 50+ languages, powered by Google Translate (each language downloads once)</li>
            </ul>
            <a href={DOCUFLOW_APK} className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <Download className="h-5 w-5" aria-hidden /> Download APK
            </a>
          </div>
        </article>
      </div>

      <h2 className="section-title mt-16">How to install</h2>
      <ol className="mt-4 grid max-w-2xl list-decimal gap-2 pl-5 text-foreground/80 marker:text-primary">
        <li>Open this page on your Android phone and tap Download APK.</li>
        <li>Open the file. If Android asks, allow your browser to install unknown apps.</li>
        <li>In PulseDeck, tap Widget animation, choose a look, then Add to home.</li>
        <li>In PulseDeck AOD, tap Turn on and allow "Show over other apps", so it appears when you lock your phone.</li>
      </ol>
      {CATEGORIES.map((category) => (
      <section key={category} id={slug(category)} aria-label={category} className="scroll-mt-24">
      <h2 className="section-title mt-16">{category}</h2>
      <div className={`mt-6 grid gap-5 sm:grid-cols-2 ${category === "Games" ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {apps.filter((app) => app.category === category).map((app) => (
          <article key={app.name} className="win-panel win-panel-live flex flex-col" data-slash>
            <div className="win-bar"><span>{app.kind}</span><i aria-hidden="true" /></div>
            <div className="win-art win-art-wide"><img src={cover(app.art)} alt="" loading="lazy" /></div>
            <div className="flex flex-1 flex-col p-4">
            <h3 className="flex items-center gap-2 font-display text-xl font-extrabold text-foreground"><app.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden /> {app.name}</h3>
            <p className="mt-1.5 text-[15px] leading-snug text-foreground/75">{app.text}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              {app.open && (app.open.kind === "tab" ? (
                <button
                  type="button"
                  onClick={() => navigate({ kind: "tab", tab: (app.open as { tab: "app" | "pulsedeck" }).tab })}
                  className={`${btn} bg-primary text-primary-foreground`}
                >
                  <ExternalLink className="w-4 h-4" /> {app.open.label}
                </button>
              ) : (
                <a href={app.open.href} className={`${btn} bg-primary text-primary-foreground`}>
                  <ExternalLink className="w-4 h-4" /> {app.open.label}
                </a>
              ))}
              {app.downloads.map((d) => (
                <a
                  key={d.file}
                  href={d.file.startsWith("https://") ? d.file : BASE + d.file}
                  download
                  className={`${btn} border border-white/15 text-foreground hover:border-primary`}
                >
                  <Download className="w-4 h-4" /> {d.label}
                </a>
              ))}
            </div>
            </div>
          </article>
        ))}
      </div>
      </section>
      ))}
      <DonateBox />
      <p className="mt-12 text-center text-xs text-muted-foreground">Made by Yukesh Kumar · YukeshWorks</p>
    </div>
  </section>
);

export default AppsPage;
