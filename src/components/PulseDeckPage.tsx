import { useState } from "react";
import { Download, Monitor, Chrome, Smartphone, Apple, Heart, Copy, Check, Sparkles, MousePointerClick, Bug, Music, Timer, Clipboard } from "lucide-react";
import firefly from "@/assets/pulsedeck/firefly.webp";
import mantis from "@/assets/pulsedeck/mantis.webp";
import scorpion from "@/assets/pulsedeck/scorpion.webp";
import dragonfly from "@/assets/pulsedeck/dragonfly.webp";
import volt from "@/assets/pulsedeck/volt.webp";
import popup from "@/assets/pulsedeck/popup.webp";
import bugs from "@/assets/pulsedeck/bugs.webp";
import qr from "@/assets/pulsedeck/upi-qr.png";

const REL = `${import.meta.env.BASE_URL}downloads/pulsedeck/`;
const UPI_ID = "mailtoyukesh33-1@okicici";
const UPI_LINK = `upi://pay?pa=${UPI_ID}&pn=Yukesh%20Kumar&tn=Support%20PulseDeck&cu=INR`;

const creatures = [
  { img: firefly, name: "Lumen", kind: "Firefly", text: "Flies with a pulsing lantern. Loops, spirals and blinks in code." },
  { img: mantis, name: "Blade", kind: "Mantis", text: "Stalks slowly, prays, then strikes. Flashes the eye-spots on its wings." },
  { img: scorpion, name: "Venom", kind: "Scorpion", text: "Scuttles, snaps its claws, stings, and glows cyan under UV." },
  { img: dragonfly, name: "Zephyr", kind: "Dragonfly", text: "Hovers on blurred wings and darts across your screen." },
  { img: volt, name: "Volt", kind: "Centipede", text: "A long electric crawler. Rears up, waves and burrows." },
];

const downloads = [
  { icon: Monitor, title: "Windows", sub: "Windows 10 / 11 installer", file: "PulseDeck-Windows-Setup.exe", note: "Run it, pick a creature, done." },
  { icon: Chrome, title: "Browser extension", sub: "Chrome, Edge, Brave", file: "PulseDeck-Extension.zip", note: "A creature walks along every web page.", href: "/extension/" },
  { icon: Smartphone, title: "Always-On Display", sub: "Android phone app", file: "PulseDeck AOD", note: "Ghost, jellyfish, dragon heart and more, alive on your black screen.", href: "/aod/" },
  { icon: Smartphone, title: "Android", sub: "APK · version 2.0", file: "PulseDeck-Android-2.0.apk", note: "Animated widgets, your own GIFs and images, edge panel and RAM tools." },
  { icon: Apple, title: "Mac & Linux", sub: "Source + build script", file: "PulseDeck-Source.zip", note: "Unzip and run build_mac.sh (Mac) or run.sh (Linux)." },
];

const features = [
  { icon: Sparkles, title: "Always alive", text: "Every creature breathes, glows and moves on its own, with 29+ moves and tricks of its own." },
  { icon: MousePointerClick, title: "Reacts to you", text: "Looks at your cursor, runs if you chase it, and loves being petted with a quick wiggle." },
  { icon: Bug, title: "Message bugs", text: "Unread WhatsApp, Gmail, Telegram or Discord? A glowing bug gets caught in its home. Click to open." },
  { icon: Music, title: "Music mode", text: "Hover while music plays for ⏮ ⏯ ⏭ controls; it dances on the beat." },
  { icon: Timer, title: "Focus guard", text: "Start a focus timer and it calls out YouTube or Instagram if they sneak in." },
  { icon: Clipboard, title: "Clipboard pocket", text: "Your last 10 copies, text and images. Drag them into any app, star the ones to keep." },
];

const PulseDeckPage = () => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(UPI_ID); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };
  return (
    <section className="min-h-[100svh] page-transition bg-background pt-24 pb-16 px-5">
      <div className="mx-auto max-w-5xl">
        {/* hero */}
        <div className="grid gap-10 md:grid-cols-[1.05fr_1fr] items-center">
          <div className="min-w-0">
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-foreground">PulseDeck</h1>
            <p className="mt-2 text-sm text-muted-foreground">Windows · Browser · Android · version 2.0 · free</p>
            <p className="mt-5 text-lg text-foreground/80 max-w-xl">
              Tiny living creatures for your screen. They roam the edge of your desktop or browser, react to you,
              and quietly help: unread messages, music, focus and your clipboard.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a href={REL + "PulseDeck-Windows-Setup.exe"} className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-lg transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                <Download className="w-5 h-5" /> Download for Windows
              </a>
              <a href="#pd-downloads" className="text-sm font-semibold text-foreground/70 underline-offset-4 hover:underline">All platforms</a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 min-w-0">
            {[firefly, scorpion, mantis, dragonfly].map((src, i) => (
              <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 aspect-[4/3] overflow-hidden">
                <img src={src} alt={creatures.find((c) => c.img === src)?.kind + " creature"} loading="lazy" className="h-full w-full object-contain drop-shadow-xl" />
              </div>
            ))}
          </div>
        </div>

        {/* creatures */}
        <h2 className="mt-16 font-display text-2xl font-bold text-foreground">Pick your creature</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {creatures.map((c) => (
            <div key={c.name} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <img src={c.img} alt={c.kind} loading="lazy" className="h-28 w-full object-contain" />
              <h3 className="mt-3 font-display text-base font-semibold text-foreground">{c.name} <span className="text-foreground/50 font-normal">· {c.kind}</span></h3>
              <p className="mt-1 text-sm text-foreground/70">{c.text}</p>
            </div>
          ))}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-display text-base font-semibold text-foreground">And the originals</h3>
            <p className="mt-1 text-sm text-foreground/70">Pulse the street spider, Hex the void spider, the mech spider, Glitch Phantom and the cyber centipede, in the Windows app.</p>
          </div>
        </div>

        {/* features */}
        <h2 className="mt-16 font-display text-2xl font-bold text-foreground">More than a mascot</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <f.icon className="w-5 h-5 text-primary" />
              <h3 className="mt-2 font-display text-base font-semibold text-foreground">{f.title}</h3>
              <p className="mt-1.5 text-sm text-foreground/70">{f.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <img src={bugs} alt="Message bugs caught in the web and the music bar" loading="lazy" className="w-full rounded-2xl border border-white/10" />
          <img src={popup} alt="PulseDeck browser extension settings" loading="lazy" className="w-full rounded-2xl border border-white/10 max-h-80 object-cover object-top" />
        </div>

        {/* downloads */}
        <h2 id="pd-downloads" className="mt-16 font-display text-2xl font-bold text-foreground scroll-mt-24">Download</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {downloads.map((d) => (
            <a key={d.file} href={(d as { href?: string }).href ?? REL + d.file} className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex gap-4 transition hover:border-primary/60">
              <d.icon className="w-7 h-7 shrink-0 text-primary" />
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-foreground">{d.title} <span className="text-foreground/50 font-normal text-sm">· {d.sub}</span></h3>
                <p className="mt-1 text-sm text-foreground/70">{d.note}</p>
                <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"><Download className="w-4 h-4" /> {d.file}</span>
              </div>
            </a>
          ))}
        </div>
        <div className="mt-4 grid gap-2 text-sm text-foreground/70">
          <p><b className="text-foreground">Browser extension:</b> unzip it, open chrome://extensions (or edge://extensions), turn on Developer mode, click "Load unpacked" and pick the folder.</p>
          <p><b className="text-foreground">Windows:</b> Windows may show "Windows protected your PC" because the installer isn't signed yet. Click More info → Run anyway.</p>
          <p><b className="text-foreground">iPhone and iPad:</b> not available yet. Apple only allows apps through the App Store, which needs a paid developer account. It's on the list.</p>
        </div>

        {/* about + support */}
        <div className="mt-16 grid gap-8 md:grid-cols-[1.2fr_1fr] items-start">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-foreground">Made by Yukesh Kumar</h2>
            <div className="mt-4 grid gap-3 text-foreground/80">
              <p>Hi, I'm Yukesh, an 18-year-old from Coimbatore, India. By day I study biotechnology; at night I build apps under the name YukeshWorks.</p>
              <p>PulseDeck started as a tiny spider in the corner of my Android phone. I wanted something that felt alive, not another widget, so it grew a mood, a web it rebuilds when you break it, and an evil twin called Hex.</p>
              <p>Then it moved to my laptop, then my browser. Every creature here was designed and coded by me, piece by piece. No studio, no team, just a lot of late nights and "one more feature".</p>
              <p>Everything is free. If PulseDeck made your screen a little more fun, you can support me to keep building more things like this.</p>
            </div>
          </div>
          <div id="support" className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center scroll-mt-24">
            <Heart className="w-6 h-6 mx-auto text-primary" />
            <h3 className="mt-2 font-display text-lg font-semibold text-foreground">Support Yukesh</h3>
            <p className="mt-1 text-sm text-foreground/70">Scan with any UPI app (GPay, PhonePe, Paytm)</p>
            <img src={qr} alt="UPI QR code to support Yukesh Kumar" className="mx-auto mt-4 w-48 h-48 rounded-xl bg-white p-2" style={{ imageRendering: "pixelated" }} />
            <p className="mt-3 text-sm text-foreground/80 break-all">{UPI_ID}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-foreground hover:border-primary">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copied" : "Copy UPI ID"}
              </button>
              <a href={UPI_LINK} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:hidden">Pay with UPI app</a>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Any amount helps. Thank you ♥</p>
          </div>
        </div>
        <p className="mt-12 text-center text-xs text-muted-foreground">PulseDeck © 2026 Yukesh Kumar · YukeshWorks. Free to use; please don't resell.</p>
      </div>
    </section>
  );
};

export default PulseDeckPage;
