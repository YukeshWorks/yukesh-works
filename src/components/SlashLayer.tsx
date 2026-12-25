import { useEffect, useState } from "react";
import sheet from "@/assets/art/slash-sheet.webp";
import SpritePlayer from "./SpritePlayer";

/**
 * One slash cuts across any card marked data-slash when it is clicked (12-frame sheet).
 * Small, half a second long, and never blocks a click.
 */
const SlashLayer = () => {
  const [slash, setSlash] = useState<{ id: number; x: number; y: number; w: number } | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onClick = (e: MouseEvent) => {
      const card = (e.target as Element | null)?.closest?.("[data-slash]");
      if (!card) return;
      const r = card.getBoundingClientRect();
      setSlash({ id: e.timeStamp, x: e.clientX, y: e.clientY, w: Math.min(420, Math.max(240, r.width * 1.25)) });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!slash) return null;
  const h = (slash.w * 341) / 384;
  return (
    <SpritePlayer
      key={slash.id} src={sheet} cols={4} rows={3} frameMs={42} loop={false} onEnd={() => setSlash(null)}
      className="pointer-events-none fixed z-[80]"
      style={{ left: slash.x - slash.w / 2, top: slash.y - h / 2, width: slash.w, height: h }}
    />
  );
};

export default SlashLayer;
