import { useEffect, useRef } from "react";
import blinkSrc from "@/assets/art/home-blink.webp";

/** She blinks every few seconds: the 12 drawn frames once, in order, then a pause with the eyes open. */
const HomeGirl = () => {
  const eyes = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = eyes.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0, frame = 0, alive = true;
    const step = () => {
      el.style.visibility = "visible";
      el.style.backgroundPosition = `${((frame % 4) / 3) * 100}% ${(Math.floor(frame / 4) / 2) * 100}%`;
      frame = (frame + 1) % 12;
      timer = window.setTimeout(step, frame ? 42 : 2600 + Math.random() * 2600);
    };
    const im = new Image();
    im.onload = () => { if (alive) timer = window.setTimeout(step, 1200); };
    im.src = blinkSrc;
    return () => { alive = false; window.clearTimeout(timer); };
  }, []);

  return <div ref={eyes} className="girl-eyes" style={{ backgroundImage: `url(${blinkSrc})` }} />;
};

export default HomeGirl;
