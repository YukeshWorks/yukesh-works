import { describe, expect, it } from "vitest";
import { createRateLimiter, parseNetMsg } from "@/lib/chessNet";

describe("parseNetMsg", () => {
  it("accepts well-formed messages", () => {
    expect(parseNetMsg({ t: "move", from: "abc123", uci: "e2e4", ply: 0, game: 0 })).toEqual({ t: "move", from: "abc123", uci: "e2e4", ply: 0, game: 0 });
    expect(parseNetMsg({ t: "move", from: "abc123", uci: "e7e8q", ply: 3, game: 1 })).not.toBeNull();
    expect(parseNetMsg({ t: "state", from: "a1", seats: { w: "a1", b: null }, host: "a1", game: 0, moves: ["e2e4", "e7e5"] })).not.toBeNull();
    expect(parseNetMsg({ t: "emote", from: "a1", e: "🔥" })).not.toBeNull();
  });

  it("rejects malformed or hostile payloads", () => {
    const bad: unknown[] = [
      null, "x", 42, {},
      { t: "emote", from: "a1", e: 123 },
      { t: "emote", from: "a1", e: "<img src=x onerror=alert(1)>" },
      { t: "move", from: "a1", uci: "e2e9", ply: 0, game: 0 },
      { t: "move", from: "a1", uci: "e2e4", ply: -1, game: 0 },
      { t: "move", from: "A B", uci: "e2e4", ply: 0, game: 0 },
      { t: "state", from: "a1", seats: null, host: "a1", game: 0, moves: [] },
      { t: "state", from: "a1", seats: { w: 5, b: null }, host: "a1", game: 0, moves: [] },
      { t: "state", from: "a1", seats: { w: null, b: null }, host: "a1", game: 0, moves: "e2e4" },
      { t: "state", from: "a1", seats: { w: null, b: null }, host: "a1", game: 0, moves: Array(1001).fill("e2e4") },
      { t: "resign", from: "a1", color: "x", game: 0 },
      { t: "unknown", from: "a1" },
    ];
    for (const b of bad) expect(parseNetMsg(b)).toBeNull();
  });
});

describe("createRateLimiter", () => {
  it("allows a burst, drops a flood, and refills over time", () => {
    let t = 0;
    const allow = createRateLimiter(5, 10, () => t);
    const results = Array.from({ length: 8 }, () => allow("a"));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(allow("b")).toBe(true); // other senders are independent
    t += 1000;
    expect(allow("a")).toBe(true);
  });
});
