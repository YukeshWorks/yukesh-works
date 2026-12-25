import { Volume2, VolumeX } from "lucide-react";
import Scene from "./Scene";
import SpritePlayer from "./SpritePlayer";
import { creature, sheetUrl, useMute } from "@/lib/arcade";
import bg from "@/assets/art/bg-games.webp";
import bgMd from "@/assets/art/bg-games-md.webp";

/** The arcade hall, dimmed, behind a game. */
export const ArcadeBackdrop = () => (
  <>
    <Scene name="games" src={bg} srcMd={bgMd} shade="center" phoneFocus="50% 30%" />
    <div className="absolute inset-0 bg-background/45" />
  </>
);

export const MuteButton = ({ className = "arcade-chip" }: { className?: string }) => {
  const [mute, toggle] = useMute();
  return <button type="button" onClick={toggle} className={className} aria-label={mute ? "Turn sound on" : "Turn sound off"}>{mute ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>;
};

/** A drawn creature that fits inside its box. Plays its 12 frames, or holds the first one. */
export const CreatureArt = ({ id, still = false, ms = 90, className = "" }: { id: string; still?: boolean; ms?: number; className?: string }) => {
  const { ratio } = creature(id);
  const box = { width: ratio >= 1 ? "100%" : `${ratio * 100}%`, aspectRatio: String(ratio) };
  return (
    <span className={`flex aspect-square items-center justify-center ${className}`} aria-hidden="true">
      {still
        ? <span className="block" style={{ ...box, background: `url(${sheetUrl(id)}) 0 0 / 400% 300% no-repeat` }} />
        : <span className="block" style={box}><SpritePlayer src={sheetUrl(id)} cols={4} rows={3} frameMs={ms} fit className="block h-auto w-full" /></span>}
    </span>
  );
};
