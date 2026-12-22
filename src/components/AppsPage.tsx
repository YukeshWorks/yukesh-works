import { useState } from "react";
import { Download, ExternalLink, Gamepad2, Smartphone, Monitor } from "lucide-react";
import { navigate } from "@/lib/siteEvents";
import qr from "@/assets/pulsedeck/upi-qr.png";

const BASE = import.meta.env.BASE_URL;

type AppEntry = {
  name: string;
  kind: string;
  text: string;
  icon: typeof Gamepad2;
  open:
    | { kind: "link"; label: string; href: string }
    | { kind: "tab"; label: string; tab: "app" | "pulsedeck" };
  downloads: { label: string; file: string }[];
};

const apps: AppEntry[] = [
  {
    name: "BL1NK",
    kind: "Android · Life OS",
    text: "A dark, offline-first life app with six areas: Plan, Fuel, Train, Route, Mind and Spend.",
    icon: Smartphone,
    open: { kind: "tab", label: "Open BL1NK", tab: "app" },
    downloads: [{ label: "Download APK", file: "downloads/BL1NK.apk" }],
  },
  {
    name: "PulseDeck",
    kind: "Windows · Browser · Android",
    text: "Tiny living creatures that roam your screen, react to you, and help with messages, music, focus and your clipboard.",
    icon: Monitor,
    open: { kind: "tab", label: "Open PulseDeck", tab: "pulsedeck" },
    downloads: [
      { label: "Windows installer", file: "downloads/pulsedeck/PulseDeck-Windows-Setup.exe" },
      { label: "Android APK", file: "downloads/pulsedeck/PulseDeck-Android-1.9.apk" },
      { label: "Browser extension", file: "downloads/pulsedeck/PulseDeck-Extension.zip" },
      { label: "Source code", file: "downloads/pulsedeck/PulseDeck-Source.zip" },
    ],
  },
  {
    name: "The 9:17",
    kind: "Web · Horror point-and-click",
    text: "A ghost story at Ashgrove Station. Sound on, lights off, about 15 minutes.",
    icon: Gamepad2,
    open: { kind: "link", label: "Play in browser", href: `${BASE}the-917/` },
    downloads: [{ label: "Download game (.zip)", file: "the-917/the-917.zip" }],
  },
  {
    name: "Orbit Forge",
    kind: "Web · Game",
    text: "A browser game. Play it online or download the zip to keep it offline.",
    icon: Gamepad2,
    open: { kind: "link", label: "Play in browser", href: `${BASE}orbit-forge/` },
    downloads: [{ label: "Download game (.zip)", file: "orbit-forge/orbit-forge.zip" }],
  },
  {
    name: "Umbra Duel",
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

const DonateBox = () => {
  const [tipping, setTipping] = useState(false);
  const [msg, setMsg] = useState(TIPS[0]);
  const [copied, setCopied] = useState(false);
  const tip = () => {
    if (tipping) return;
    setMsg(TIPS[Math.floor(Math.random() * TIPS.length)]);
    setTipping(true);
    window.setTimeout(() => setTipping(false), 1400);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(UPI_ID); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  return (
    <div className="mt-16 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:p-8 grid gap-8 md:grid-cols-[1fr_auto] items-center">
      <style>{`
        @keyframes coinDrop { 0% { transform: translate(-50%, -190%) rotate(0deg); opacity: 0; } 15% { opacity: 1; } 60% { transform: translate(-50%, 40%) rotate(540deg); } 75% { transform: translate(-50%, 0) rotate(600deg); } 88% { transform: translate(-50%, 8%) rotate(610deg); } 100% { transform: translate(-50%, 40%) rotate(610deg); opacity: 0; } }
        @keyframes jarWobble { 0%,100% { transform: rotate(0deg); } 20% { transform: rotate(-6deg) scale(1.04, .96); } 40% { transform: rotate(5deg) scale(.97, 1.03); } 60% { transform: rotate(-3deg); } 80% { transform: rotate(2deg); } }
        @keyframes tipPop { 0% { opacity: 0; transform: translateY(6px) scale(.9); } 20%,80% { opacity: 1; transform: none; } 100% { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .coin-anim, .jar-anim, .tip-anim { animation: none !important; } }
      `}</style>
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-bold text-foreground">Donate</h2>
        <p className="mt-2 text-foreground/70 max-w-md">
          Everything here is free. If you like something, drop a coin in the jar. Scan the QR with any UPI app, or tap the jar for a tip-jar moment.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={tip} className="relative inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            <span className={`jar-anim inline-block text-xl ${tipping ? "" : ""}`} style={tipping ? { animation: "jarWobble .6s ease-in-out" } : undefined}>🫙</span>
            Tip a coin
            {tipping && <span className="coin-anim pointer-events-none absolute left-1/2 -top-2 text-xl" style={{ animation: "coinDrop 1.2s ease-in forwards" }}>🪙</span>}
          </button>
          <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2.5 text-sm font-semibold text-foreground hover:border-primary">
            {copied ? "Copied" : "Copy UPI ID"}
          </button>
          <a href={UPI_LINK} className="inline-flex items-center rounded-full border border-white/15 px-4 py-2.5 text-sm font-semibold text-foreground hover:border-primary sm:hidden">Pay with UPI app</a>
        </div>
        <p className="tip-anim mt-4 h-5 text-sm text-primary" key={msg + String(tipping)} style={tipping ? { animation: "tipPop 1.4s ease forwards" } : { opacity: 0 }}>{msg}</p>
        <p className="mt-1 text-xs text-foreground/50 break-all">{UPI_ID}</p>
      </div>
      <img src={qr} alt="UPI QR code to donate to Yukesh Kumar" loading="lazy" className="mx-auto w-40 h-40 rounded-xl bg-white p-2" style={{ imageRendering: "pixelated" }} />
    </div>
  );
};

const AppsPage = () => (
  <section className="min-h-[100svh] page-transition bg-background pt-24 pb-16 px-5">
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-foreground">Apps</h1>
      <p className="mt-3 text-foreground/70 max-w-xl">
        Everything I've built, in one place. Open it in the browser or download it.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {apps.map((app) => (
          <div key={app.name} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <app.icon className="w-6 h-6 shrink-0 text-primary mt-0.5" />
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-foreground">{app.name}</h2>
                <p className="text-xs text-foreground/50">{app.kind}</p>
              </div>
            </div>
            <p className="text-sm text-foreground/70">{app.text}</p>
            <div className="mt-auto pt-2 flex flex-wrap gap-2">
              {app.open.kind === "tab" ? (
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
              )}
              {app.downloads.map((d) => (
                <a
                  key={d.file}
                  href={BASE + d.file}
                  download
                  className={`${btn} border border-white/15 text-foreground hover:border-primary`}
                >
                  <Download className="w-4 h-4" /> {d.label}
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>

      <DonateBox />
    </div>
  </section>
);

export default AppsPage;
