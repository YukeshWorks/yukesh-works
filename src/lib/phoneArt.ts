import { useEffect, useState } from "react";
import type { GlowScene } from "@/components/glowScenes";

export type ArtName = GlowScene | "ideas";

const files = import.meta.glob<string>("../assets/art/phone/*.webp", { eager: true, query: "?url", import: "default" });
const at = (name: string) => files[`../assets/art/phone/${name}.webp`];

/** An upright phone only ever shows half of a 3:2 backdrop. These are that half, at full sharpness. */
export const phoneArt = (name: ArtName) => ({ full: at(name), small: at(`${name}-sm`), light: at(`${name}-light`) });

const QUERY = "(max-width: 767px) and (max-aspect-ratio: 3/4)";
export const isUprightPhone = () => typeof window !== "undefined" && window.matchMedia(QUERY).matches;

export const useUprightPhone = () => {
  const [is, set] = useState(isUprightPhone);
  useEffect(() => {
    const q = window.matchMedia(QUERY), on = () => set(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return is;
};
