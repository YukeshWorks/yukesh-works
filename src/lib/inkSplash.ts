// Ink-splash theme transition: an organic ink blot floods out from the toggle
// in the next theme's background colour, the theme swaps underneath, then the
// ink dissolves. Falls back to an instant swap for reduced-motion users.

const readBackground = (themeClass: string): string => {
  const probe = document.createElement("div");
  probe.className = themeClass;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const v = getComputedStyle(probe).getPropertyValue("--background").trim();
  probe.remove();
  return v ? `hsl(${v})` : "#000";
};

export function inkSplash(originX: number, originY: number, nextThemeClass: string, swap: () => void) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce || typeof document === "undefined") { swap(); return; }

  const w = window.innerWidth, h = window.innerHeight;
  const maxR = Math.hypot(Math.max(originX, w - originX), Math.max(originY, h - originY)) * 1.35;
  const color = readBackground(nextThemeClass);
  const seed = Math.floor(Math.random() * 1000);
  const ns = "http://www.w3.org/2000/svg";

  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  Object.assign(svg.style, { position: "fixed", inset: "0", zIndex: "9999", pointerEvents: "none", transition: "opacity 450ms ease" });
  svg.innerHTML = `
    <defs>
      <filter id="ink-f" x="-50%" y="-50%" width="200%" height="200%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="${seed}" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="140" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
    <g filter="url(#ink-f)" fill="${color}">
      <circle id="ink-main" cx="${originX}" cy="${originY}" r="0"/>
    </g>`;

  // Satellite droplets ahead of the main blot for a splattered edge.
  const g = svg.querySelector("g")!;
  const drops = Array.from({ length: 10 }, () => {
    const a = Math.random() * Math.PI * 2;
    const c = document.createElementNS(ns, "circle");
    c.setAttribute("r", "0");
    g.appendChild(c);
    return { c, a, d: 0.55 + Math.random() * 0.4, s: 0.04 + Math.random() * 0.06 };
  });
  document.body.appendChild(svg);

  const main = svg.querySelector("#ink-main")!;
  const dur = 900;
  const t0 = performance.now();
  let swapped = false;
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);

  const frame = (now: number) => {
    const t = Math.min(1, (now - t0) / dur);
    const r = ease(t) * maxR;
    main.setAttribute("r", String(r));
    for (const p of drops) {
      const dist = r * p.d * 1.25;
      p.c.setAttribute("cx", String(originX + Math.cos(p.a) * dist));
      p.c.setAttribute("cy", String(originY + Math.sin(p.a) * dist));
      p.c.setAttribute("r", String(maxR * p.s * ease(t)));
    }
    if (t < 1) { requestAnimationFrame(frame); return; }
    if (!swapped) {
      swapped = true;
      swap();
      requestAnimationFrame(() => { svg.style.opacity = "0"; });
      setTimeout(() => svg.remove(), 500);
    }
  };
  requestAnimationFrame(frame);
}
