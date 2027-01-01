"""Life on the web: a fly for everything new on the clipboard, the spider that fetches and wraps it, and the web it builds strand by strand.
All of it is drawn in the buddy's own click-through window, in window coordinates."""
import math, os, random, re, sys, zlib
from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QPainterPath, QPen, QPixmap, QPolygonF

HERE = os.path.dirname(os.path.abspath(__file__)); ART = {}
BUILD = 11.0                                                 # seconds to build a web
ease = lambda u: u * u * (3 - 2 * u)


def art(name):
    if name not in ART: ART[name] = QPixmap(os.path.join(getattr(sys, "_MEIPASS", HERE), "assets", f"housefly_{name}.png")).scaledToWidth(56, Qt.SmoothTransformation)
    return ART[name]


# ---------------------------------------------------------------- small cocoons: the main cocoon's design, one of its own for every copied thing
def look(item):
    """Colour says what it is; the silk, the shape and the tilt come from the content, so each one is different and always the same again."""
    kind, v = item
    if kind == "image": seed = zlib.crc32(f"{v.width()}x{v.height()}:{v.pixel(v.width() // 2, v.height() // 2)}:{v.pixel(v.width() // 3, v.height() // 4)}".encode()); col = "#ff5fb4"
    else:
        s = v.strip(); seed = zlib.crc32(v.encode("utf-8", "ignore"))
        if re.match(r"(https?://|www\.)\S+$", s): col = "#4fe6ff"                                   # link
        elif re.match(r"[^\s@]+@[^\s@]+\.\w+$", s): col = "#a56bff"                                  # mail address
        elif re.match(r"[A-Za-z]:\\|/\w+/", s): col = "#9fb4c8"                                      # file
        elif re.match(r"[\d\s+().,:/%₹$€-]+$", s): col = "#ffc95e"                                   # number
        elif re.search(r"[{};]|=>|</|def |import |const ", s): col = "#ff8a4a"                       # code
        else: col = "#7cf2c6"                                                                       # words
    r = random.Random(seed)
    return {"col": QColor(col), "w": r.uniform(10.5, 13.5), "h": r.uniform(15, 18.5), "n": r.randint(3, 6), "lean": r.uniform(-7, 7), "cross": r.random() < 0.5, "tilt": r.uniform(-14, 14), "ring": r.randint(0, 2)}


def cocoon(p, x, y, size, lk, wrap=1.0, turn=0.0):
    """size = height in pixels; wrap 0..1 = how much silk is on it already."""
    p.save(); p.translate(x, y); p.rotate(lk["tilt"] + turn); k = size / 36; p.scale(k, k); col, w, h = lk["col"], lk["w"], lk["h"]
    g = QColor(col); g.setAlpha(int(45 * wrap)); p.setPen(Qt.NoPen); p.setBrush(g); p.drawEllipse(QPointF(0, 0), w + 5, h + 4)
    b = QColor(28, 32, 40, int(255 * wrap)); p.setBrush(b); c = QColor(col); c.setAlpha(int(255 * wrap)); p.setPen(QPen(c, 1.8)); p.drawEllipse(QPointF(0, 0), w, h)
    clip = QPainterPath(); clip.addEllipse(QPointF(0, 0), w, h); p.setClipPath(clip, Qt.IntersectClip); c.setAlpha(190); p.setPen(QPen(c, 1.5)); n = lk["n"]; done = wrap * n * (2 if lk["cross"] else 1)
    for i in range(n * (2 if lk["cross"] else 1)):
        if i >= done: break
        y0 = -h + (i % n + 0.7) * 2 * h / n; s = lk["lean"] * (1 if i < n else -1); f = min(1.0, done - i); p.drawLine(QPointF(-w, y0 - s / 2), QPointF(-w + 2 * w * f, y0 - s / 2 + s * f))
    p.setClipping(False)
    if lk["ring"] and wrap >= 1:
        p.setPen(Qt.NoPen); p.setBrush(QColor(255, 255, 255, 150)); p.drawEllipse(QPointF(-w * 0.35, -h * 0.45), 1.8, 2.6)
    p.restore()


# ---------------------------------------------------------------- the web
def along(pts, f):
    """The first part (0..1) of a line of points, and where it ends."""
    if f >= 1: return pts, pts[-1]
    L = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])]; left = sum(L) * max(0.0, f); out = [pts[0]]
    for (a, b), l in zip(zip(pts, pts[1:]), L):
        if left >= l: out.append(b); left -= l; continue
        u = left / max(1e-6, l); out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)); break
    return out, out[-1]


class Life:
    def __init__(self, buddy):
        self.b = buddy; self.mode = None; self.x = self.y = 0.0; self.head = 0.0; self.k = 1.0; self.gait = 0.0; self.u = 0.0
        self.path = []; self.flies = []; self.job = None; self.t = 0.0; self._plan = None; self._key = None; self.bridge = 0.0; self.hang = (0, 0); self.end = (0, 0)
        self.shake = 0.0; self.brush = None; self.store = None; self.home = lambda: None; self.items = lambda: []; self.same = lambda a, b: a is b; self.nest = []; self.synced = 0.0        # Partner sets: put it in the main cocoon / where that cocoon is

    @property
    def active(self): return self.mode is not None

    def webbed(self):
        from pulsedeck_desktop import NO_WEB_SKINS
        return self.b.cfg.get("skin") not in NO_WEB_SKINS

    def pending(self): return [f["item"] for f in self.flies]

    # ---- geometry: spokes first (out, and back along the same strand), then rings from the middle outwards, like a real spider
    def plan(self):
        ax, ay, ang = self.b.web_anchor(); s = self.b.web_size(); key = (ax, ay, round(s, 1))
        if key != self._key:
            self._key = key; r = random.Random(11); P = lambda i, k: (ax + math.cos(A[i]) * s * k * R[i], ay + math.sin(A[i]) * s * k * R[i])
            A = [a + (r.uniform(-0.05, 0.05) if 0 < i < 6 else 0) for i, a in enumerate(ang)]; R = [1.04 if i in (0, 6) else r.uniform(0.86, 1.02) for i in range(7)]
            segs = [];  hub = (ax, ay)
            for i in (0, 6, 3, 1, 5, 2, 4): segs.append(([hub, P(i, 1.0)], True)); segs.append(([P(i, 1.0), hub], False))
            at = hub; order = list(range(7))
            for n, k in enumerate((0.24, 0.42, 0.60, 0.77, 0.93)):
                o = order if n % 2 == 0 else order[::-1]; segs.append(([at, P(o[0], k)], False))
                for a, b in zip(o, o[1:]):
                    p0, p1 = P(a, k), P(b, k); mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2; cx, cy = ax + (mx - ax) * 0.86, ay + (my - ay) * 0.86       # strands hang in a little
                    segs.append(([((1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * cx + u * u * p1[0], (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * cy + u * u * p1[1]) for u in [j / 6 for j in range(7)]], True))
                at = P(o[-1], k)
            W = [sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(q, q[1:])) * (1 if lay else 0.4) for q, lay in segs]; T = sum(W); c = 0; self._plan = []
            for (q, lay), w in zip(segs, W): self._plan.append((q, lay, c / T, (c + w) / T)); c += w
            self.spots = [P(i, k) for i in (1, 2, 3, 4, 5) for k in (0.51, 0.69, 0.85)]; self.gate = P(3, 0.93)
            mid = lambda i, k: tuple((u + v) / 2 * 0.97 + c * 0.03 for u, v, c in zip(P(i, k), P(i + 1, k), hub))           # the holes between two spokes and two rings
            self.gaps = [mid(i, k) for k in (0.51, 0.69, 0.86) for i in range(6)]
        return self._plan

    def weave_at(self, prog):
        for q, lay, a, b in self.plan():
            if prog <= b: return along(q, (prog - a) / max(1e-9, b - a))[1]
        return self._plan[-1][0][-1]

    def bend(self, x, y):
        """Strands tremble around a struggling fly and give way under the mouse."""
        dx = dy = 0.0
        for f in self.flies:
            if f["st"] in ("stuck", "wrap") and f["pull"] > 0.02:
                d = math.hypot(x - f["x"], y - f["y"]); a = f["pull"] * 3.2 * math.exp(-d / 26); dx += a * math.sin(self.t * 47 + d * 0.15); dy += a * math.cos(self.t * 41 + d * 0.15)
        if self.brush:
            bx, by, vx, vy = self.brush; d = math.hypot(x - bx, y - by); a = math.exp(-d / 20); dx += vx * a; dy += vy * a
        return dx, dy

    def strands(self, prog):
        """The silk that exists now, as paths (bent where something pulls at it)."""
        ax, ay, _ = self.b.web_anchor(); calm = not self.brush and not any(f["pull"] > 0.02 for f in self.flies); out = []; R = max(1.0, self.b.web_size())
        for q, lay, a, b in self.plan():
            if prog <= a: break
            if not lay: continue
            pts = along(q, (prog - a) / max(1e-9, b - a))[0] if prog < b else q
            if not calm:
                if len(pts) == 2: p0, p1 = pts; pts = [(p0[0] + (p1[0] - p0[0]) * j / 6, p0[1] + (p1[1] - p0[1]) * j / 6) for j in range(7)]
                w = []
                for x, y in pts: dx, dy = self.bend(x, y); m = min(1.0, math.hypot(x - ax, y - ay) / (R * 0.3)); w.append((x + dx * m, y + dy * m))
                pts = w
            out.append(pts)
        return out

    def pieces(self):
        """What falls down when it is torn."""
        vx = max(-4.0, min(4.0, self.brush[2] * 0.25)) if self.brush else 0.0; out = []
        for q, lay, *_ in self.plan():
            if not lay or random.random() < 0.15: continue
            (x0, y0), (x1, y1) = q[0], q[-1]; m = random.uniform(0.3, 0.8); ln = min(26.0, math.hypot(x1 - x0, y1 - y0) * random.uniform(0.35, 0.7))
            out.append([x0 + (x1 - x0) * m, y0 + (y1 - y0) * m, vx * random.uniform(0.3, 1.2) + random.uniform(-0.8, 0.8), random.uniform(-0.8, 0.8), math.degrees(math.atan2(y1 - y0, x1 - x0)), random.uniform(-5, 5), ln])
        return out

    # ---- the small cocoons: each one stays in a gap of the web
    def mini(self): return max(11.0, min(20.0, self.b.web_size() * 0.125))

    def gap(self):
        """The free hole that is farthest from everything else, or None when the web is full."""
        self.plan(); m = self.home(); s = self.mini(); used = [self.gaps[n["gap"]] for n in self.nest] + [self.gaps[f["gap"]] for f in self.flies if f.get("gap") is not None]; best = None
        for i, g in enumerate(self.gaps):
            far = min([math.hypot(g[0] - u[0], g[1] - u[1]) for u in used] or [999]); main = math.hypot((g[0] - m[0]) * 1.15, g[1] - m[1]) - 14 if m else 999
            d = min(far, main)
            if d >= s * 1.05 and (best is None or d > best[0]): best = (d, i)
        return None if best is None else best[1]

    def sync(self):
        """One small cocoon for each thing in the pocket; gone when it is deleted there."""
        own = self.items(); self.nest = [n for n in self.nest if any(self.same(n["item"], c) for c in own)]; m = self.home()
        for c in own:
            if not any(self.same(n["item"], c) for n in self.nest):
                i = self.gap()
                if i is None: break
                x, y = m or self.gaps[i]; self.nest.append({"item": c, "lk": look(c), "gap": i, "x": x, "y": y, "a": 0.0, "ph": i * 1.7})

    def nest_step(self, dt):
        if not self.webbed() or self.b.in_taskbar(): self.nest = []; return
        if self.t - self.synced > 0.3: self.synced = self.t; self.sync()
        st = self.b.web_state; m = self.home()
        for n in self.nest:                                                       # torn web: they slip back into the main cocoon, and come out again as their gap is woven
            gx, gy = self.gaps[n["gap"]]; on = st == "ok" or (st == "rebuild" and self.b.weave > 0.62 + 0.38 * (n["gap"] // 6 + 1) / 3); tx, ty = (gx, gy) if on or not m else m
            e = min(1.0, dt * 4); n["x"] += (tx - n["x"]) * e; n["y"] += (ty - n["y"]) * e; n["a"] += ((1.0 if on else 0.0) - n["a"]) * e

    def draw_nest(self, p):
        if not self.nest: return
        s = self.mini(); ax, ay, _ = self.b.web_anchor()
        for n in self.nest:
            if n["a"] < 0.03: continue
            dx, dy = self.bend(n["x"], n["y"]); x, y = n["x"] + dx, n["y"] + dy; d = max(1.0, math.hypot(x - ax, y - ay)); ux, uy = (x - ax) / d, (y - ay) / d; r = s * 0.5; p.setOpacity(n["a"])
            p.setPen(QPen(QColor(230, 240, 240, 150), 0.8))                        # held by a thread between the strands around it
            p.drawLine(QPointF(x - ux * r * 1.6, y - uy * r * 1.6), QPointF(x + ux * r * 1.6, y + uy * r * 1.6))
            cocoon(p, x, y, s, n["lk"], 1.0, math.sin(self.t * 1.3 + n["ph"]) * 5); p.setOpacity(1)

    # ---- a new thing was copied
    def catch(self, item):
        b = self.b; web = self.webbed(); m = self.home()
        if not b.isVisible() or m is None or len(self.flies) >= 4 or (web and b.web_state != "ok"): return False      # no web, no fly: it goes straight into the main cocoon
        self.plan(); r = random.Random()
        hole = self.gap() if web and not b.in_taskbar() else None
        if hole is not None: x, y = self.gaps[hole]
        elif web:
            used = [(f["x1"], f["y1"]) for f in self.flies] + [m]; g = self.b.web_size()
            x, y = max(self.spots, key=lambda s: min(min(math.hypot(s[0] - u[0], s[1] - u[1]) for u in used), g * 0.45) + r.uniform(0, g * 0.1))
        else: x, y = m
        W, H = b.width(), b.height(); far = -30 if x > W / 2 else W + 30; x0 = x + math.copysign(min(abs(far - x), 420), far - x)
        self.flies.append({"item": item, "lk": look(item), "st": "in", "t": 0.0, "x0": x0, "y0": r.uniform(0.25, 0.8) * H, "x1": x, "y1": y, "x": x0, "y": H / 2, "a": 0.0, "pull": 0.0, "wrap": 0.0, "ph": r.uniform(0, 6), "web": web, "gap": hole})
        return True

    def fly_size(self): return max(13.0, min(26.0, self.b.web_size() * 0.2))

    def put_away(self, f):
        if f in self.flies: self.flies.remove(f)
        if f.get("gap") is not None and not any(self.same(n["item"], f["item"]) for n in self.nest): self.nest.append({"item": f["item"], "lk": f["lk"], "gap": f["gap"], "x": f["x"], "y": f["y"], "a": 1.0, "ph": f["ph"]})
        if self.store: self.store(f["item"])

    def drop_all(self):
        """The web is gone, or another creature was picked: what was caught is kept anyway."""
        for f in list(self.flies): self.put_away(f)
        self.job = None; self.mode = None; self.bridge = 0.0

    # ---- the spider's trips
    def go(self, pts, then, speed):
        """Run along these points, then do `then`."""
        L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:])); self.path = pts; self.len = max(1.0, L); self.u = 0.0; self.dur = max(0.12, L / speed); self.then = then; self.mode = "run"

    def leave(self):
        """Throws a line over to the web and runs along it."""
        b = self.b; self.plan(); self.x, self.y = b.x, b.y; self.hang = (b.x, b.y); self.end = self.gate; self.bridge = 0.0; self.k = 1.0; b.trick = None; b.wait = max(b.wait, 60)

    def reach(self): return self.fly_size() * 0.45 + self.b.BOX * 0.5 * self.b.size_pct() / 100 * self.k * 0.42       # so that its body does not hide the fly

    def near(self, x, y):
        ax, ay, _ = self.b.web_anchor(); d = math.hypot(x - ax, y - ay); s = self.b.web_size(); return 0.6 + 0.4 * max(0.0, min(1.0, (d - s) / (s * 1.3)))

    def fast(self, a, z): return max(620.0, math.hypot(a[0] - z[0], a[1] - z[1]) / 0.75)

    def step(self, dt):
        b = self.b; self.t += dt; web = self.webbed(); self.nest_step(dt)
        for f in list(self.flies): self.fly_step(f, dt)
        if self.brush: bx, by, vx, vy = self.brush; self.brush = None if abs(vx) + abs(vy) < 0.3 else (bx, by, vx * 0.86, vy * 0.86)
        if not web:
            if self.active: self.mode = None; self.bridge = 0.0
            if any(f["web"] for f in self.flies): self.drop_all()
            return
        if b.mode not in ("pulse", "hex", "happy"): return                                                      # raging or changing: it waits
        if not self.active:
            self.gait = 0.0
            if b.web_state == "rebuild": self.leave(); self.go([(self.x, self.y), self.gate, b.web_anchor()[:2]], "build", self.fast((self.x, self.y), self.gate) * 0.8)
            elif any(f["st"] in ("stuck",) or (f["st"] == "in" and f["t"] > 0.9) for f in self.flies if f["web"]) and b.web_state == "ok": self.leave(); self.next()
            return
        self.bridge = min(1.0, self.bridge + dt / 0.14) if self.mode != "back" else self.bridge
        x0, y0 = self.x, self.y
        if self.mode == "run":
            if self.bridge >= 1: self.u += dt / self.dur
            u = min(1.0, self.u); self.x, self.y = along(self.path, u if self.then in ("build", "stow") else min(1.0, 1.25 * u - 0.25 * u * u))[1]
            if self.u >= 1: self.arrive()
        elif self.mode == "build":
            b.weave = min(1.0, b.weave + dt / BUILD); self.x, self.y = self.weave_at(b.weave)
            if b.weave >= 1: b.web_state = "ok"; b.weave = 0.0; b.speak_done_web(); self.next()
        elif self.mode == "wrap":
            f = self.job; f["wrap"] = min(1.0, f["wrap"] + dt / 1.5); a = self.a0 + ease(f["wrap"]) * math.pi * 1.5; r = self.reach(); self.x += (f["x"] + math.cos(a) * r - self.x) * min(1.0, dt * 12); self.y += (f["y"] + math.sin(a) * r - self.y) * min(1.0, dt * 12)      # beside it, turning it round
            if f["wrap"] >= 1:
                m = self.home()
                if m is None or f["gap"] is not None: self.put_away(f); self.next()            # wrapped up: it stays right there in its gap
                else: f["st"] = "bundle"; self.go([(self.x, self.y), m], "stow", 150.0)
        if b.web_state == "broken" and self.mode in ("run", "wrap"): self.drop_all(); return
        d = math.hypot(self.x - x0, self.y - y0); w = self.near(self.x, self.y); self.k += (w - self.k) * min(1.0, dt * 8)
        self.gait = min(3.2, d / max(0.5, 1.7 * b.size_pct() / 100 * self.k)) if self.mode != "wrap" else 1.6
        if d > 0.05 and self.mode != "wrap" or self.mode == "wrap":
            want = math.degrees(math.atan2(self.job["y"] - self.y, self.job["x"] - self.x) if self.mode == "wrap" else math.atan2(self.y - y0, self.x - x0)) - 90
            self.head += ((want - self.head + 180) % 360 - 180) * min(1.0, dt * 14)

    def next(self):
        """The next thing to do: another fly, or back to the thread."""
        here = (self.x, self.y); f = next((f for f in self.flies if f["web"] and f["st"] in ("in", "stuck")), None)
        if f:
            self.job = f; pts = [here] + ([self.gate] if math.hypot(here[0] - self.gate[0], here[1] - self.gate[1]) > self.b.web_size() else []); z = pts[-1]; d = math.hypot(z[0] - f["x1"], z[1] - f["y1"]); r = self.reach() * 0.65
            if d > r: pts.append((f["x1"] + (z[0] - f["x1"]) * r / d, f["y1"] + (z[1] - f["y1"]) * r / d))           # stops right beside it
            else: pts.append((z[0] + 0.1, z[1]))
            self.go(pts, "wrap", self.fast(here, (f["x1"], f["y1"])))
        else: self.job = None; self.go([here, self.gate, self.hang], "home", max(330.0, math.hypot(here[0] - self.hang[0], here[1] - self.hang[1]) / 1.6))

    def arrive(self):
        b = self.b
        if self.then == "build": self.mode = "build"
        elif self.then == "wrap":
            if self.job["st"] == "in": self.u = 1.0; return                                                      # it is there first: wait for the fly
            self.job["st"] = "wrap"; self.mode = "wrap"; self.a0 = math.atan2(self.y - self.job["y"], self.x - self.job["x"])
        elif self.then == "stow": f, self.job = self.job, None; self.put_away(f); self.next()
        else: self.mode = None; self.bridge = 0.0; b.x, b.tx = self.hang[0], self.hang[0]; b.wait = 150; b.look_rot = (self.head + 180) % 360 - 180; b.rail0 = b.x

    def fly_step(self, f, dt):
        f["t"] += dt; t = f["t"]
        if f["st"] == "in":
            u = min(1.0, t / 1.35); e = ease(u); q = 1 - u; x0, y0 = f["x"], f["y"]                                # a fly never flies straight
            f["x"] = f["x0"] + (f["x1"] - f["x0"]) * e + math.sin(t * 7 + f["ph"]) * 26 * q; f["y"] = f["y0"] + (f["y1"] - f["y0"]) * e + (math.sin(t * 11 + f["ph"] * 2) * 20 + math.sin(t * 23) * 6) * q
            if math.hypot(f["x"] - x0, f["y"] - y0) > 0.2: f["a"] = math.degrees(math.atan2(f["y"] - y0, f["x"] - x0))
            if u >= 1: f["st"] = "stuck"; f["pull"] = 1.6; f["x"], f["y"] = f["x1"], f["y1"]; f["ts"] = t
        elif f["st"] == "stuck":
            s = t - f["ts"]; f["pull"] = 0.35 + 1.1 * math.exp(-s * 1.5) + 0.5 * max(0.0, math.sin(s * 3.1)) ** 6           # it fights, rests, fights again
            if not f["web"]:                                                                                        # no spider here: the cocoon itself takes it in
                f["wrap"] = min(1.0, f["wrap"] + dt / 0.9)
                if f["wrap"] >= 1: self.put_away(f)
        elif f["st"] == "wrap": f["pull"] = 0.4 * (1 - f["wrap"])
        elif f["st"] == "bundle":                                                                                   # on a short thread behind the spider
            f["pull"] = 0.0; a = math.radians(self.head + 90); L = self.reach() + 2; f["x"] += (self.x - math.cos(a) * L - f["x"]) * min(1.0, dt * 9); f["y"] += (self.y - math.sin(a) * L + 3 - f["y"]) * min(1.0, dt * 9)

    # ---- drawing
    def draw_lines(self, p):
        """The silk the spider runs on."""
        if not self.active: return
        (x0, y0), (x1, y1) = self.hang, self.end; f = self.bridge; p.setPen(QPen(QColor(220, 230, 235, self.b.silk(110)), 1.1)); p.setBrush(Qt.NoBrush); p.drawLine(QPointF(x0, 0), QPointF(x0, y0))
        ex, ey = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f; d = math.hypot(ex - x0, ey - y0); q = QPainterPath(QPointF(x0, y0)); on = min(abs(self.x - x0), abs(self.x - ex)) > 12 and min(x0, ex) < self.x < max(x0, ex)
        if on and self.mode == "run": q.lineTo(QPointF(self.x, self.y)); q.lineTo(QPointF(ex, ey))
        else: q.quadTo(QPointF((x0 + ex) / 2, (y0 + ey) / 2 + min(26.0, d * 0.05)), QPointF(ex, ey))
        p.drawPath(q)

    def draw_flies(self, p):
        s = self.fly_size()
        for f in self.flies:
            x, y = f["x"], f["y"]; st = f["st"]; j = f["pull"] * 1.5; x += j * math.sin(self.t * 47); y += j * math.cos(self.t * 41)
            if st == "bundle": p.setPen(QPen(QColor(230, 240, 240, 170), 1)); p.drawLine(QPointF(self.x, self.y), QPointF(x, y)); cocoon(p, x, y, s * 1.05, f["lk"]); continue
            if f["wrap"] < 0.75:
                im = art("fly" if st == "in" else "stuck"); k = s * (1.5 if st == "in" else 1.35) / max(1, im.width()); p.save(); p.translate(x, y); p.rotate(f["a"] + (math.sin(self.t * 38) * 9 * min(1.0, f["pull"]) if st != "in" else 0)); p.setOpacity(1 - max(0.0, f["wrap"] - 0.45) / 0.3)
                if st == "in": p.scale(1, 0.82 + 0.18 * math.sin(self.t * 70))                                    # wings
                h = im.height() * k; p.drawPixmap(QRectF(-im.width() * k / 2, -h / 2, im.width() * k, h), im, QRectF(im.rect())); p.restore()
            if f["wrap"] > 0: cocoon(p, x, y, (s * 1.05 if f["gap"] is None else s * 1.05 + (self.mini() - s * 1.05) * f["wrap"]), f["lk"], f["wrap"], (1 - f["wrap"]) * 200)
