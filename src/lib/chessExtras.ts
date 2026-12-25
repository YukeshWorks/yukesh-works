import type { Level, PieceType } from "./chess";

/** The three computer opponents. */
export interface Rival { id: "bat" | "raven" | "fox"; name: string; lines: Record<"start" | "take" | "hurt" | "check" | "checked" | "win" | "lose", string[]> }
export const RIVALS: Record<Level, Rival> = {
  easy: { id: "bat", name: "Dusk Bat", lines: {
    start: ["I only just woke up. Go easy.", "Is the horse the one that jumps?"], take: ["Ooh, shiny. Mine.", "Did I do that?"], hurt: ["Hey! I was using that.", "Ouch. Fair."],
    check: ["Check? Check! I said it!", "Your king looks nervous."], checked: ["Eek.", "Too bright, too close!"], win: ["Wait, I won?!"], lose: ["Back to my cave."] } },
  medium: { id: "raven", name: "Moon Raven", lines: {
    start: ["I collect crowns. Bring yours.", "Sit. The moon is watching."], take: ["Another feather for my nest.", "It was never safe there."], hurt: ["A small loss.", "Hm. You were looking."],
    check: ["Your king. Now.", "Nowhere is high enough."], checked: ["Interesting.", "Careful. I bite."], win: ["I will take that crown."], lose: ["Then I carry it to you."] } },
  hard: { id: "fox", name: "Spirit Fox", lines: {
    start: ["I have already seen how this ends.", "Move. I will wait."], take: ["You left the door open.", "Three moves ago, that was already mine."], hurt: ["A gift. Think about why.", "Good. You are awake."],
    check: ["Run, little king.", "The fire is at your gate."], checked: ["Clever.", "So you do see it."], win: ["The flame never goes out."], lose: ["At last. A real hunter."] } },
};

/** What a capture sounds like, by the piece that makes it. */
export const KILL_WORD: Record<PieceType, string> = { p: "ポカッ", n: "ドカッ", b: "ピカッ", r: "ドゴッ", q: "ズバッ", k: "ドン" };

/** White to move and mate in one. Each position has exactly one mating move, made by the piece named here. */
export const FINISHES: { t: PieceType; fen: string }[] = [
  { t: "q", fen: "5N2/Q7/5p2/8/P1k1p3/4P3/2P5/RNB3K1 w - - 0 1" },
  { t: "q", fen: "rn2k3/2R5/Q2p1p2/8/8/p4b2/R7/3N2K1 w - - 0 1" },
  { t: "q", fen: "5k1r/Q7/4Pnp1/5p1p/P7/n7/1P6/6K1 w - - 0 1" },
  { t: "r", fen: "7k/8/3p2PB/8/R1pP3p/1PP5/4P3/3K4 w - - 0 1" },
  { t: "r", fen: "3k4/2p4R/r2p4/5R2/P2P3b/N7/3K1p2/8 w - - 0 1" },
  { t: "r", fen: "r7/8/p1R1p2r/7p/3k1Kn1/7P/P4R2/8 w - - 0 1" },
  { t: "b", fen: "8/2r5/2Bk4/7p/3N1P2/P7/P2B1K1P/6R1 w - - 0 1" },
  { t: "b", fen: "7r/7p/4Bn1p/7k/1p5P/5N2/5P2/K5R1 w - - 0 1" },
  { t: "b", fen: "8/8/rp3B2/1pkP4/4PP2/P1K5/5R1P/8 w - - 0 1" },
  { t: "n", fen: "7r/6R1/2p2n1p/2p4k/8/2P3PN/7P/5K2 w - - 0 1" },
  { t: "n", fen: "2B2b2/2p5/p5p1/4k1B1/3p4/2P2QP1/3N4/4K3 w - - 0 1" },
  { t: "n", fen: "7r/6p1/2p5/4R3/2k5/1b2K1P1/1PPB4/1N2N3 w - - 0 1" },
  { t: "p", fen: "1n6/6R1/2pkp3/8/3PP3/2N2b2/5P2/4K3 w - - 0 1" },
  { t: "p", fen: "3r4/3p4/2p1Q3/5pkp/8/5PP1/6BP/2K2R2 w - - 0 1" },
  { t: "p", fen: "8/4p3/6p1/6R1/p2k4/2bP4/P3PP1P/3K1B2 w - - 0 1" },
];

export const BOARDS = {
  neon: { label: "Neon", light: "#c9c1f7", dark: "#5b4ab8", frame: "0 0 0 4px #05040f, 0 0 0 7px #ff5fb0, 0 0 0 12px #17133f, 0 24px 70px rgba(0,0,0,0.6)" },
  wood: { label: "Wood", light: "#e3d3b5", dark: "#8a6a4e", frame: "0 0 0 3px #2a1f17, 0 0 0 5px rgba(245,200,107,0.55), 0 0 0 11px #17110c, 0 24px 70px rgba(0,0,0,0.6)" },
  ice: { label: "Ice", light: "#dff4fb", dark: "#4a8fae", frame: "0 0 0 4px #05040f, 0 0 0 7px #7cf0ff, 0 0 0 12px #0c2a46, 0 24px 70px rgba(0,0,0,0.6)" },
} as const;
export type BoardId = keyof typeof BOARDS;

/** The finisher of each piece: names, the words on screen and the colours of the scene. */
export const FINISH: Record<PieceType, { name: string; kana: string; line: string; hit: string; glow: [number, number, number]; sky: [string, string] }> = {
  q: { name: "Royal Judgement", kana: "ジャッジメント", line: "Three cuts. You will feel none of them.", hit: "ズバッ", glow: [255, 95, 176], sky: ["#0b0522", "#7a1560"] },
  r: { name: "Siege Breaker", kana: "シージ", line: "Look up.", hit: "ドゴォン", glow: [255, 138, 76], sky: ["#14060f", "#8c2a1c"] },
  b: { name: "Holy Lance", kana: "ランス", line: "The sky has chosen.", hit: "ピカッ", glow: [124, 240, 255], sky: ["#04102a", "#0e6d8c"] },
  n: { name: "Moonlight Charge", kana: "チャージ", line: "Out of nowhere, hooves of thunder.", hit: "ドカッ", glow: [188, 140, 255], sky: ["#0c0530", "#4c24a0"] },
  p: { name: "Pawn's Revenge", kana: "リベンジ", line: "Nobody ever watches the smallest one.", hit: "トン", glow: [255, 209, 102], sky: ["#160a14", "#8a5418"] },
  k: { name: "Regicide", kana: "キング", line: "", hit: "ドン", glow: [255, 255, 255], sky: ["#0a0920", "#3a2f80"] },
};
