import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { BIOPULSE_URL, INDEX_URL, explorerUrl, latestBriefing, type Briefing } from "@/lib/biopulse";

/*
 * Live panel for the BioPulse idea card: today's one-sentence biotech briefing, read from BioPulse's
 * small public archive index, plus a compound search that opens the BioPulse explorer.
 * The fetch uses an absolute URL so it also works on the Vercel copy of this site (GitHub Pages
 * serves the file with CORS allowed); the CSP's connect-src lists https://yukeshworks.github.io.
 */
const ACCENT = "45, 212, 191";

const prettyDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const BioPulseLive = () => {
  const [brief, setBrief] = useState<Briefing | null | "error">(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 8000);
    fetch(INDEX_URL, { signal: ctrl.signal, cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => setBrief(latestBriefing(j) ?? "error"))
      .catch(() => setBrief("error"))
      .finally(() => window.clearTimeout(timer));
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) window.open(explorerUrl(q), "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5"
      style={{ borderColor: `rgba(${ACCENT}, 0.22)`, background: `rgba(${ACCENT}, 0.04)` }}
    >
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: `rgb(${ACCENT})` }}>
        <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: `rgb(${ACCENT})` }} aria-hidden="true" />
        Today in biotech
        {brief && brief !== "error" && <span className="font-normal normal-case tracking-normal text-white/40">· {prettyDate(brief.date)}</span>}
      </p>
      <div className="mt-2 min-h-[3rem]" aria-live="polite">
        {brief === null ? (
          <div className="space-y-2" aria-label="Loading today's briefing">
            <div className="h-3.5 w-full animate-pulse rounded bg-white/10" />
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/10" />
          </div>
        ) : brief === "error" || !brief.sentence ? (
          <p className="text-[15px] leading-relaxed text-white/60">
            A daily, evidence-labelled summary of new biotechnology research.{" "}
            <a href={`${BIOPULSE_URL}#/news`} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-2 hover:text-white">
              Read today's news
            </a>
          </p>
        ) : (
          <a href={`${BIOPULSE_URL}#/news`} target="_blank" rel="noopener noreferrer" className="group block text-[15px] leading-relaxed text-white/85 hover:text-white">
            {brief.sentence}
            <span className="ml-1 inline-flex items-center text-xs text-white/45 group-hover:text-white/70">
              {brief.total} new records <ArrowUpRight size={12} className="ml-0.5" />
            </span>
          </a>
        )}
      </div>

      <form onSubmit={submit} className="mt-4 flex gap-2" role="search">
        <label className="relative flex-1">
          <span className="sr-only">Search a compound in BioPulse</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={120}
            placeholder="Which plants make… caffeine? curcumin?"
            className="h-10 w-full rounded-full border border-white/10 bg-black/30 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-white/30 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          className="h-10 rounded-full px-4 text-sm font-semibold transition-transform duration-300 hover:-translate-y-0.5"
          style={{ background: `rgb(${ACCENT})`, color: "#06201c" }}
        >
          Explore
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {["Caffeine", "Curcumin", "Menthol", "Capsaicin"].map((x) => (
          <a
            key={x}
            href={explorerUrl(x)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-white/55 transition-colors hover:border-white/30 hover:text-white"
          >
            {x}
          </a>
        ))}
      </div>
    </div>
  );
};

export default BioPulseLive;
