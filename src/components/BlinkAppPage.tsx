import { Download, RefreshCw, Smartphone, ShieldCheck, Sparkles } from "lucide-react";
import icon from "@/assets/blink/icon.png";
import shotPlan from "@/assets/blink/plan.jpg";
import shotEyes from "@/assets/blink/eyes.jpg";
import shotSettings from "@/assets/blink/settings.jpg";

import { cover } from "@/lib/covers";
import SceneGlow from "./SceneGlow";
import { appFile, DOWNLOADS } from "@/lib/downloads";
import Scene from "./Scene";
import LiveSprite from "./LiveSprite";
import bg from "@/assets/art/bg-bl1nk.webp";
import bgMd from "@/assets/art/bg-bl1nk-md.webp";

const APK_URL = appFile(DOWNLOADS.bl1nk);
const VERSION = "1.31";
const SIZE = "24.5 MB";

const features = [
  { art: "plan", tab: "Plan", title: "Your day, in focus", text: "Schedule, college timetable, calendar and reminders that open at the camera, over any app." },
  { art: "eyes", tab: "Mood", title: "Living eyes", text: "Two eyes live at the top of your screen. Move and resize them. They follow your tilt, like to be held, and now and then melt into a tiny helper who breaks things." },
  { art: "gym", tab: "Body", title: "Gym, food, sleep", text: "Workout library, meals, water and sleep tracking with gentle nudges." },
  { art: "buddy", tab: "Guard", title: "Study guard", text: "Start 25 minutes. Open Instagram and the eyes stare at you, then get angry. Pass your daily limit and a girl breaks the screen." },
];

const BlinkAppPage = () => (
  <section className="page-transition relative min-h-[100svh] overflow-hidden bg-background px-5 pb-20">
    <Scene name="blink" src={bg} srcMd={bgMd} phoneFocus="74% 0%" focus="100% 0%">
      <SceneGlow scene="blink" pic={bgMd} />
      <LiveSprite name="bat" ms={55} x={100} y={36} w={9} move="cross" trip={15} />
      <LiveSprite name="bat" ms={48} x={104} y={27} w={5} move="cross" trip={19} delay={9} />
    </Scene>
    <div className="relative z-10 mx-auto max-w-6xl">
      <div className="page-hero">
        <div className="flex items-center gap-3">
          <img src={icon} alt="BL1NK app icon" className="h-12 w-12 rounded-xl" />
          <p className="text-sm text-foreground/75">Android, version {VERSION}, {SIZE}</p>
        </div>
        <h1 className="page-title mt-4">BL<b>1</b>NK</h1>
        <p className="page-lede">Your day in one place, with living eyes that watch over you and keep you on track.</p>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <a href={APK_URL} download={DOWNLOADS.bl1nk} className="cta"><Download className="h-5 w-5" /> Download APK</a>
          <span className="text-sm text-foreground/70">Free, no account needed</span>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="win-panel">
            <div className="win-bar"><span>{f.tab}</span><i aria-hidden="true" /></div>
            <div className="win-art win-art-square"><img src={cover(f.art)} alt="" loading="lazy" /></div>
            <div className="p-4">
              <h2 className="font-display text-lg font-extrabold text-foreground">{f.title}</h2>
              <p className="mt-1.5 text-[15px] leading-snug text-foreground/75">{f.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-16 grid items-center gap-10 md:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0">
          <h2 className="section-title">Get it on your phone</h2>
          <div className="mt-5 grid gap-4 text-[15px] text-foreground/80">
            <div className="flex gap-3"><Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> Android 8.0 or newer.</div>
            <div className="flex gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> Installing outside the Play Store: open the file, then allow "Install unknown apps" for your browser when Android asks.</div>
            <div className="flex gap-3"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> Tap the eyes to see today or start studying. Move them in Alerts.</div>
            <div className="flex gap-3"><RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> Have the older BL1NK? This one installs beside it as "BL1NK Island". To keep your data: Download all data in the old app, then Upload data in the new one.</div>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-3 gap-3">
          {[shotPlan, shotEyes, shotSettings].map((src, i) => (
            <img key={i} src={src} alt={["BL1NK plan screen", "The eyes studying, staring, cheering and on special days", "BL1NK eyes settings"][i]}
              loading="lazy" className="w-full rounded-2xl border border-white/15" style={{ marginTop: i === 1 ? 0 : 24 }} />
          ))}
        </div>
      </div>
    </div>
  </section>
);

export default BlinkAppPage;
