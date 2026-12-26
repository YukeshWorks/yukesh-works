import { createContext } from "react";
import type { Color, PieceType } from "@/lib/chess";

export type PieceSet = "ink" | "royal" | "classic" | "neon";
export const PIECE_SETS: { id: PieceSet; label: string }[] = [
  { id: "ink", label: "Living" },
  { id: "royal", label: "Royal" },
  { id: "classic", label: "Classic" },
  { id: "neon", label: "Neon" },
];
export const PieceSetContext = createContext<PieceSet>("royal");

/** The living set: flat colour, hard shadow, thick ink. */
export const INK = "#05040f";
export const INK_COLORS: Record<Color, { fill: string; shade: string; line: string; rim: string; eye: string }> = {
  w: { fill: "#f6f2ff", shade: "#b3a3ee", line: "#5b4aa8", rim: "#7cf0ff", eye: "#12a9d6" },
  b: { fill: "#46338f", shade: "#24185c", line: "#a58cff", rim: "#ff5fb0", eye: "#ff3f9f" },
};
/** Where the eyes sit on each 100 x 100 piece: centre, half the gap between them, size. The knight is seen from the side. */
export const EYES: Record<PieceType, { x: number; y: number; gap: number; r: number }> = {
  p: { x: 50, y: 35, gap: 5.6, r: 4.4 }, r: { x: 50, y: 35, gap: 7, r: 4.8 }, b: { x: 48, y: 41, gap: 5.6, r: 4.4 },
  n: { x: 41, y: 33, gap: 0, r: 5 }, q: { x: 50, y: 40, gap: 6.6, r: 4.8 }, k: { x: 50, y: 38, gap: 7.2, r: 5.2 },
};
export type Mood = "calm" | "angry" | "scared";
