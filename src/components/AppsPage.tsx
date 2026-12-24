import { Download, ExternalLink } from "lucide-react";
import hex from "@/assets/apps/hex.webp";
import hexStill from "@/assets/apps/hex-still.webp";
import aod from "@/assets/apps/aod.webp";
import aodStill from "@/assets/apps/aod-still.webp";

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

const apps = [
  {
    name: "PulseDeck",
    meta: "Version 2.0 · Android 8 and up · 9 MB",
    text: "Puts a transparent animation straight on your wallpaper, with no box around it. Pick one of 21 built-in animations or use your own.",
    points: [
      "Your own image, GIF, short video or PNG frames",
      "Remove a black, white or green background",
      "Position, size, speed, motion, glow, opacity and rotation",
      "Edge panel, RAM tools and duplicate finder",
    ],
    file: "PulseDeck-Android-2.0.apk",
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
    meta: "Version 1.1 · Android 7 and up · under 1 MB",
    text: "A full-screen always-on display with something living on it: spiders that hunt, a boxer, a campfire, bats, a jellyfish and more.",
    points: [
      "Charging effects, or your own GIF or video",
      "Night mode with a schedule",
      "Set the position, size and brightness",
      "New scenes arrive by themselves (needs internet the first time)",
    ],
    file: "PulseDeck-AOD-1.1.apk",
    more: { href: "/aod/", label: "Try it in the browser" },
    phone: (
      <Phone>
        <Moving src={aod} still={aodStill} alt="Glowing jellyfish inside a web that fills while the phone charges" className="h-full w-full object-cover" />
      </Phone>
    ),
  },
];

const AppsPage = () => (
  <section className="min-h-[100svh] page-transition bg-background pt-24 pb-16 px-5">
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-foreground">Apps</h1>
      <p className="mt-3 max-w-xl text-lg text-foreground/80">Two free Android apps that make your phone feel alive.</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {apps.map((a) => (
          <article key={a.name} className="flex min-w-0 flex-col gap-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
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
      </div>

      <h2 className="mt-14 font-display text-2xl font-bold text-foreground">How to install</h2>
      <ol className="mt-4 grid max-w-2xl list-decimal gap-2 pl-5 text-foreground/80 marker:text-primary">
        <li>Open this page on your Android phone and tap Download APK.</li>
        <li>Open the file. If Android asks, allow your browser to install unknown apps.</li>
        <li>In PulseDeck, tap Widget animation, choose a look, then Add to home.</li>
      </ol>
      <p className="mt-12 text-center text-xs text-muted-foreground">Made by Yukesh Kumar · YukeshWorks</p>
    </div>
  </section>
);

export default AppsPage;
