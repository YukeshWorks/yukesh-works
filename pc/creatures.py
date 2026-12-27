"""Code-drawn creatures for PulseDeck: Firefly and Rhino Beetle.

Every creature is drawn procedurally (no image files), side view, in a bold sticker style: thick navy
outline, flat 2-tone colour, glowing parts. Eyes only - no mouths. Each creature has:
  * its own idle/travel motion (draw(..., moving=True/False))
  * its own tricks: TRICKS = {name: (seconds, fn(u) -> (dx, dy, fx))}, dx/dy in units of R
  * its own home instead of a spider web: draw_home(p, ax, ay, size, t, sx, sy)
Units: 1.0 = half the creature box. Origin = body centre, facing +x. Ground line at y = +0.55.
"""
import math, random
from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QPainter, QPainterPath, QColor, QPen, QBrush, QRadialGradient, QLinearGradient

INK = QColor(11, 14, 20)
OUT = 0.055                                   # outline width in units


def bell(u): return math.sin(math.pi * max(0.0, min(1.0, u)))
def ease(u): u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)


def col(h, a=255):
    c = QColor(h); c.setAlpha(a); return c


def shape(p, path, fill, shade=None, width=OUT):
    """Thick outline + flat fill + a lighter top band (2-tone cel shading)."""
    p.setPen(QPen(INK, width * 2.2, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.setBrush(Qt.NoBrush); p.drawPath(path)
    p.setPen(Qt.NoPen); p.setBrush(col(fill)); p.drawPath(path)
    if shade:
        r = path.boundingRect(); band = QPainterPath(); band.addRect(QRectF(r.x(), r.y(), r.width(), r.height() * 0.42))
        p.setBrush(col(shade)); p.drawPath(path.intersected(band))


def glow(p, x, y, r, c, a=1.0):
    a = max(0.0, min(1.0, a)); g = QRadialGradient(QPointF(x, y), r); cc = QColor(c)
    cc.setAlphaF(0.85 * a); g.setColorAt(0, cc); cc2 = QColor(c); cc2.setAlphaF(0.35 * a); g.setColorAt(0.45, cc2)
    cc3 = QColor(c); cc3.setAlpha(0); g.setColorAt(1, cc3)
    p.setPen(Qt.NoPen); p.setBrush(QBrush(g)); p.drawEllipse(QPointF(x, y), r, r)


def ellipse(cx, cy, rx, ry):
    path = QPainterPath(); path.addEllipse(QPointF(cx, cy), rx, ry); return path


def leg(p, pts, w=0.05, c="#2a2f3a"):
    path = QPainterPath(QPointF(*pts[0]))
    for x, y in pts[1:]: path.lineTo(x, y)
    p.setBrush(Qt.NoBrush)
    p.setPen(QPen(INK, w * 2.4, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.drawPath(path)
    p.setPen(QPen(col(c), w, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin)); p.drawPath(path)


def eye(p, x, y, r, c, t, angry=False, blink_seed=0.0):
    """Big glowing eye, emotion by shape only (angry = slanted lid)."""
    b = 0.15 if ((t + blink_seed) % 4.3) > 4.15 else 1.0
    glow(p, x, y, r * 2.2, col(c), 0.6)
    path = ellipse(x, y, r, r * b); shape(p, path, c, None, OUT * 0.7)
    p.setPen(Qt.NoPen); p.setBrush(QColor(255, 255, 255, 230)); p.drawEllipse(QPointF(x - r * 0.3, y - r * 0.35 * b), r * 0.28, r * 0.28 * b)
    if angry:
        lid = QPainterPath(); lid.moveTo(x - r * 1.3, y - r * 1.25); lid.lineTo(x + r * 1.3, y - r * 0.2); lid.lineTo(x + r * 1.3, y - r * 1.6); lid.closeSubpath()
        p.setBrush(INK); p.drawPath(lid)


def walk_legs(p, t, moving, anchors, length, spread=0.22, c="#2a2f3a", w=0.05, ground=0.55):
    """Side-view insect legs: knee up, foot on the ground, alternating tripod gait."""
    for i, (ax, ay) in enumerate(anchors):
        ph = t * (9 if moving else 1.2) + (math.pi if i % 2 else 0)
        sw = (math.sin(ph) * spread) if moving else math.sin(ph) * 0.02
        lift = max(0.0, math.cos(ph)) * 0.08 if moving else 0.0
        fx = ax + (i - (len(anchors) - 1) / 2) * 0.18 + sw; fy = ground - lift
        kx = (ax + fx) / 2 + 0.02; ky = min(ay, fy) - length * 0.35
        leg(p, [(ax, ay), (kx, ky), (fx, fy)], w, c)


# =============================== FIREFLY ===============================
class Firefly:
    name = "Lumen the Firefly"; home_name = "glow jar"
    C = dict(body="#2b2f45", body2="#4a5170", wing="#bfe8ff", glow="#d8ff3c", eye="#9cf7ff")

    TRICKS = {
        "Loop-de-loop": (2.4, lambda u: (math.sin(2 * math.pi * u) * 0.8, -(1 - math.cos(2 * math.pi * u)) * 0.6, {"fly": 1})),
        "Spiral up": (3.0, lambda u: (math.sin(6 * math.pi * u) * 0.5 * bell(u), -1.1 * bell(u), {"fly": 1})),
        "Blink code": (3.0, lambda u: (0, -0.2 * bell(u), {"fly": 1, "blink": 1})),
        "Swarm": (3.5, lambda u: (0, -0.3 * bell(u), {"fly": 1, "swarm": bell(u)})),
        "Dim & doze": (5.0, lambda u: (0, 0.25 * bell(u), {"dim": bell(u)})),
        "Zip": (1.4, lambda u: (1.6 * bell(u), -0.2 * bell(u), {"fly": 1})),
    }

    def draw(self, p, t, moving, mood, fx):
        flying = moving or fx.get("fly")
        bob = math.sin(t * 3) * 0.08 if flying else math.sin(t * 1.2) * 0.02
        p.translate(0, bob - (0.35 if flying else 0))
        dim = fx.get("dim", 0.0)
        pulse = 0.65 + 0.35 * math.sin(t * 3.2)
        if fx.get("blink"): pulse = 1.0 if int(t * 6) % 3 else 0.15
        pulse *= (1 - 0.8 * dim)
        if not flying: walk_legs(p, t, moving, [(-0.15, 0.08), (0.05, 0.1), (0.25, 0.08)], 0.35, 0.12)
        # wings flap
        fl = math.sin(t * (38 if flying else 2)) * (0.9 if flying else 0.1)
        for k, off in ((0, 0.0), (1, 0.12)):
            p.save(); p.translate(-0.05 + off, -0.18); p.rotate(-25 - 35 * fl - k * 12)
            w_ = ellipse(-0.32, 0, 0.36, 0.13); p.setOpacity(0.55)
            shape(p, w_, self.C["wing"], None, OUT * 0.5); p.setOpacity(1); p.restore()
        # lantern abdomen
        glow(p, -0.55, 0.05, 0.75 + 0.15 * pulse, col(self.C["glow"]), pulse)
        shape(p, ellipse(-0.52, 0.05, 0.3, 0.22), "#f6ff9a" if pulse > 0.5 else "#a7b84a", "#ffffff" if pulse > 0.7 else None)
        p.setPen(QPen(INK, OUT * 1.2)); p.drawLine(QPointF(-0.52, -0.16), QPointF(-0.52, 0.26))
        # thorax + head
        shape(p, ellipse(-0.05, 0.0, 0.32, 0.2), self.C["body"], self.C["body2"])
        shape(p, ellipse(0.35, -0.04, 0.2, 0.19), "#3a3f5c", "#5b6488")
        p.setPen(QPen(INK, OUT * 1.6, Qt.SolidLine, Qt.RoundCap)); p.setBrush(Qt.NoBrush)       # antennae
        for k in (0, 1):
            tw = math.sin(t * 4 + k) * 0.05
            path = QPainterPath(QPointF(0.42, -0.2)); path.quadTo(0.55, -0.45 + tw, 0.72 - k * 0.08, -0.48 + tw); p.drawPath(path)
        eye(p, 0.44, -0.07, 0.085, self.C["eye"], t, mood == "angry")
        if fx.get("swarm"):
            rnd = random.Random(7)
            for k in range(9):
                a = t * (1 + rnd.random()) + k; r = 0.6 + 0.5 * rnd.random()
                glow(p, math.cos(a) * r, math.sin(a * 1.3) * r * 0.6 - 0.2, 0.12, col(self.C["glow"]), fx["swarm"] * (0.5 + 0.5 * math.sin(t * 5 + k)))

    def draw_home(self, p, ax, ay, s, t, sx, sy):     # a glass jar with fireflies' glow inside
        cx = ax + sx * s * 0.45; base = ay + (s * 0.02 if sy < 0 else s * 0.95); h = s * 0.8; w = s * 0.55
        top = base - h
        glow(p, cx, base - h * 0.4, s * 0.55, col(self.C["glow"]), 0.35 + 0.15 * math.sin(t * 2))
        jar = QPainterPath(); jar.addRoundedRect(QRectF(cx - w / 2, top + h * 0.12, w, h * 0.88), w * 0.25, w * 0.25)
        p.setPen(QPen(INK, s * 0.035)); p.setBrush(QColor(190, 235, 255, 45)); p.drawPath(jar)
        p.setBrush(QColor(80, 60, 40)); p.drawRoundedRect(QRectF(cx - w * 0.38, top, w * 0.76, h * 0.14), 3, 3)
        rnd = random.Random(3)
        for k in range(5):
            a = t * (0.8 + rnd.random()) + k * 2
            glow(p, cx + math.cos(a) * w * 0.28, base - h * 0.45 + math.sin(a * 1.4) * h * 0.25, s * 0.06,
                 col(self.C["glow"]), 0.5 + 0.5 * math.sin(t * 4 + k))
        p.setPen(QPen(QColor(255, 255, 255, 120), s * 0.02)); p.drawLine(QPointF(cx - w * 0.3, top + h * 0.25), QPointF(cx - w * 0.3, base - h * 0.15))






# =============================== RHINO BEETLE ===============================
class Beetle:
    name = "Tank the Rhino Beetle"; home_name = "mossy log"
    C = dict(shell="#14304f", shell2="#2f6fb0", shine="#7fd7ff", horn="#1c2433", eye="#ffb02e")

    TRICKS = {
        "Take off": (3.2, lambda u: (0.3 * bell(u), -0.9 * bell(u), {"fly": bell(u)})),
        "Charge": (1.5, lambda u: (1.2 * bell(u), 0, {"charge": 1})),
        "Flip & recover": (3.0, lambda u: (0, 0, {"flip": bell(u)})),
        "Roll orb": (4.0, lambda u: (0.9 * ease(u), 0, {"orb": 1})),
        "Shine": (2.5, lambda u: (0, 0, {"shine": u})),
        "Horn lift": (2.4, lambda u: (0, 0, {"horn": bell(u)})),
    }

    def draw(self, p, t, moving, mood, fx):
        fly = fx.get("fly", 0.0); flip = fx.get("flip", 0.0)
        if flip: p.translate(0, -0.1 * flip); p.rotate(180 * min(1, flip * 1.6)) if flip > 0.0 else None
        if fx.get("orb"):
            rr = 0.3; ox = -0.75
            glow(p, ox, 0.55 - rr, 0.5, QColor(255, 200, 60), 0.6)
            p.save(); p.translate(ox, 0.55 - rr); p.rotate(t * 200); shape(p, ellipse(0, 0, rr, rr), "#ffcf4a", "#fff2a8")
            p.setPen(QPen(QColor(180, 120, 20), OUT)); p.drawLine(QPointF(-rr * 0.7, 0), QPointF(rr * 0.7, 0)); p.restore()
        if fly < 0.2: walk_legs(p, t, moving or fx.get("charge") or fx.get("orb"), [(-0.3, 0.1), (0.0, 0.12), (0.28, 0.1)], 0.35, 0.18 if not fx.get("charge") else 0.3, "#1c2433", 0.06)
        # wings (under the shell) when flying
        if fly > 0.02:
            for k in (0, 1):
                p.save(); p.translate(-0.05, -0.25); p.rotate(-60 - 20 * math.sin(t * 40 + k) * fly - k * 15)
                p.setOpacity(0.5 * fly); shape(p, ellipse(-0.45, 0, 0.5, 0.15), "#d6f0ff", None, OUT * 0.4); p.setOpacity(1); p.restore()
        # shell (dome) - opens a little when flying
        p.save(); p.translate(-0.05, 0); p.rotate(-25 * fly)
        sh = QPainterPath(); sh.moveTo(-0.6, 0.12); sh.cubicTo(-0.6, -0.45, 0.3, -0.5, 0.35, 0.12); sh.closeSubpath()
        shape(p, sh, self.C["shell"], self.C["shell2"])
        sweep = (fx.get("shine", -1) if "shine" in fx else (t * 0.25) % 1.6 - 0.3)
        p.setClipPath(sh); g = QLinearGradient(QPointF(-0.6 + sweep * 1.2, -0.4), QPointF(-0.4 + sweep * 1.2, 0.1))
        g.setColorAt(0, QColor(255, 255, 255, 0)); g.setColorAt(0.5, QColor(160, 230, 255, 170)); g.setColorAt(1, QColor(255, 255, 255, 0))
        p.setPen(Qt.NoPen); p.setBrush(QBrush(g)); p.drawRect(QRectF(-0.7, -0.6, 1.2, 0.8)); p.setClipping(False)
        p.setPen(QPen(INK, OUT * 0.8)); p.drawLine(QPointF(-0.15, -0.33), QPointF(-0.12, 0.12)); p.restore()
        # head + horn
        hl = fx.get("horn", 0.0) + (0.25 if fx.get("charge") else 0) + 0.05 * math.sin(t * 1.4)
        shape(p, ellipse(0.42, 0.02, 0.17, 0.14), "#1f2b3d", "#3d5270")
        p.save(); p.translate(0.5, -0.04); p.rotate(-20 - 30 * hl)
        hn = QPainterPath(); hn.moveTo(0, -0.04); hn.cubicTo(0.2, -0.06, 0.3, -0.2, 0.34, -0.35); hn.cubicTo(0.26, -0.15, 0.16, 0.02, 0, 0.05); hn.closeSubpath()
        shape(p, hn, self.C["horn"], "#4a5a78", OUT * 0.8); p.restore()
        eye(p, 0.46, 0.0, 0.05, self.C["eye"], t, mood == "angry")

    def draw_home(self, p, ax, ay, s, t, sx, sy):     # a short mossy log stump
        base = ay + (s * 0.95 if sy > 0 else s * 0.05); cx = ax + sx * s * 0.45; w = s * 0.7; h = s * 0.42
        p.setPen(QPen(INK, s * 0.035)); p.setBrush(QColor(110, 70, 40)); p.drawRoundedRect(QRectF(cx - w / 2, base - h, w, h), 6, 6)
        p.setBrush(QColor(200, 150, 100)); p.drawEllipse(QPointF(cx + w / 2 - s * 0.05, base - h / 2), s * 0.08, h / 2)
        p.setPen(QPen(QColor(150, 100, 60), s * 0.015)); p.setBrush(Qt.NoBrush)
        for k in (1, 2): p.drawEllipse(QPointF(cx + w / 2 - s * 0.05, base - h / 2), s * 0.08 * k / 3, h / 2 * k / 3)
        p.setPen(Qt.NoPen); p.setBrush(QColor(90, 190, 90))
        for k in range(4): p.drawEllipse(QPointF(cx - w / 2 + w * (0.15 + k * 0.2), base - h + 2), s * 0.07, s * 0.04)
        glow(p, cx - w * 0.2, base - h * 0.5, s * 0.1, QColor(120, 220, 255), 0.3 + 0.3 * math.sin(t * 2.2))




CREATURES = {"firefly": Firefly, "beetle": Beetle}
NAMES = {k: v.name for k, v in CREATURES.items()}


class Creature:
    """Wrapper used by the buddy: holds one creature, draws it at a screen position with scale/facing."""
    def __init__(self, key):
        self.key = key
        if key == "volt":
            from creatures_art import VoltCrawler
            self.c = VoltCrawler(); self.TRICKS = self.c.TRICKS; return
        from creatures_art import CLIPS
        if key == "m_pulse" or (key in CLIPS and key not in CREATURES):
            from creatures_art import ClipArt
            self.c = ClipArt("pulse" if key == "m_pulse" else key); self.TRICKS = self.c.TRICKS; return
        try:
            from creatures_art import art_for
            art = art_for(key)
        except Exception: art = None
        self.c = art or CREATURES[key](); self.TRICKS = self.c.TRICKS

    def draw(self, p, x, y, box, t, moving, face, mood, fx, size_k=1.0):
        u = box * 0.55 * size_k
        p.save(); p.setRenderHint(QPainter.Antialiasing); p.translate(x, y); p.scale(face * u, u)
        if mood == "angry": p.translate(math.sin(t * 40) * 0.02, 0)
        try: self.c.draw(p, t, moving, mood, fx or {})
        finally: p.restore()

    def draw_home(self, p, ax, ay, size, t, sx, sy):
        p.save(); p.setRenderHint(QPainter.Antialiasing)
        try: self.c.draw_home(p, ax, ay, size, t, sx, sy)
        finally: p.restore()
