import { Apple, Download, Gamepad2, Monitor, Play, Smartphone } from "lucide-react";
import title from "@/assets/shattered-crowns/title.webp";
import battle from "@/assets/shattered-crowns/battle.webp";
import { SHATTERED_CROWNS_INSTALL_URL, SHATTERED_CROWNS_URL } from "@/lib/shatteredCrowns";

const installs = [
  { icon: Monitor, device: "Windows, Mac or Linux", steps: "Press Install in Chrome or Edge. On a Mac, Safari works too." },
  { icon: Smartphone, device: "Android", steps: "Press Install in Chrome. The game gets its own icon like any app." },
  { icon: Apple, device: "iPhone and iPad", steps: "Press Install in Safari, then tap Share and Add to Home Screen." },
];

const ShatteredCrownsGame = () => (
  <section className="relative min-h-screen w-full px-4 pb-12 pt-36 md:pt-24 text-white overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#3a1420_0%,#07040a_60%)]" />
    <div className="relative mx-auto w-full max-w-5xl">
      <header className="fade-in-up">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-white/40">YukeshWorks Vault · Strategy</p>
        <h2 className="sr-only">Shattered Crowns</h2>
        <img src={title} alt="Shattered Crowns" width={1332} height={441} className="w-full rounded-2xl border border-white/15" />
      </header>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-5 fade-in-up delay-100" style={{ opacity: 0 }}>
        <p className="max-w-xl text-sm leading-6 text-white/65">
          A war of six kingdoms and one broken crown. Build your army, raise your tower, dress its archers and march through the story, or jump straight into a skirmish.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href={SHATTERED_CROWNS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-amber-200 to-amber-500 px-7 py-3 font-display text-sm font-bold text-[#2a1606] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          >
            <Play size={16} aria-hidden /> Play now
          </a>
          <a
            href={SHATTERED_CROWNS_INSTALL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-amber-200/60 px-7 py-3 font-display text-sm font-bold text-amber-100 transition hover:bg-amber-200/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
          >
            <Download size={16} aria-hidden /> Install
          </a>
        </div>
      </div>

      <img
        src={battle}
        alt="A battle in Shattered Crowns: a blue and gold tower, archers and market stalls in front of a burning forge"
        width={1600}
        height={900}
        loading="lazy"
        className="mt-6 w-full rounded-2xl border border-white/15"
      />

      <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-white/55">
        <Gamepad2 size={14} className="mt-0.5 shrink-0" aria-hidden />
        Mouse, keyboard or touch. Turn your phone sideways. The first start loads about 100 MB, so use Wi-Fi.
      </p>

      <h3 className="mt-10 font-display text-lg font-bold">Get it on your device</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {installs.map(({ icon: Icon, device, steps }) => (
          <div key={device} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h4 className="flex items-center gap-2 text-sm font-bold text-amber-200"><Icon size={16} aria-hidden /> {device}</h4>
            <p className="mt-2 text-xs leading-5 text-white/60">{steps}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-center text-xs text-white/40">A game by Yukesh</p>
    </div>
  </section>
);

export default ShatteredCrownsGame;
