/**
 * One shared clock for everything that is drawn by code. It watches how fast the phone really is and,
 * only when it cannot keep up, draws the lights less often and then a little coarser.
 * The painted pictures are never touched.
 */
const FPS = [60, 30, 30, 20];
const DETAIL = [1, 1, 0.7, 0.5];

interface Task { draw: (now: number) => void; last: number }

const tasks = new Set<Task>();
const watchers = new Set<() => void>();
let raf = 0, prev = 0, settle = 0, gaps: number[] = [];

const memory = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
/** A phone with 4 GB or less. */
export const lowMemory = memory !== undefined && memory <= 4;
let level = lowMemory ? 1 : 0;

export const detail = () => DETAIL[level];

const slower = () => {
  level += 1;
  if (level >= 2) document.documentElement.dataset.lite = "";
  watchers.forEach(w => w());
};

const loop = (now: number) => {
  raf = tasks.size ? requestAnimationFrame(loop) : 0;
  const gap = now - prev;
  prev = now;
  if (gap > 0 && gap < 250 && now > settle && level < FPS.length - 1) {
    gaps.push(gap);
    if (gaps.length >= 50) {
      const sorted = [...gaps].sort((a, b) => a - b), slow = sorted[37];
      // Battery savers hold the whole screen at an even 30 per second; drawing less would not help there.
      const capped = sorted[25] > 31.5 && sorted[25] < 35 && slow - sorted[12] < 3;
      gaps = [];
      if (slow > 26 && !capped) { slower(); settle = now + 1500; }
    }
  }
  const wait = 1000 / FPS[level] - 3;
  tasks.forEach(task => { if (now - task.last >= wait) { task.last = now; task.draw(now); } });
};

/** Calls draw on the shared clock until the returned function is called. */
export const onPace = (draw: (now: number) => void) => {
  const task: Task = { draw, last: 0 };
  tasks.add(task);
  // Give a page that has just opened time to load before judging its speed.
  settle = Math.max(settle, performance.now() + 2000);
  gaps = [];
  if (!raf) { prev = performance.now(); raf = requestAnimationFrame(loop); }
  return () => { tasks.delete(task); };
};

/** Tells a canvas to resize itself when the detail level drops. */
export const onDetailChange = (fn: () => void) => { watchers.add(fn); return () => { watchers.delete(fn); }; };
