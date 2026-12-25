import SpritePlayer from "./SpritePlayer";

const sheets = import.meta.glob<string>("../assets/art/live/*.webp", { eager: true, query: "?url", import: "default" });

export type LiveName = "window" | "moth" | "key" | "coin" | "orb" | "bat" | "butterfly" | "jelly" | "crane" | "lantern" | "raven" | "fox" | "koi";

interface LiveSpriteProps {
  name: LiveName;
  /** Milliseconds per frame. */
  ms?: number;
  /** Centre and width in % of the parent. Leave out x and y to use it inline. */
  x?: number;
  y?: number;
  w?: number;
  /** How the whole thing travels while it plays: see .live-* in index.css. */
  move?: "float" | "drift" | "cross" | "orbit" | "none";
  /** Seconds for one trip, and a head start so twins do not move together. */
  trip?: number;
  delay?: number;
  className?: string;
}

/** A small 12-frame looping creature or object. Frames play in plain order; it rests while off screen. */
const LiveSprite = ({ name, ms = 90, x, y, w, move = "none", trip = 8, delay = 0, className = "" }: LiveSpriteProps) => {
  const placed = x !== undefined && y !== undefined;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${placed ? "live-at" : ""} ${className}`}
      style={placed ? { left: `${x}%`, top: `${y}%`, width: `${w}%` } : undefined}
    >
      <div className={`live-${move}`} style={{ "--trip": `${trip}s`, "--delay": `${-delay}s` } as React.CSSProperties}>
        <div className="live-inner">
          <SpritePlayer src={sheets[`../assets/art/live/${name}.webp`]} cols={4} rows={3} frameMs={ms} fit className="block h-auto w-full" />
        </div>
      </div>
    </div>
  );
};

export default LiveSprite;
