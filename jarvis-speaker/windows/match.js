// The matching beep (a quick rising sweep) and the search for it in a microphone recording.
const LEN = 0.08, F0 = 1500, F1 = 6000;
function sweep(rate) { const n = Math.round(LEN * rate), x = new Float32Array(n); for (let i = 0; i < n; i++) { const s = i / rate; x[i] = Math.sin(2 * Math.PI * (F0 * s + (F1 - F0) * s * s / (2 * LEN))) * Math.sin(Math.PI * i / n) ** 2; } return x; }
// got: [{at (ms), rate, x}] in order. Returns when the beep starts, or null if it is not clearly there.
function findSweep(got, from, to) {
  const R = 16000, tpl = sweep(R), n = Math.round((to - from) / 1000 * R) + tpl.length, sig = new Float32Array(n);
  for (const g of got) {
    if (g.at > to + 200 || g.at + g.x.length / g.rate * 1000 < from) continue;
    const step = g.rate / R, half = Math.max(1, Math.round(step)), base = (g.at - from) / 1000 * R;
    for (let j = Math.ceil(base); j < base + g.x.length / step; j++) { if (j < 0 || j >= n) continue; const c = Math.floor((j - base) * step); let s = 0, k = 0; for (let q = 0; q < half; q++) if (c + q < g.x.length) { s += g.x[c + q]; k++; } if (k) sig[j] = s / k; }
  }
  const cq = new Float32Array(tpl.length); for (let i = 0; i < tpl.length; i++) { const s = i / R; cq[i] = Math.cos(2 * Math.PI * (F0 * s + (F1 - F0) * s * s / (2 * LEN))) * Math.sin(Math.PI * i / tpl.length) ** 2; }
  const m = n - tpl.length, e = new Float32Array(m); let top = 0, sum = 0;
  for (let i = 0; i < m; i++) { let a = 0, b = 0; for (let k = 0; k < tpl.length; k++) { a += sig[i + k] * tpl[k]; b += sig[i + k] * cq[k]; } e[i] = Math.hypot(a, b); if (e[i] > top) top = e[i]; sum += e[i]; }
  if (!top || top < 7 * sum / m) return null;
  let i = e.findIndex(v => v > top * .5); while (i + 1 < m && e[i + 1] > e[i]) i++; // the first arrival, not an echo off a wall
  return { at: from + i / R * 1000, strength: top / (sum / m) };
}
module.exports = { sweep, findSweep };
// How it is used: server.js sends the beep to one phone at a time, records with the microphone, and calls findSweep
// around the moment the beep was due. The difference is that phone's real delay, including its own sound hardware.
// The microphone recording is kept in memory for the match only and is never written to disk.
