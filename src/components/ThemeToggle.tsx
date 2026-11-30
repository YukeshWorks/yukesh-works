import { useState, useEffect } from "react";
import { Flame, Snowflake, Moon } from "lucide-react";
import { trackTheme } from "@/lib/siteEvents";
import { inkSplash } from "@/lib/inkSplash";

type Theme = "blue" | "red" | "dark";

const themes: { id: Theme; icon: React.ReactNode; label: string }[] = [
  { id: "blue", icon: <Snowflake className="w-4 h-4" />, label: "Ice/Black" },
  { id: "red", icon: <Flame className="w-4 h-4" />, label: "Fire/Black" },
  { id: "dark", icon: <Moon className="w-4 h-4" />, label: "Void" },
];

const ThemeToggle = ({ onThemeChange }: { onThemeChange?: (t: Theme) => void }) => {
  const [current, setCurrent] = useState<Theme>("blue");
  const [anim, setAnim] = useState(false);

  // Read initial theme from localStorage
  useEffect(() => {
    let saved: Theme | null = null;
    try { saved = localStorage.getItem("portfolio-theme") as Theme | null; } catch { /* storage blocked */ }
    if (saved && themes.find(t => t.id === saved)) { setCurrent(saved); apply(saved); }
  }, []);

  // Sync icon with external theme changes (auto-switch on tab change)
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const r = document.documentElement;
      const active = themes.find(t => r.classList.contains(`theme-${t.id}`));
      if (active && active.id !== current) setCurrent(active.id);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [current]);

  const apply = (t: Theme) => {
    const r = document.documentElement;
    r.classList.remove("theme-blue", "theme-red", "theme-dark");
    r.classList.add(`theme-${t}`);
    onThemeChange?.(t);
  };

  const cycle = (e: React.MouseEvent<HTMLButtonElement>) => {
    setAnim(true);
    const next = themes[(themes.findIndex(t => t.id === current) + 1) % themes.length].id;
    const rect = e.currentTarget.getBoundingClientRect();
    inkSplash(rect.left + rect.width / 2, rect.top + rect.height / 2, `theme-${next}`, () => {
      setCurrent(next);
      try { localStorage.setItem("portfolio-theme", next); } catch { /* storage blocked */ }
      apply(next); trackTheme(next);
      setTimeout(() => setAnim(false), 400);
    });
  };

  const data = themes.find(t => t.id === current)!;

  return (
    <button onClick={cycle} className="relative flex items-center justify-center w-10 h-10 glass rounded-full hover:scale-110 transition-all duration-500 group overflow-hidden" title={`Theme: ${data.label}`}>
      <div className={`text-primary transition-all duration-500 ease-out ${anim ? "scale-0 rotate-180 opacity-0" : "scale-100 rotate-0 opacity-100"}`}>
        {data.icon}
      </div>
      <div className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: 'radial-gradient(circle at center, hsl(var(--primary) / 0.3) 0%, transparent 70%)' }} />
    </button>
  );
};

export default ThemeToggle;
