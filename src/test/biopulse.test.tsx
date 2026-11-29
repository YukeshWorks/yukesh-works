import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BioPulseLive from "@/components/BioPulseLive";
import { explorerUrl, latestBriefing } from "@/lib/biopulse";

afterEach(() => vi.unstubAllGlobals());

describe("BioPulse integration", () => {
  it("reads the newest day from the archive index and ignores bad data", () => {
    expect(latestBriefing({ days: [{ date: "2026-11-29", briefing: "Today's top biotech story is X.", total: 120 }] })).toEqual({ date: "2026-11-29", sentence: "Today's top biotech story is X.", total: 120 });
    expect(latestBriefing({ days: [{ date: "nope" }] })).toBeNull();
    expect(latestBriefing({})).toBeNull();
    expect(latestBriefing({ days: [{ date: "2026-11-29", briefing: 5 }] })?.sentence).toBeNull();
  });

  it("builds safe explorer links", () => {
    expect(explorerUrl(" curcumin ")).toBe("https://yukeshworks.github.io/bio-pulse/#/?q=curcumin");
    expect(explorerUrl("a&b")).toContain("q=a%26b");
  });

  it("shows today's sentence from BioPulse", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ days: [{ date: "2026-11-29", briefing: "Today's top biotech story is a test.", total: 42 }] }), { status: 200 })));
    render(<BioPulseLive />);
    expect(await screen.findByText(/Today's top biotech story is a test\./)).toBeTruthy();
    expect(screen.getByText(/42 new records/)).toBeTruthy();
  });

  it("still works (search + link) when BioPulse cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    render(<BioPulseLive />);
    expect(await screen.findByText(/Read today's news/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Explore" })).toBeTruthy();
  });


});
