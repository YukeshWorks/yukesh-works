"""Sprite versions of the creatures, built from Yukesh's parts sheets (assets/cr/*.png).
Same tricks + homes as the code-drawn versions in creatures.py; only the body art changes.
Every part is placed in creature units (1.0 = half the box), facing right; the wrapper flips for left."""
import json, math, os, random, sys
from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QPixmap, QPainter, QColor, QPainterPath, QPen
import creatures as K

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.path.join(getattr(sys, "_MEIPASS", HERE), "assets", "cr")
_PM = {}; _META = None


def meta():
    global _META
    if _META is None:
        try:
            with open(os.path.join(DIR, "meta.json")) as f: _META = json.load(f)
        except Exception: _META = {}
    return _META


def pm(name):
    if name not in _PM: _PM[name] = QPixmap(os.path.join(DIR, name + ".png"))
    return _PM[name]


def have(*names): return all(os.path.exists(os.path.join(DIR, n + ".png")) for n in names)


def spr(p, name, x, y, size, ang=0.0, pivot=False, opacity=1.0, flipy=False):
    """Draw part `name` so it is `size` units wide; centred at (x,y), or with its joint pivot at (x,y)."""
    m = meta().get(name); img = pm(name)
    if not m or img.isNull(): return
    k = size / m["w"]; px, py = (m["px"], m["py"]) if pivot else (m["w"] / 2, m["h"] / 2)
    p.save(); p.translate(x, y); p.rotate(ang)
    if flipy: p.scale(1, -1)
    p.scale(k, k)
    if opacity < 1: p.setOpacity(p.opacity() * opacity)
    p.drawPixmap(QPointF(-px, -py), img); p.restore()


def end_of(name, x, y, size, ang):
    """Far end of a joint part (for attaching the next piece)."""
    m = meta().get(name, {"w": 1, "px": 0}); L = size * (m["w"] - m["px"]) / m["w"] * 0.92
    return x + math.cos(math.radians(ang)) * L, y + math.sin(math.radians(ang)) * L


def legs(p, name, t, moving, anchors, size, base=70, swing=22, speed=9):
    for i, (ax, ay) in enumerate(anchors):
        ph = t * (speed if moving else 1.0) + (math.pi if i % 2 else 0)
        a = base + (math.sin(ph) * swing if moving else math.sin(ph) * 2)
        spr(p, name, ax, ay, size, a, pivot=True)


# ------------------------------------------------------------------ FIREFLY
class FireflyArt(K.Firefly):
    def draw(self, p, t, moving, mood, fx):
        flying = moving or fx.get("fly")
        p.translate(0, (math.sin(t * 3) * 0.08 - 0.35) if flying else math.sin(t * 1.2) * 0.02)
        dim = fx.get("dim", 0.0); pulse = 0.65 + 0.35 * math.sin(t * 3.2)
        if fx.get("blink"): pulse = 1.0 if int(t * 6) % 3 else 0.15
        pulse *= (1 - 0.8 * dim)
        fl = math.sin(t * (38 if flying else 2)) * (24 if flying else 3)
        spr(p, "ff_wing", -0.05, -0.28, 0.85, 205 + fl, True, 0.75)                     # back wing
        if not flying: legs(p, "ff_leg", t, moving, [(-0.05, 0.12), (0.12, 0.14), (0.28, 0.12)], 0.36, 75, 18)
        spr(p, "ff_glow", -0.5, 0.1, 1.3 + 0.35 * pulse, opacity=max(0.05, pulse))
        spr(p, "ff_lantern", -0.48, 0.1, 0.62, -15)
        spr(p, "ff_body", 0.15, -0.05, 1.0)
        spr(p, "ff_wing", 0.0, -0.3, 0.85, 190 + fl * 0.8, True, 0.85)                  # front wing
        if fx.get("swarm"):
            import random as _r; rnd = _r.Random(7)
            for k in range(9):
                a = t * (1 + rnd.random()) + k; r = 0.6 + 0.5 * rnd.random()
                K.glow(p, math.cos(a) * r, math.sin(a * 1.3) * r * 0.6 - 0.2, 0.12, QColor(216, 255, 60), fx["swarm"] * (0.5 + 0.5 * math.sin(t * 5 + k)))
        if mood == "angry": K.glow(p, 0.42, -0.08, 0.25, QColor(255, 60, 60), 0.6)








# ------------------------------------------------------------------ VOLT CRAWLER (side-view centipede)
def _bell(u): return math.sin(math.pi * max(0.0, min(1.0, u)))


class VoltCrawler:
    name = "Volt Crawler"; home_name = "glowing burrow"
    N = 10
    TRICKS = {
        "Rear up": (3.0, lambda u: (0, 0, {"rear": _bell(u)})),
        "Big wave": (3.0, lambda u: (0, 0, {"wave": _bell(u)})),
        "Burrow": (4.5, lambda u: (0, 0, {"burrow": _bell(u)})),
        "Tail flick": (2.2, lambda u: (0, 0, {"flick": _bell(u)})),
        "Charge": (1.6, lambda u: (1.4 * _bell(u), 0, {"charge": 1})),
        "Arch": (3.0, lambda u: (0, -0.25 * _bell(u), {"arch": _bell(u)})),
    }

    def draw(self, p, t, moving, mood, fx):
        rear = fx.get("rear", 0.0); wave = fx.get("wave", 0.0); burrow = fx.get("burrow", 0.0)
        flick = fx.get("flick", 0.0); arch = fx.get("arch", 0.0)
        sp = 0.36; amp = 0.04 + 0.18 * wave + (0.05 if moving else 0)
        pts = []
        for i in range(self.N + 2):                    # 0 = head, 1..N segments, N+1 = tail
            x = 0.6 - 0.62 * (i > 0) - sp * max(0, i - 1)
            y = 0.18 + amp * math.sin(t * (7 if moving else 1.6) - i * 0.7)
            y -= rear * max(0.0, 1 - i / 4.0) * 0.55 + arch * math.sin(math.pi * i / (self.N + 1)) * 0.35
            if i >= self.N - 2: y += flick * math.sin(t * 16) * 0.25 * (i - self.N + 3) / 3
            pts.append((x, y))
        pulse_k = (t * 6.0) % (self.N + 4)
        def hidden(i): return burrow > 0 and (self.N + 1 - i) / (self.N + 1) > 1 - burrow * 1.1
        # legs under each segment
        for i in range(1, self.N + 1):
            if hidden(i): continue
            x, y = pts[i]
            ph = t * (10 if moving else 1.4) - i * 0.8
            spr(p, "cs_leg", x + 0.02, y + 0.12, 0.42, 70 + math.sin(ph) * (25 if moving else 4), True)
        # tail -> head so front pieces overlap
        tx, ty = pts[-1]
        if not hidden(self.N + 1): spr(p, "cs_tail", tx, ty, 0.62, math.degrees(math.atan2(pts[-2][1] - ty, pts[-2][0] - tx)) - 0)
        for i in range(self.N, 0, -1):
            if hidden(i): continue
            x, y = pts[i]; nx, ny = pts[i - 1]
            ang = math.degrees(math.atan2(ny - y, nx - x))
            spr(p, f"cs_seg{i % 4}", x, y, 0.56, ang)
            k = abs(i - pulse_k)
            if k < 1.4: spr(p, "cs_glow", x + 0.05, y - 0.02, 0.5, opacity=max(0.0, 1 - k / 1.4))
        hx, hy = pts[0]
        if not hidden(0):
            spr(p, "cs_head", hx, hy - 0.08, 0.95, math.degrees(math.atan2(hy - pts[1][1], hx - pts[1][0])) * 0.6 + math.sin(t * 4) * 2)
            if mood == "angry": K.glow(p, hx + 0.2, hy - 0.05, 0.3, QColor(255, 60, 30), 0.6)
        if burrow > 0.05:
            p.setPen(Qt.NoPen); p.setBrush(QColor(255, 160, 40, int(120 * burrow))); p.drawEllipse(QPointF(0.4, 0.45), 0.55, 0.16)
            p.setBrush(QColor(20, 16, 12, int(220 * burrow))); p.drawEllipse(QPointF(0.4, 0.45), 0.42, 0.1)

    def draw_home(self, p, ax, ay, s, t, sx, sy):      # a glowing burrow mound
        base = ay + (s * 0.95 if sy > 0 else s * 0.05); cx = ax + sx * s * 0.45
        mound = QPainterPath(); mound.moveTo(cx - s * 0.5, base); mound.quadTo(cx, base - s * 0.55, cx + s * 0.5, base); mound.closeSubpath()
        p.setPen(QPen(K.INK, s * 0.035)); p.setBrush(QColor(70, 50, 35)); p.drawPath(mound)
        K.glow(p, cx, base - s * 0.12, s * 0.3, QColor(255, 150, 30), 0.5 + 0.3 * math.sin(t * 2))
        p.setPen(QPen(K.INK, s * 0.03)); p.setBrush(QColor(15, 10, 8)); p.drawEllipse(QPointF(cx, base - s * 0.12), s * 0.16, s * 0.09)


ART = {
    "firefly": (FireflyArt, ("ff_body", "ff_lantern", "ff_wing", "ff_leg", "ff_glow")),
    "volt": (VoltCrawler, ("cs_head", "cs_seg0", "cs_tail", "cs_leg", "cs_glow")),
}


def art_for(key):
    a = ART.get(key)
    if a and have(*a[1]): return a[0]()
    return None


# ------------------------------------------------------------------ SHARED SET
# The same creatures as the Android and Chrome versions, drawn from assets/clips (one sheet each).
CLIPDIR = os.path.join(os.path.dirname(DIR), "clips")
try:
    with open(os.path.join(CLIPDIR, "clips.json")) as _f: CLIPS = json.load(_f)
except Exception: CLIPS = {}
_up = lambda u: math.sin(math.pi * max(0.0, min(1.0, u)))
_TAU = math.pi * 2
CLIP_TRICKS = {
    "walk": {"Dash": (1.4, lambda u: (1.6 * _up(u), 0, {"go": 1})), "Spin": (1.6, lambda u: (0, 0, {"rot": 360 * u, "go": 1})),
             "Jump": (1.0, lambda u: (0.3 * u * _up(u), -0.7 * _up(u), {"sc": 1 + 0.12 * _up(u)})), "Look up": (1.8, lambda u: (0, 0, {"rot": -68 * _up(u)}))},
    "hop": {"Hop": (1.2, lambda u: (0, -0.45 * abs(math.sin(_TAU * u)), {})), "Big jump": (1.1, lambda u: (0.5 * _up(u), -0.9 * _up(u), {})),
            "Wiggle": (1.6, lambda u: (0, 0, {"rot": 13 * math.sin(_TAU * 4 * u) * _up(u)})), "Come closer": (2.0, lambda u: (0, 0, {"sc": 1 + 0.35 * _up(u)}))},
    "fly": {"Loop": (2.2, lambda u: (math.sin(_TAU * u) * 0.7, -(1 - math.cos(_TAU * u)) * 0.5, {})), "Zip": (1.4, lambda u: (1.6 * _up(u), -0.2 * _up(u), {})),
            "Float up": (2.6, lambda u: (0, -0.9 * _up(u), {})), "Sway": (2.0, lambda u: (0, 0, {"rot": 17 * math.sin(_TAU * 2 * u) * _up(u)}))},
    "still": {"Come closer": (2.4, lambda u: (0, 0, {"sc": 1 + 0.25 * _up(u)})), "Bounce": (1.2, lambda u: (0, -0.25 * abs(math.sin(_TAU * u)), {}))},
}


class ClipArt:
    def __init__(self, key):
        self.m = m = CLIPS[key]; self.name = m["name"]; self.home_name = "spot"; self.still = m["kind"] == "still"
        self.acts = m.get("acts") or [["", 0, m["n"], m["ms"], 1]]; self.names = [a[0] for a in self.acts]
        self.rest = {i for i, a in enumerate(self.acts) if len(a) > 5}                             # hanging and waking up: never in mid-air
        self.TRICKS = {a[0]: (a[2] * a[3] * a[4] / 1000, lambda u, n=a[0]: (0, 0, {"act": n})) for i, a in enumerate(self.acts) if i not in self.rest} if len(self.acts) > 1 else CLIP_TRICKS[m["kind"]]
        self.img = QPixmap(os.path.join(CLIPDIR, key + ".webp")); self.ph = 0.0; self.last = 0.0; self.cur = 0; self.forced = -1; self.prev = 0

    def step(self, t, moving, fx):
        """Which drawing to show. Creatures with several moves change between them; drawings always play in plain order."""
        m = self.m; dt = max(0.0, min(0.1, t - self.last)); self.last = t
        self.ph += dt * (0.18 if m["kind"] == "walk" and not moving and not fx.get("go") else 1.0)
        mv = self.names.index(m["move"]) if m.get("move") else -1
        f = self.names.index(fx["act"]) if fx.get("act") in self.names else mv if moving and mv >= 0 else -1
        a = self.acts[self.cur]
        if f >= 0:
            if self.forced != f or self.cur != f: self.cur = f; self.ph = 0.0
        elif self.forced >= 0 or (len(self.acts) > 1 and self.ph * 1000 >= a[2] * a[3] * a[4]):
            n = 0
            if self.cur == 0 and self.forced < 0:
                n = random.choice([i for i in range(1, len(self.acts)) if i != mv and i not in self.rest and (i != self.prev or len(self.acts) - len(self.rest) <= 3)] or [0]); self.prev = n
            self.cur = n; self.ph = 0.0
        self.forced = f; a = self.acts[self.cur]
        return a[1] + int(self.ph * 1000 / a[3]) % a[2]

    def draw(self, p, t, moving, mood, fx):
        m = self.m; kind = m["kind"]
        if self.img.isNull(): return
        i = self.step(t, moving, fx); s = 2 * m["z"] * fx.get("sc", 1) / max(m["w"], m["h"]); w, h = m["w"] * s, m["h"] * s
        y = 0.0
        if kind == "fly": y = math.sin(t * 2.2) * 0.07 - 0.2
        elif kind == "hop" and moving and not m.get("move"): y = -0.22 * abs(math.sin(t * 7))
        if kind in ("still", "hop"): y += 0.8 - h / 2
        p.save(); p.setRenderHint(QPainter.SmoothPixmapTransform)
        if not m["flip"] and p.transform().m11() < 0: p.scale(-1, 1)
        p.translate(0, y); p.rotate(fx.get("rot", 0))
        p.drawPixmap(QRectF(-w / 2, -h / 2, w, h), self.img, QRectF((i % m["c"]) * m["w"], (i // m["c"]) * m["h"], m["w"], m["h"])); p.restore()

    def draw_home(self, p, cx, cy, s, t, sx, sy): pass
