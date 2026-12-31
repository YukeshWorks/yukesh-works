// Homes for the PulseDeck creatures: a nest, a web, a lantern, a shell, a crystal cave, a burrow, a chest... By Yukesh Kumar.
// draw(c, type, w, {pal, notes, eyes, look, open, glow, t}) - (0,0) is the middle of the doorway, w is the full width in px.
(function () {
  const T = Math.PI * 2, rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const PAL = { ember: ["#ff9a3d", "#ffd98a", "#3a2018", "#6b3a22"], storm: ["#46d9ff", "#c9f6ff", "#151d33", "#2c3f66"], pink: ["#ff5fb4", "#ffd0e8", "#2a2333", "#5a4a66"], mint: ["#4be3a8", "#d5ffee", "#15231f", "#2d4f45"], violet: ["#a56bff", "#e6d6ff", "#1d1730", "#43346b"], gold: ["#ffc95e", "#fff0c2", "#2b2114", "#6b5128"], cyan: ["#4fe6ff", "#dafaff", "#12242c", "#26505e"], rose: ["#ff6f91", "#ffe0e8", "#2c1a20", "#6a3a48"] };
  const mix = (a, b, k) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, "0")).join(""); };
  const hole = (c, rx, ry, col, y = 0) => { const g = c.createRadialGradient(0, y - ry * .2, 1, 0, y, rx * 1.15); g.addColorStop(0, "#020204"); g.addColorStop(.7, "#050409"); g.addColorStop(1, mix("#050409", col, .28)); c.fillStyle = g; c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, T); c.fill(); };
  const poly = (c, pts, f, s, w = 1) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = w; c.stroke(); } };
  const crystal = (c, x, y, h, w, a, P) => { c.save(); c.translate(x, y); c.rotate(a); poly(c, [[-w, 0], [-w * .9, -h * .7], [0, -h], [w * .9, -h * .7], [w, 0]], mix(P[2], P[0], .55), P[1], .7); poly(c, [[-w, 0], [-w * .9, -h * .7], [0, -h], [-w * .1, -h * .62], [-w * .15, 0]], mix(P[0], P[1], .45)); poly(c, [[w * .35, 0], [w * .3, -h * .6], [w * .9, -h * .7], [w, 0]], mix(P[2], P[0], .3)); c.restore(); };

  // The cocoon and the egg nest from the Windows app, line for line: same shapes, same swing, same glow. They are drawn live, never cached.
  const LIVE = {
    cocoon(c, P, t, full) {
      const cx = Math.sin(t * 1.6) * 2, C = P[0], el = (x, y, a, b) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, T); };
      c.strokeStyle = "rgba(220,235,235,.51)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -19); c.lineTo(cx, -7); c.stroke();
      c.save(); c.translate(cx, 5); c.scale(.6, .6); c.fillStyle = C; c.globalAlpha = full ? (60 + 50 * Math.sin(t * 3)) / 255 : .1; el(0, 0, 19, 22); c.fill(); c.globalAlpha = 1;
      el(0, 0, 12, 17); c.fillStyle = "rgb(28,32,40)"; c.fill(); c.strokeStyle = C; c.lineWidth = 1.6; c.stroke();
      c.globalAlpha = .59; c.lineWidth = 1; for (let k = -2; k < 3; k++) { c.beginPath(); c.moveTo(-11, k * 6 - 2); c.lineTo(11, k * 6 + 3); c.stroke(); } c.restore();
      return cx;
    },
    eggs(c, P, t) {
      const el = (x, y, a, b) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, T); }; c.save(); c.translate(0, 7);
      c.fillStyle = "rgb(255,140,30)"; c.globalAlpha = (50 + 30 * Math.sin(t * 3)) / 255; el(0, 0, 13, 9); c.fill(); c.globalAlpha = 1;
      c.fillStyle = "rgb(28,22,16)"; el(0, 2, 11, 6); c.fill(); c.strokeStyle = "rgb(255,122,26)"; c.lineWidth = 1.2; c.stroke();
      [[-4, -1], [3, -2], [0, -5]].forEach(([x, y], i) => { const g = .6 + .4 * Math.sin(t * 2.5 + i * 2.1); el(x, y, 3.6, 4.4); c.fillStyle = `rgb(255,${180 + 50 * g | 0},40)`; c.fill(); c.strokeStyle = "rgb(10,10,12)"; c.lineWidth = 1; c.stroke(); c.fillStyle = `rgba(255,250,220,${.78 * g})`; el(x - 1, y - 1.5, 1.1, 1.3); c.fill(); });
      c.restore(); return 0;
    },
  };

  const A = {
    nest(c, P) {
      const R = rng(77); c.lineCap = "round";
      // a branch that carries it
      for (const [w, col] of [[9, "#0b0708"], [7, mix(P[2], "#000000", .15)], [3, mix(P[3], P[0], .12)]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-52, 32); c.bezierCurveTo(-30, 26, 18, 41, 52, 27); c.moveTo(24, 34); c.quadraticCurveTo(38, 38, 46, 43); c.stroke(); }
      const g = c.createRadialGradient(-6, -8, 6, 0, 0, 44); g.addColorStop(0, P[3]); g.addColorStop(1, mix(P[2], "#000000", .35)); c.fillStyle = g; c.beginPath(); c.ellipse(0, 2, 40, 34, 0, 0, T); c.fill();
      for (let i = 0; i < 190; i++) {                                    // woven twigs, dark at the back, lit in front
        const k = i / 190, r = .5 + .52 * Math.sqrt(R()), a = R() * T, len = .5 + R() * .9, tilt = (R() - .5) * .5, li = cl(-Math.cos(a) * .3 - Math.sin(a) * .55 + .3 + (R() - .5) * .5, 0, 1);
        c.save(); c.rotate(tilt * .35); c.strokeStyle = k < .35 ? mix(P[2], "#000000", .3 * R()) : mix(mix(P[2], P[3], .3 + .7 * R()), P[0], li * .42 * k); c.lineWidth = .9 + R() * 1.7; c.beginPath(); c.ellipse(0, 2 + (R() - .5) * 3, 40 * r, 33.5 * r, tilt * .4, a, a + len); c.stroke(); c.restore();
      }
      for (let i = 0; i < 22; i++) { const a = R() * T, x = Math.cos(a) * 38, y = 2 + Math.sin(a) * 32, b = a + (R() - .5) * 1.5; c.strokeStyle = mix(P[3], P[0], R() * .4); c.lineWidth = .8 + R() * .7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * (5 + R() * 8), y + Math.sin(b) * (4 + R() * 6)); c.stroke(); }
      hole(c, 20, 17, P[0]);
      for (let i = 0; i < 46; i++) { const a = R() * T, l = .4 + R() * .8, li = cl(-Math.sin(a) * .7 + .35, 0, 1); c.strokeStyle = mix(P[3], P[0], .15 + li * .55 * R()); c.lineWidth = .9 + R() * 1.3; c.beginPath(); c.ellipse((R() - .5) * 1.5, (R() - .5) * 1.5, 20.5 + R() * 3.5, 17.5 + R() * 3.2, 0, a, a + l); c.stroke(); }
      const leaf = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .5, -s * .42, s, 0); c.quadraticCurveTo(s * .5, s * .42, 0, 0); c.fillStyle = mix(P[0], P[2], .35); c.fill(); c.strokeStyle = mix(P[0], P[1], .4); c.lineWidth = .7; c.stroke(); c.beginPath(); c.moveTo(1, 0); c.lineTo(s * .85, 0); c.stroke(); c.restore(); };
      leaf(-44, 30, -2.3, 13); leaf(-41, 31, -1.5, 10); leaf(43, 30, -.7, 13); leaf(46, 42, .5, 10); leaf(31, -19, -.5, 9);
    },
    web(c, P) {
      const n = 13, R = rng(9), an = [...Array(n)].map((_, i) => i / n * T + (R() - .5) * .18), len = an.map(() => 40 + R() * 11); c.lineCap = "round";
      const p = (i, r) => [Math.cos(an[i % n]) * r * 1.02, Math.sin(an[i % n]) * r * .84];
      c.strokeStyle = mix(P[0], P[1], .35); c.lineWidth = .9; c.globalAlpha = .85; an.forEach((_, i) => { const q = p(i, len[i]); c.beginPath(); c.moveTo(0, 0); c.lineTo(q[0], q[1]); c.stroke(); });
      for (let r = 17; r < 47; r += 4.4) { c.globalAlpha = .9 - r / 90; c.lineWidth = r < 26 ? 1 : .75; c.beginPath(); for (let i = 0; i < n; i++) { const rr = Math.min(r, len[i]), r2 = Math.min(r, len[(i + 1) % n]), a = p(i, rr), b = p(i + 1, r2), m = [(a[0] + b[0]) / 2 * .9, (a[1] + b[1]) / 2 * .9]; c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); } c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { c.strokeStyle = mix(P[2], P[1], .25 + i * .12); c.lineWidth = 2.2 - i * .25; c.beginPath(); c.ellipse(0, 0, 21 - i * .8, 17.5 - i * .7, i * .3, 0, T); c.stroke(); }
      hole(c, 18, 15, P[0]); for (let i = 0; i < 16; i++) { const a = R() * T; c.strokeStyle = P[1]; c.globalAlpha = .5; c.lineWidth = .8; c.beginPath(); c.ellipse(0, 0, 19 + R() * 3, 16 + R() * 2.5, R() * 3, a, a + .7); c.stroke(); } c.globalAlpha = 1;
      for (let i = 0; i < 12; i++) { const q = p(R() * n | 0, 24 + R() * 20); c.fillStyle = P[1]; c.beginPath(); c.arc(q[0], q[1], .9 + R() * .7, 0, T); c.fill(); }
    },
    lantern(c, P) {
      const m = (a, b) => { const g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, a); g.addColorStop(.35, b); g.addColorStop(1, mix(a, "#000000", .3)); return g; }, k = mix(P[2], P[3], .5), l = mix(P[3], P[0], .4);
      c.strokeStyle = l; c.lineWidth = 2.2; c.beginPath(); c.ellipse(0, -37, 11, 8, 0, Math.PI, 0); c.stroke();
      const g = c.createRadialGradient(0, 4, 2, 0, 0, 30); g.addColorStop(0, mix(P[0], "#05060a", .55)); g.addColorStop(1, mix(P[2], "#05060a", .4)); c.fillStyle = g; c.beginPath(); c.moveTo(-17, -23); c.bezierCurveTo(-31, -10, -31, 14, -20, 26); c.lineTo(20, 26); c.bezierCurveTo(31, 14, 31, -10, 17, -23); c.closePath(); c.fill(); c.strokeStyle = mix(P[0], P[1], .3); c.lineWidth = 1.3; c.stroke();
      hole(c, 19, 17, P[0], 1);
      c.strokeStyle = "#ffffff"; c.globalAlpha = .4; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(-21, -10); c.quadraticCurveTo(-26, 3, -20, 15); c.stroke(); c.globalAlpha = 1;
      c.strokeStyle = l; c.lineWidth = 1.8; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 12, -24); c.bezierCurveTo(d * 27, -10, d * 27, 14, d * 15, 27); c.stroke(); }
      poly(c, [[-20, -23], [-12, -32], [12, -32], [20, -23]], m(k, l), "#07090d", 1); poly(c, [[-9, -32], [-5, -37], [5, -37], [9, -32]], m(k, l), "#07090d", 1);
      poly(c, [[-22, 26], [22, 26], [27, 35], [-27, 35]], m(k, l), "#07090d", 1); c.fillStyle = m(mix(k, "#000000", .3), k); c.fillRect(-30, 35, 60, 5);
      for (const [x, y, s] of [[-31, 38, 9], [28, 39, 11], [-20, 40, 7]]) { c.fillStyle = mix(P[0], P[2], .55); for (let i = -2; i < 3; i++) { c.beginPath(); c.ellipse(x + i * 1.6, y - s * .4, 1.5, s * .55, i * .35, 0, T); c.fill(); } }
    },
    shell(c, P) {
      const g = c.createRadialGradient(-12, -18, 4, 0, 0, 52); g.addColorStop(0, mix(P[0], P[1], .75)); g.addColorStop(.45, mix(P[0], P[3], .4)); g.addColorStop(1, P[2]);
      const cor = (x, y, h, a, col) => { c.strokeStyle = col; c.lineCap = "round"; const b = (x, y, h, a, w) => { const X = x + Math.sin(a) * h, Y = y - Math.cos(a) * h; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); if (h > 5) { b(X, Y, h * .66, a - .5, w * .75); b(X, Y, h * .6, a + .55, w * .7); } }; b(x, y, h, a, 3.4); };
      cor(-37, 40, 15, -.25, mix("#ff6fae", P[2], .25)); cor(39, 40, 13, .3, mix("#ff9f6b", P[2], .25)); cor(31, 41, 9, .7, mix("#b57bff", P[2], .2));
      c.beginPath(); c.moveTo(-34, 38); c.bezierCurveTo(-50, 10, -36, -36, 2, -39); c.bezierCurveTo(36, -40, 50, 2, 34, 38); c.quadraticCurveTo(0, 46, -34, 38); c.fillStyle = g; c.fill(); c.strokeStyle = mix(P[0], P[1], .5); c.lineWidth = 1.4; c.stroke();
      c.save(); c.clip(); for (let i = -6; i < 7; i++) { c.strokeStyle = i % 2 ? mix(P[2], "#000000", .1) : mix(P[1], P[0], .3); c.globalAlpha = i % 2 ? .45 : .35; c.lineWidth = i % 2 ? 2.6 : 1.4; c.beginPath(); c.moveTo(0, -40); c.quadraticCurveTo(i * 7.6, -18, i * 8.4, 44); c.stroke(); }
      c.globalAlpha = .28; c.strokeStyle = "#ffffff"; c.lineWidth = 1.6; for (const r of [20, 34, 50]) { c.beginPath(); c.ellipse(0, -36, r, r * .85, 0, .35, Math.PI - .35); c.stroke(); } c.restore(); c.globalAlpha = 1;
      c.fillStyle = mix(P[1], P[0], .35); c.beginPath(); c.ellipse(0, 6, 26, 21, 0, 0, T); c.fill(); hole(c, 21.5, 17, P[0], 6);
      c.fillStyle = mix(P[2], "#000000", .2); c.beginPath(); c.ellipse(0, 42, 48, 5, 0, 0, T); c.fill(); for (const [x, y, r] of [[-25, -30, 2.6], [40, -22, 2], [46, -33, 3]]) { c.strokeStyle = P[1]; c.lineWidth = .9; c.globalAlpha = .8; c.beginPath(); c.arc(x, y, r, 0, T); c.stroke(); } c.globalAlpha = 1;
    },
    cave(c, P) {
      crystal(c, -34, 30, 38, 6, -.34, P); crystal(c, 35, 32, 42, 6.5, .3, P); crystal(c, -14, -16, 25, 5, -.16, P); crystal(c, 9, -18, 30, 5.6, .13, P);
      const r = (p, k) => poly(c, p, mix(P[2], P[3], k), mix(P[2], "#000000", .4), .9);
      r([[-46, 42], [-44, 18], [-33, 0], [-26, -18], [-10, -27], [9, -28], [26, -19], [35, 0], [45, 17], [47, 42]], .45);
      r([[-46, 42], [-44, 18], [-33, 0], [-25, 14], [-29, 42]], .7); r([[-33, 0], [-26, -18], [-10, -27], [-14, -14], [-25, -2]], 1); r([[-10, -27], [9, -28], [12, -15], [-14, -14]], .85); r([[9, -28], [26, -19], [24, -4], [12, -15]], .5); r([[26, -19], [35, 0], [26, 14], [24, -4]], .25); r([[35, 0], [45, 17], [47, 42], [29, 42], [26, 14]], .1);
      c.strokeStyle = mix(P[0], P[1], .25); c.globalAlpha = .85; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-44, 18); c.lineTo(-33, 0); c.lineTo(-26, -18); c.lineTo(-10, -27); c.lineTo(9, -28); c.lineTo(26, -19); c.stroke(); c.globalAlpha = 1;
      c.fillStyle = "#050409"; c.beginPath(); c.moveTo(-22, 41); c.bezierCurveTo(-26, 5, -16, -14, 0, -15); c.bezierCurveTo(16, -14, 26, 5, 22, 41); c.closePath(); c.fill(); c.strokeStyle = mix(P[0], P[3], .35); c.lineWidth = 1.6; c.stroke();
      const g = c.createLinearGradient(0, 10, 0, 42); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, P[0]); c.globalAlpha = .3; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
      crystal(c, -27, 42, 17, 3.6, -.25, P); crystal(c, -21, 43, 10, 2.6, .2, P); crystal(c, 26, 43, 14, 3.2, .22, P); c.fillStyle = mix(P[2], "#000000", .3); c.beginPath(); c.ellipse(0, 43, 50, 3.4, 0, 0, T); c.fill();
    },
    burrow(c, P) {
      const g = c.createLinearGradient(0, -40, 0, 0); g.addColorStop(0, mix(P[0], P[1], .35)); g.addColorStop(1, mix(P[0], P[2], .45));
      const s = c.createLinearGradient(-26, 0, 28, 0); s.addColorStop(0, "#fff2e2"); s.addColorStop(.5, "#e6d2c4"); s.addColorStop(1, "#9d8791"); c.fillStyle = s; c.beginPath(); c.moveTo(-25, -10); c.bezierCurveTo(-24, 14, -31, 30, -34, 42); c.lineTo(34, 42); c.bezierCurveTo(31, 30, 24, 14, 25, -10); c.closePath(); c.fill(); c.strokeStyle = "#171018"; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = mix(P[2], "#000000", .1); c.beginPath(); c.ellipse(0, -7, 41, 7, 0, 0, T); c.fill();
      c.beginPath(); c.moveTo(-48, -8); c.bezierCurveTo(-46, -34, -22, -45, 0, -45); c.bezierCurveTo(22, -45, 46, -34, 48, -8); c.bezierCurveTo(30, -15, -30, -15, -48, -8); c.fillStyle = g; c.fill(); c.strokeStyle = mix(P[0], P[1], .55); c.lineWidth = 1.3; c.stroke();
      c.save(); c.clip(); c.fillStyle = "#fff6ec"; for (const [x, y, rx, ry, a] of [[-26, -25, 7, 5, -.5], [-3, -34, 8.5, 5.5, 0], [22, -28, 7, 5, .5], [9, -19, 4.5, 3.2, .2], [-13, -17, 3.6, 2.4, -.2], [39, -15, 4, 3, .8], [-41, -14, 3.5, 2.6, -.7]]) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, T); c.fill(); } c.restore();
      c.strokeStyle = mix(P[3], "#8a5a3a", .6); c.lineWidth = 3.4; c.beginPath(); c.ellipse(0, 15, 19.5, 18, 0, 0, T); c.stroke(); hole(c, 18, 16.5, P[0], 15);
      for (const [x, h, k] of [[-40, 11, 0], [-35, 15, 1], [-30, 9, 2], [31, 10, 0], [36, 16, 1], [41, 10, 2]]) { c.strokeStyle = mix("#5fd38a", "#123322", k * .3); c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(x, 43); c.quadraticCurveTo(x + (k - 1) * 2, 43 - h * .6, x + (k - 1) * 5, 43 - h); c.stroke(); }
      c.fillStyle = "#0e1a14"; c.beginPath(); c.ellipse(0, 43, 48, 3.4, 0, 0, T); c.fill();
    },
    chest(c, P) {
      const w = (y, h, k) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, mix("#8a5a34", P[2], k)); g.addColorStop(1, mix("#4a2c1a", P[2], k)); return g; };
      c.fillStyle = "#050409"; c.beginPath(); c.roundRect(-38, -14, 76, 24, 4); c.fill();
      const gl = c.createLinearGradient(0, -12, 0, 12); gl.addColorStop(0, "rgba(0,0,0,0)"); gl.addColorStop(1, P[0]); c.globalAlpha = .45; c.fillStyle = gl; c.fillRect(-36, -12, 72, 22); c.globalAlpha = 1;
      c.save(); c.translate(0, -13); c.beginPath(); c.moveTo(-41, 0); c.bezierCurveTo(-41, -24, -30, -29, 0, -29); c.bezierCurveTo(30, -29, 41, -24, 41, 0); c.closePath(); c.fillStyle = w(-29, 29, .1); c.fill(); c.strokeStyle = "#120a08"; c.lineWidth = 1.4; c.stroke(); c.clip(); c.strokeStyle = "#2b180f"; c.lineWidth = 1.1; for (const y of [-21, -13, -6]) { c.beginPath(); c.moveTo(-41, y); c.lineTo(41, y); c.stroke(); } c.restore();
      c.fillStyle = w(10, 32, .05); c.beginPath(); c.roundRect(-40, 9, 80, 33, 4); c.fill(); c.strokeStyle = "#120a08"; c.lineWidth = 1.4; c.stroke(); c.strokeStyle = "#2b180f"; c.lineWidth = 1.1; for (const y of [20, 31]) { c.beginPath(); c.moveTo(-40, y); c.lineTo(40, y); c.stroke(); }
      const M = mix(P[3], P[0], .5); for (const x of [-30, 22]) { c.fillStyle = M; c.fillRect(x, -40, 8, 27); c.fillRect(x, 9, 8, 33); c.fillStyle = P[1]; c.globalAlpha = .5; c.fillRect(x, -40, 1.6, 27); c.fillRect(x, 9, 1.6, 33); c.globalAlpha = 1; for (const y of [-34, -20, 15, 36]) { c.fillStyle = P[1]; c.beginPath(); c.arc(x + 4, y, 1.3, 0, T); c.fill(); } }
      c.fillStyle = M; c.beginPath(); c.roundRect(-7, 5, 14, 15, 3); c.fill(); c.strokeStyle = "#120a08"; c.stroke(); c.fillStyle = "#050409"; c.beginPath(); c.arc(0, 11, 2.2, 0, T); c.fill(); c.fillRect(-.9, 11, 1.8, 5);
    },
    pixel(c, P) {
      const G = ["......hhhh......", "....hhrrrrhh....", "...hrrrrrrrrd...", "..hrrwrrrrwrrd..", ".hrrrrrrrrrrrrd.", "hrrrrrrrrrrrrrrd", ".bbbbbbbbbbbbbb.", ".bmmkkkkkkkkmdb.", ".bmkkkkkkkkkkdb.", ".bmkkkkkkkkkkdb.", ".bmkkkkkkkkkkdb.", ".bmkkkkkkkkkkdb.", ".bmmkkkkkkkkmdb.", "ggbbbbbbbbbbbbgg", "Gggggggggggggggg"], s = 6;
      const K = { h: P[1], r: P[0], d: mix(P[0], P[2], .5), w: "#ffffff", b: "#120e18", m: mix(P[3], P[1], .25), k: "#050409", g: "#3fbf74", G: "#7dffa8" }; K.d = mix(P[0], P[2], .5);
      G.forEach((r, y) => [...r].forEach((q, x) => { if (q !== ".") { c.fillStyle = K[q]; c.fillRect(-48 + x * s, -58 + y * s + 0, s + .3, s + .3); } }));
    },
    pod(c, P) {
      const g = c.createLinearGradient(0, -34, 0, 40); g.addColorStop(0, mix(P[3], P[1], .22)); g.addColorStop(1, P[2]); c.strokeStyle = P[0]; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -34); c.lineTo(0, -43); c.stroke(); c.fillStyle = P[1]; c.beginPath(); c.arc(0, -45, 3, 0, T); c.fill();
      c.fillStyle = g; c.beginPath(); c.roundRect(-40, -34, 80, 72, 20); c.fill(); c.strokeStyle = mix(P[0], P[1], .3); c.lineWidth = 1.6; c.stroke(); c.fillStyle = "#050409"; c.beginPath(); c.roundRect(-29, -20, 58, 40, 13); c.fill(); c.strokeStyle = P[0]; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = P[0]; for (let i = 0; i < 5; i++) { c.globalAlpha = .35 + .13 * i; c.beginPath(); c.roundRect(-16 + i * 7, 26, 4.6, 4.6, 1.4); c.fill(); } c.globalAlpha = 1; c.fillStyle = "#07080d"; c.beginPath(); c.roundRect(-26, 38, 14, 6, 2); c.roundRect(12, 38, 14, 6, 2); c.fill();
    },
  };
  const EY = { shell: 6, burrow: 14, cave: 6, chest: -3, pixel: 1, lantern: 1 }, TOP = { nest: -31, web: -24, lantern: -24, shell: -34, cave: -20, burrow: -36, chest: -34, pixel: -50, pod: -30 };
  const cache = new Map();
  function still(type, w, P, pn, dpr) {
    const k = [type, w | 0, pn, dpr].join(); let i = cache.get(k); if (i) return i; i = document.createElement("canvas"); const z = (w / 104) * dpr; i.width = Math.ceil(w * 1.24 * dpr); i.height = Math.ceil(w * 1.24 * dpr); const c = i.getContext("2d"); c.translate(i.width / 2, i.height / 2 + 6 * z); c.scale(z, z); if (type === "web") { c.shadowColor = "#000c"; c.shadowBlur = 2.4 * z; } A[type](c, P);
    if (cache.size > 24) cache.clear(); i._v = 1; cache.set(k, i); return i;
  }
  const note = (c, x, y, a, s, P) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#f7f4ea"; c.strokeStyle = "#0b0b10"; c.lineWidth = .9; c.beginPath(); c.roundRect(-s * .5, -s * .66, s, s * 1.32, 1.6); c.fill(); c.stroke(); c.strokeStyle = P[0]; c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-s * .3, -s * .36 + i * s * .26); c.lineTo(s * (i === 2 ? .08 : .3), -s * .36 + i * s * .26); c.stroke(); } c.restore(); };
  window.PD_HOME = {
    PAL, types: Object.keys(A).concat(Object.keys(LIVE)), note,
    // which home belongs to which creature
    of(k, group) {
      const X = { ember: ["nest", "ember"], storm: ["nest", "storm"], firefly: ["lantern", "gold"], lumen: ["lantern", "gold"], volt: ["eggs", "gold"], centi: ["eggs", "gold"], beetle: ["burrow", "gold"], ghost: ["lantern", "cyan"], jelly: ["shell", "pink"], heart: ["cave", "ember"], mecha: ["pod", "cyan"], yumi: ["burrow", "pink"], paws: ["burrow", "violet"], hex_spider: ["cocoon", "violet"], m_hex: ["cocoon", "violet"], nox: ["cocoon", "violet"], mech_wire: ["cocoon", "rose"], mech_spider: ["cocoon", "rose"], glitch: ["cocoon", "rose"], valka: ["cave", "pink"], ronin: ["cave", "cyan"], signal: ["pod", "mint"], spider: ["cocoon", "cyan"] };
      const G = { Spiders: ["cocoon", "mint"], Bugs: ["burrow", "mint"], Creatures: ["cave", "violet"], People: ["chest", "gold"], Pixel: ["pixel", "rose"], More: ["pod", "gold"] }; return X[k] || G[group] || ["pod", "mint"];
    },
    draw(c, type, w, o = {}) {
      const P = PAL[o.pal] || PAL.mint, z = w / 104, t = o.t || 0, d = o.dpr || 2; c.save(); c.scale(1 + (o.squash || 0), 1 - (o.squash || 0));
      if (o.glow) { const g = c.createRadialGradient(0, 0, 2, 0, 0, w * .62); g.addColorStop(0, P[0] + "55"); g.addColorStop(1, P[0] + "00"); c.globalAlpha = o.glow; c.fillStyle = g; c.fillRect(-w, -w, w * 2, w * 2); c.globalAlpha = 1; }
      if (LIVE[type]) {
        const q = w / 38; c.scale(q, q); const x = LIVE[type](c, P, t, o.notes > 0);
        if (o.eyes > 0 && type !== "eggs") { c.globalAlpha = Math.min(1, o.eyes); const shut = t % 4.3 < .13, y = 4; c.fillStyle = P[1]; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * 2.4 + (o.look || 0) * .8, y, 1.05, o.happy || shut || o.sleep ? .3 : 1.5, d * .16, 0, T); c.fill(); } }
        c.restore(); return;
      }
      c.save(); c.scale(z, z); for (let i = 0; i < Math.min(3, o.notes || 0); i++) note(c, [9, -11, 0][i], TOP[type] - 4 + [0, 1, -3][i], [.28, -.3, .02][i], 17, P); c.restore();
      const i = still(type, w, P, o.pal, d); c.drawImage(i, -i.width / d / 2, -i.height / d / 2 - 6 * z, i.width / d, i.height / d);
      if (o.eyes > 0) {                                                  // the owner is at home: only two eyes in the dark
        c.scale(z, z); c.translate((o.look || 0) * 3, EY[type] || 0); c.globalAlpha = Math.min(1, o.eyes); const q = t % 4.3, op = o.happy ? .42 : q < .13 || (q > .3 && q < .4) ? .1 : o.sleep ? .16 : 1, px = type === "pixel";
        for (const s of [-1, 1]) { const g = c.createRadialGradient(s * 7, 0, 0, s * 7, 0, 10); g.addColorStop(0, P[0] + "aa"); g.addColorStop(1, P[0] + "00"); c.fillStyle = g; c.fillRect(s * 7 - 10, -10, 20, 20); c.fillStyle = P[1]; if (px) { c.fillRect(s * 9 - 3, -6 * op, 6, 12 * op); continue; } c.save(); c.translate(s * 7, 0); c.rotate(s * .16); c.beginPath(); if (o.happy) { c.lineWidth = 1.8; c.lineCap = "round"; c.strokeStyle = P[1]; c.arc(0, 2.4, 3.6, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); } else { c.ellipse(0, 0, 3.4, Math.max(.6, 4.4 * op), 0, 0, T); c.fill(); } c.restore(); }
      }
      c.restore();
    },
  };
})();
