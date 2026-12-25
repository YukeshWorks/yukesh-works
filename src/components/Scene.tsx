import { useEffect, useRef, type ReactNode } from "react";
import SceneImage from "./SceneImage";
import type { ArtName } from "@/lib/phoneArt";

interface SceneProps {
  name: ArtName;
  /** 3072px wide picture (3:2). */
  src: string;
  /** The same picture at 1920px, for smaller screens. */
  srcMd: string;
  /** Which part of the picture stays visible on a narrow phone. */
  phoneFocus?: string;
  /** Which part stays visible on a wide screen. */
  focus?: string;
  /** Darkens the left side for text (default), or evenly for centred content. */
  shade?: "left" | "center";
  onLoaded?: () => void;
  /** Living things in the picture; place them in % of the picture (see LiveSprite). */
  children?: ReactNode;
}

/** Full-width painted backdrop at the top of a page. Drifts a little against the cursor and fades out below. */
const Scene = ({ name, src, srcMd, phoneFocus = "78% 30%", focus = "100% 25%", shade = "left", onLoaded, children }: SceneProps) => {
  const move = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    const step = () => {
      cur.x += (target.x - cur.x) * 0.07;
      cur.y += (target.y - cur.y) * 0.07;
      if (move.current) move.current.style.transform = `translate3d(${cur.x * -26}px, ${cur.y * -16}px, 0) scale(1.05)`;
      raf = Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      target.x = e.clientX / window.innerWidth - 0.5;
      target.y = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);

  const [fx, fy] = focus.split(" "), [px, py] = phoneFocus.split(" ");
  return (
    <div className="scene" aria-hidden="true" style={{ "--wx": fx, "--wy": fy, "--px": px, "--py": py } as React.CSSProperties}>
      <div className="scene-pic">
        <div ref={move} className="scene-move">
          <SceneImage name={name} src={src} srcMd={srcMd} sizes="max(105vw, 158vh)" phoneX={parseFloat(px)} onLoaded={onLoaded} priority />
          {children}
        </div>
      </div>
      <div className={shade === "left" ? "scene-shade" : "scene-shade scene-shade-center"} />
    </div>
  );
};

export default Scene;
