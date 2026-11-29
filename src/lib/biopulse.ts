/** Shared helpers for linking the portfolio to BioPulse (https://yukeshworks.github.io/bio-pulse/). */
export const BIOPULSE_URL = "https://yukeshworks.github.io/bio-pulse/";
export const INDEX_URL = `${BIOPULSE_URL}data/archive/index.json`;

export type Briefing = { date: string; sentence: string | null; total: number };

/** Pick the newest day from BioPulse's archive index; anything malformed is ignored. */
export function latestBriefing(json: unknown): Briefing | null {
  const days = (json as { days?: unknown })?.days;
  if (!Array.isArray(days) || days.length === 0) return null;
  const d = days[0] as { date?: unknown; briefing?: unknown; total?: unknown };
  if (typeof d?.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return null;
  return {
    date: d.date,
    sentence: typeof d.briefing === "string" && d.briefing.length < 400 ? d.briefing : null,
    total: typeof d.total === "number" && Number.isFinite(d.total) ? d.total : 0,
  };
}

export const explorerUrl = (q: string) => `${BIOPULSE_URL}#/?q=${encodeURIComponent(q.trim())}`;

