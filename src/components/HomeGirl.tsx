import { useEffect, useRef } from "react";
import SpritePlayer from "./SpritePlayer";
import blinkSrc from "@/assets/art/home-blink.webp";
import ponytail from "@/assets/art/home-ponytail.webp";
import front from "@/assets/art/home-front.webp";

/**
 * The picture is painted without her ponytail. The ponytail is 12 drawn frames, played in order,
 * and .girl-front puts her head and jacket back in front of it.
 * She blinks every few seconds: 12 drawn frames once, then a pause with the eyes open.
 */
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

  return (
    <>
      <div className="girl-hair"><SpritePlayer src={ponytail} cols={4} rows={3} frameMs={110} fit className="block h-auto w-full" /></div>
      <img src={front} alt="" className="girl-front" />
      <div ref={eyes} className="girl-eyes" style={{ backgroundImage: `url(${blinkSrc})` }} />
    </>
  );
};

export default HomeGirl;
