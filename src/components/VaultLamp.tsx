import { useEffect, useRef, useState, type ReactNode } from "react";
import bg from "@/assets/art/bg-vault.webp";
import bgMd from "@/assets/art/bg-vault-md.webp";
import SceneGlow from "./SceneGlow";
import LiveSprite from "./LiveSprite";

/*
 * The vault's street lamp. The picture is painted with the lamp off; the light is a separate layer
 * (beam, bulb, lit wall and ground), so it can switch on and off by itself. Click the lamp to switch it.
 * The rain is drawn live as well, and lights up only inside the beam while the lamp is on.
 */

// Bulb and beam in fractions of the 3:2 picture.
const BULB = { x: 0.628, y: 0.2 }, GROUND = 0.8, HALF_TOP = 0.05, HALF_BOTTOM = 0.27;

interface VaultLampProps { onReady: () => void; children: ReactNode }

const VaultLamp = ({ onReady, children }: VaultLampProps) => {
  const [on, setOn] = useState(true);
  const lampOn = useRef(true);
  lampOn.current = on;
  const pic = useRef<HTMLDivElement>(null);
  const rain = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(onReady, still ? 0 : 1500);
    return () => window.clearTimeout(t);
  }, [onReady]);

  useEffect(() => {
    const canvas = rain.current, box = pic.current, ctx = canvas?.getContext("2d");
    if (!canvas || !box || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let W = 0, H = 0, raf = 0, last = performance.now(), px = 0, py = 0, pw = 1, ph = 1;
    let drops: { x: number; y: number; v: number; l: number }[] = [];
    const build = () => {
      const c = canvas.getBoundingClientRect(), b = box.getBoundingClientRect();
      W = canvas.width = Math.round(c.width); H = canvas.height = Math.round(c.height);
      px = b.left - c.left; py = b.top - c.top; pw = b.width; ph = b.height;
      drops = Array.from({ length: Math.min(190, Math.round((W * H) / 7500)) }, () => (
        { x: Math.random() * W, y: Math.random() * H, v: 900 + Math.random() * 550, l: 16 + Math.random() * 22 }
      ));
    };
    const lit = (x: number, y: number) => {
      const f = ((y - py) / ph - BULB.y) / (GROUND - BULB.y);
      if (f < 0 || f > 1) return 0;
      const d = Math.abs((x - px) / pw - BULB.x) / (HALF_TOP + (HALF_BOTTOM - HALF_TOP) * f);
      return d < 1 ? 1 - d * d : 0;
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1.2;
      for (const d of drops) {
        d.y += d.v * dt;
        if (d.y > H + 30) { d.y = -30; d.x = Math.random() * W; }
        const c = lampOn.current ? lit(d.x, d.y) : 0;
        ctx.strokeStyle = c > 0.02 ? `rgba(255, 236, 205, ${0.14 + c * 0.6})` : "rgba(150, 185, 225, 0.16)";
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - d.l); ctx.stroke();
      }
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  const img = <img src={bg} srcSet={`${bgMd} 1920w, ${bg} 3072w`} sizes="max(100vw, 150vh)" alt="" decoding="async" />;
  return (
    <div className={`lamp ${on ? "is-on" : ""}`}>
      <div ref={pic} className="scene-pic">
        {img}
        <SceneGlow scene="vault" pic={bgMd} />
        <div className="lamp-light" aria-hidden="true">
          <div className="lamp-lit">{img}</div>
          <div className="lamp-beam" />
          <div className="lamp-pool" />
          <div className="lamp-bulb" />
        </div>
        <div className="lamp-moths">
          <LiveSprite name="moth" ms={45} x={65} y={25} w={5} move="orbit" trip={6} />
          <LiveSprite name="moth" ms={52} x={61} y={28} w={3} move="orbit" trip={4.4} delay={2.3} />
        </div>
      </div>
      <canvas ref={rain} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="fox-run"><LiveSprite name="fox" ms={68} /></div>
      <div className="scene-pic pointer-events-none">
        <button type="button" className="lamp-switch" aria-pressed={on} aria-label="Lamp" title={on ? "Switch the lamp off" : "Switch the lamp on"} onClick={() => setOn(v => !v)} />
        <div className="lamp-slot">{children}</div>
      </div>
    </div>
  );
};

export default VaultLamp;
