// Lumen, Volt, Tank, Cyber Centipede and Mech wire: the walkers from the Windows and Chrome versions. By Yukesh Kumar.
"use strict";
(()=>{
  const bell = (u) => Math.sin(Math.PI * Math.max(0, Math.min(1, u)));
  const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const rad = (d) => (d * Math.PI) / 180;
  const PIV = {"ff_body":[300,280,150.0,140.0],"ff_lantern":[213,210,106.5,105.0],"ff_glow":[222,224,111.0,112.0],"ff_wing":[329,156,22.4,78.9],"ff_leg":[150,154,10.9,36.0],"cs_head":[242,199,121.0,99.5],"cs_seg0":[115,126,57.5,63.0],"cs_seg1":[117,126,58.5,63.0],"cs_seg2":[118,126,59.0,63.0],"cs_seg3":[124,126,62.0,63.0],"cs_tail":[163,126,81.5,63.0],"cs_leg":[130,98,9.1,30.4],"cs_glow":[120,130,60.0,65.0],"cs_spark":[190,120,95.0,60.0]};
  const SHEET = {"beetle":{"n":21,"c":8,"w":220,"h":173,"ms":33},"centi":{"n":20,"c":8,"w":220,"h":36,"ms":33},"mech_wire":{"n":24,"c":8,"w":197,"h":220,"ms":33}};
  function spr(c, name, x, y, size, ang = 0, pivot = false, alpha = 1) {
    const v = PIV[name], im = need(name); if (!v || !im.complete || !im.naturalWidth) return; const m = { w: v[0], h: v[1], px: v[2], py: v[3] };
    const k = size / m.w, px = pivot ? m.px : m.w / 2, py = pivot ? m.py : m.h / 2;
    c.save(); c.translate(x, y); c.rotate(rad(ang)); c.scale(k, k); c.globalAlpha *= alpha;
    c.drawImage(im, -px, -py); c.restore();
  }
  function endOf(name, x, y, size, ang) {
    const v = PIV[name], L = (size * (v[0] - v[2])) / v[0] * 0.92;
    return [x + Math.cos(rad(ang)) * L, y + Math.sin(rad(ang)) * L];
  }
  function legs(c, name, t, moving, anchors, size, base = 70, swing = 22, speed = 9) {
    anchors.forEach(([ax, ay], i) => {
      const ph = t * (moving ? speed : 1) + (i % 2 ? Math.PI : 0);
      spr(c, name, ax, ay, size, base + Math.sin(ph) * (moving ? swing : 2), true);
    });
  }
  function glow(c, x, y, r, rgb, a) {
    a = Math.max(0, Math.min(1, a)); const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${0.85 * a})`); g.addColorStop(0.45, `rgba(${rgb},${0.35 * a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }

  const BUGS = {
    firefly: {
      name: "Lumen the Firefly", flyer: true,
      tricks: {
        "Loop-de-loop": [2.4, (u) => [Math.sin(2 * Math.PI * u) * 0.8, -(1 - Math.cos(2 * Math.PI * u)) * 0.6, { fly: 1 }]],
        "Spiral up": [3, (u) => [Math.sin(6 * Math.PI * u) * 0.5 * bell(u), -1.1 * bell(u), { fly: 1 }]],
        "Blink code": [3, (u) => [0, -0.2 * bell(u), { fly: 1, blink: 1 }]],
        "Zip": [1.4, (u) => [1.6 * bell(u), -0.2 * bell(u), { fly: 1 }]],
        "Dim & doze": [5, (u) => [0, 0.2 * bell(u), { dim: bell(u) }]],
      },
      draw(c, t, moving, mood, fx) {
        const flying = moving || fx.fly;
        c.translate(0, flying ? Math.sin(t * 3) * 0.08 - 0.35 : Math.sin(t * 1.2) * 0.02);
        let pulse = 0.65 + 0.35 * Math.sin(t * 3.2);
        if (fx.blink) pulse = Math.floor(t * 6) % 3 ? 1 : 0.15;
        pulse *= 1 - 0.8 * (fx.dim || 0);
        const fl = Math.sin(t * (flying ? 38 : 2)) * (flying ? 24 : 3);
        spr(c, "ff_wing", -0.05, -0.28, 0.85, 205 + fl, true, 0.75);
        if (!flying) legs(c, "ff_leg", t, moving, [[-0.05, 0.12], [0.12, 0.14], [0.28, 0.12]], 0.36, 75, 18);
        spr(c, "ff_glow", -0.5, 0.1, 1.3 + 0.35 * pulse, 0, false, Math.max(0.05, pulse));
        spr(c, "ff_lantern", -0.48, 0.1, 0.62, -15);
        spr(c, "ff_body", 0.15, -0.05, 1.0);
        spr(c, "ff_wing", 0.0, -0.3, 0.85, 190 + fl * 0.8, true, 0.85);
      },
    },
    volt: {
      name: "Volt Crawler",
      tricks: {
        "Rear up": [3, (u) => [0, 0, { rear: bell(u) }]],
        "Big wave": [3, (u) => [0, 0, { wave: bell(u) }]],
        "Tail flick": [2.2, (u) => [0, 0, { flick: bell(u) }]],
        Charge: [1.6, (u) => [1.4 * bell(u), 0, {}]],
        Arch: [3, (u) => [0, -0.25 * bell(u), { arch: bell(u) }]],
      },
      draw(c, t, moving, mood, fx) {
        const N = 9, sp = 0.36, amp = 0.04 + 0.18 * (fx.wave || 0) + (moving ? 0.05 : 0), pts = [];
        for (let i = 0; i < N + 2; i++) {
          let x = 0.6 - (i > 0 ? 0.62 : 0) - sp * Math.max(0, i - 1);
          let y = 0.18 + amp * Math.sin(t * (moving ? 7 : 1.6) - i * 0.7);
          y -= (fx.rear || 0) * Math.max(0, 1 - i / 4) * 0.55 + (fx.arch || 0) * Math.sin((Math.PI * i) / (N + 1)) * 0.35;
          if (i >= N - 2) y += (fx.flick || 0) * Math.sin(t * 16) * 0.25 * ((i - N + 3) / 3);
          pts.push([x, y]);
        }
        for (let i = 1; i <= N; i++) { const [x, y] = pts[i]; spr(c, "cs_leg", x + 0.02, y + 0.12, 0.42, 70 + Math.sin(t * (moving ? 10 : 1.4) - i * 0.8) * (moving ? 25 : 4), true); }
        const [tx, ty] = pts[N + 1]; spr(c, "cs_tail", tx, ty, 0.62, (Math.atan2(pts[N][1] - ty, pts[N][0] - tx) * 180) / Math.PI);
        const pk = (t * 6) % (N + 4);
        for (let i = N; i >= 1; i--) {
          const [x, y] = pts[i], [nx, ny] = pts[i - 1];
          spr(c, `cs_seg${i % 4}`, x, y, 0.56, (Math.atan2(ny - y, nx - x) * 180) / Math.PI);
          const k = Math.abs(i - pk); if (k < 1.4) spr(c, "cs_glow", x + 0.05, y - 0.02, 0.5, 0, false, 1 - k / 1.4);
        }
        const [hx, hy] = pts[0];
        spr(c, "cs_head", hx, hy - 0.08, 0.95, ((Math.atan2(hy - pts[1][1], hx - pts[1][0]) * 180) / Math.PI) * 0.6 + Math.sin(t * 4) * 2);
      },
    },
  };

  const TR = { Dash: [1.4, (u) => [1.3 * bell(u), 0, {}]], Jump: [1, (u) => [0.2 * bell(u), -0.6 * bell(u), {}]], Spin: [1.6, (u) => [0, 0, { rot: 360 * u }]] };
  function walker(key, z) {
    const live = { lumen: "firefly", volt: "volt" }[key], art = live && BUGS[live], S0 = SHEET[key], tricks = art ? art.tricks : TR;
    let x = null, y, tx, wait = 1, face = 1, tr = null, ph = 0, away = 0;
    const play = (n) => { const k = Object.keys(tricks); n = n || k[Math.random() * k.length | 0]; tr = { f: tricks[n][1], d: tricks[n][0], t: 0 } };
    return {
      init() { x = null; tr = null }, center() { return [x ?? W / 2, y ?? H / 2] }, notify() { play() }, feed() { play() },
      draw(dt, t) {
        const s = SZ() * 0.3 * z, [ax, ay] = anc(s * 0.62), m = s * 0.62 + 8, span = Math.min(W * 0.32, s * 1.9), chg = S.charge && st.charging; y = ay;
        if (x === null) x = tx = ax;
        const lo = Math.max(m, ax - span), hi = Math.max(lo, Math.min(W - m, ax + span)); let mv = false;
        if (st.tap) play(); if (st.picked > 5.9) play();
        if (tr) { tr.t += dt; if (tr.t >= tr.d) tr = null }
        else if (!st.sleepy) { if (wait > 0) { wait -= dt; if (wait <= 0) { tx = lo + Math.random() * (hi - lo) } }
          else { const d = tx - x, v = s * (live === "firefly" ? 0.85 : 0.5) * dt; if (Math.abs(d) <= v) { x = tx; wait = 2 + Math.random() * 5; if (Math.random() < 0.55) play() } else { x += Math.sign(d) * v; face = Math.sign(d); mv = true } } }
        let dx = 0, dy = 0, fx = {}; if (tr) [dx, dy, fx] = tr.f(Math.min(1, tr.t / tr.d)); if (st.sleepy && live === "firefly") fx = { dim: 1 };
        const X = clamp(x + dx * s * 0.5 * face, m, W - m), Y = y + dy * s * 0.4;
        if (chg) dot(X, Y, s * 0.7, "#4be38a", 0.1 + 0.05 * Math.sin(t * 2.4));
        ctx.save(); ctx.translate(X, Y);
        if (art) { const q = s * (live === "volt" ? 0.36 : 0.5); ctx.scale(face * q, q); if (live === "volt") ctx.translate(1.1, 0); art.draw(ctx, st.sleepy ? t * 0.35 : t, mv, "pulse", fx || {}) }
        else { const im = need("walk_" + key); if (im.complete && im.naturalWidth) { ph += dt * (mv || tr ? 1 : st.sleepy ? 0.05 : 0.18); const i = Math.floor(ph * 1000 / S0.ms) % S0.n, q = s * 1.15 / Math.max(S0.w, S0.h), w = S0.w * q, h = S0.h * q; ctx.scale(face, 1); if (fx.rot) ctx.rotate(rad(fx.rot)); ctx.drawImage(im, i % S0.c * S0.w, Math.floor(i / S0.c) * S0.h, S0.w, S0.h, -w / 2, -h / 2, w, h) } }
        ctx.restore();
      },
    };
  }
  window.WALKERS = () => ({ lumen: walker("lumen", 1), volt: walker("volt", 1.35), beetle: walker("beetle", 0.95), centi: walker("centi", 1.4), mech_wire: walker("mech_wire", 1.1) });
})();
