"""Cyber Centipede skin: a long body that follows the head's path, rippling legs, and an energy pulse
running head -> tail with sparks. Drawn in the buddy's own widget coordinates."""
import math, random, os, sys
from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QPixmap, QPainter, QColor

N_SEG = 18                      # long body


def _bell(u): return math.sin(math.pi * max(0.0, min(1.0, u)))


# centipede-only tricks: the HEAD follows a path (offsets in units of R); the body follows the head naturally.
# fn(u) -> (dx, dy, extras)
CENTI_TRICKS = {
    "Coil": (5.0, lambda u: (lambda a, r: (math.cos(a) * r - 1 * 0, math.sin(a) * r * 0.9, {}))(u * 4 * math.pi, 0.35 + 0.55 * abs(math.cos(math.pi * u)))),
    "Chase tail": (5.0, lambda u: (math.cos(u * 3 * math.pi) - 1, math.sin(u * 3 * math.pi) * 0.85, {})),
    "Figure eight": (5.0, lambda u: (math.sin(2 * math.pi * u) * 1.1, math.sin(4 * math.pi * u) * 0.5, {})),
    "S-wave": (4.0, lambda u: (-1.4 * _bell(u), 0.55 * math.sin(6 * math.pi * u) * _bell(u), {})),
    "Rear up": (3.0, lambda u: (0.0, 0.0, {"rear": _bell(u)})),
    "Tail flick": (2.5, lambda u: (0.0, 0.0, {"flick": _bell(u)})),
    "Strike": (1.4, lambda u: (0.9 * (_bell(min(1, u * 2)) if u < 0.5 else _bell(u)) , 0.0, {"rear": 0.6 * _bell(u)})),
    "Burrow": (5.0, lambda u: (0.0, 0.0, {"burrow": _bell(u)})),
}


class Centipede:
    def __init__(self, assets_dir):
        ld = lambda n: QPixmap(os.path.join(assets_dir, f"rig_centi_{n}.png"))
        self.head, self.seg, self.tail, self.leg = ld("head"), ld("seg"), ld("tail"), ld("leg")
        self.glow, self.spark = ld("glow"), ld("spark")
        self.trail = []          # head path, newest first: [(x, y)]
        self.phase = 0.0         # leg ripple phase

    def reset(self, x, y, heading=0.0):
        sp = 4.0; self.trail = [(x - math.cos(heading) * i * sp, y - math.sin(heading) * i * sp) for i in range(400)]

    def follow(self, x, y):
        if not self.trail: self.reset(x, y)
        hx, hy = self.trail[0]
        d = math.hypot(x - hx, y - hy)
        if d >= 1.0:
            steps = int(d // 1.0)
            for k in range(1, steps + 1):
                self.trail.insert(0, (hx + (x - hx) * k / steps, hy + (y - hy) * k / steps))
            del self.trail[1500:]
        return d

    def points(self, spacing):
        """Head + segment centres spaced along the trail (by arc length)."""
        pts = [self.trail[0]]; acc = 0.0; i = 1
        while len(pts) < N_SEG + 2 and i < len(self.trail):
            (x0, y0), (x1, y1) = self.trail[i - 1], self.trail[i]
            acc += math.hypot(x1 - x0, y1 - y0)
            if acc >= spacing: pts.append((x1, y1)); acc = 0.0
            i += 1
        while len(pts) < N_SEG + 2:                       # trail too short: extend straight back
            (x0, y0), (x1, y1) = pts[-2] if len(pts) > 1 else (pts[0][0] + 1, pts[0][1]), pts[-1]
            a = math.atan2(y1 - y0, x1 - x0); pts.append((x1 + math.cos(a) * spacing, y1 + math.sin(a) * spacing))
        return pts

    def draw(self, p, x, y, box, t, moving, mood="pulse", offset=(0, 0, 0), fx=None):
        fx = fx or {}
        self.fx = fx
        """x, y = head position (widget coords). box = buddy box size. offset = (dx, dy, rot) from tricks."""
        moved = self.follow(x, y)
        if moving or moved > 0.3: self.phase += 0.32
        else: self.phase += 0.05
        W = box * 0.36; sc = W / self.seg.width(); spacing = W * 0.60
        pts = self.points(spacing)
        if not moving:      # resting: a slow living wave rolls down the body
            out = [pts[0]]
            for i in range(1, len(pts)):
                (ax, ay), (bx, by) = pts[i - 1], pts[i]; a = math.atan2(ay - by, ax - bx)
                w_ = W * 0.10 * math.sin(t * 1.8 - i * 0.6) * min(1.0, i / 4)
                out.append((bx - math.sin(a) * w_, by + math.cos(a) * w_))
            pts = out
        dx, dy, rot = offset
        p.save(); p.translate(dx, dy)
        if rot:
            p.translate(x, y); p.rotate(rot); p.translate(-x, -y)
        idle_wave = lambda i: (0 if moving else 3.0 * math.sin(t * 1.6 - i * 0.55))
        def ang_at(i):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            return math.atan2(ay - by, ax - bx)           # direction the piece faces (towards the head)
        rear = fx.get("rear", 0.0); flick = fx.get("flick", 0.0); burrow = fx.get("burrow", 0.0)
        if flick:
            out = list(pts)
            for i in range(N_SEG - 6, len(pts)):
                k_ = (i - (N_SEG - 6)) / 8.0; (ax, ay), (bx, by) = pts[i - 1], pts[i]; a_ = math.atan2(ay - by, ax - bx)
                w_ = W * 0.9 * flick * k_ * math.sin(t * 14)
                out[i] = (bx - math.sin(a_) * w_, by + math.cos(a_) * w_)
            pts = out
        def seg_scale(i): return 1.0 + 0.45 * rear * max(0.0, 1 - i / 5.0)
        def hidden(i): return burrow > 0 and i / (N_SEG + 1) < burrow * 1.1
        def blit(pm, cx, cy, a, s, ox, oy, flip=False, i=0):
            if hidden(i): return
            s *= seg_scale(i)
            p.save(); p.translate(cx, cy); p.rotate(math.degrees(a) - 90)
            if flip: p.scale(-1, 1)
            p.scale(s, s); p.drawPixmap(QPointF(-ox, -oy), pm); p.restore()
        pulse_k = (t * 7.0) % (N_SEG + 4)
        # legs first (under the body), tail -> head: 2 legs per side per segment, swinging front <-> back in a wave
        for i in range(N_SEG, 0, -1):
            if burrow > 0 and i / (N_SEG + 1) < burrow * 1.1: continue
            cx, cy = pts[i]; a = ang_at(i)
            fx_, fy_ = math.cos(a), math.sin(a)               # forward (towards head)
            nx, ny = -fy_, fx_                                # body normal
            for j, along in enumerate((0.22, -0.22)):         # front pair, back pair
                ph = self.phase * (1.0 if moving else 0.35) - i * 0.75 - j * 1.6
                swing = math.sin(ph) * (0.62 if moving else 0.18)            # +front / -back
                lift = max(0.0, math.cos(ph)) * (0.25 if moving else 0.05)  # leg tucks in while it swings forward
                for side in (-1, 1):
                    bx = cx + side * nx * W * 0.30 + fx_ * W * along
                    by = cy + side * ny * W * 0.30 + fy_ * W * along
                    la = a + side * math.pi / 2 + (-swing if side > 0 else swing)
                    p.save(); p.translate(bx, by); p.rotate(math.degrees(la))
                    if side < 0: p.scale(1, -1)
                    s = sc * 0.62 * (1 - lift); p.scale(s, s)
                    p.drawPixmap(QPointF(-20, -self.leg.height() / 2), self.leg); p.restore()
        # tail
        cx, cy = pts[N_SEG + 1]; a = ang_at(N_SEG)
        blit(self.tail, cx + idle_wave(N_SEG + 1) * math.cos(a), cy, a, sc, self.tail.width() / 2, self.tail.height() * 0.72, i=N_SEG + 1)
        # body segments tail -> head (front ones overlap)
        for i in range(N_SEG, 0, -1):
            cx, cy = pts[i]; a = ang_at(i)
            blit(self.seg, cx, cy, a, sc, self.seg.width() / 2, self.seg.height() / 2, i=i)
            k = abs(i - pulse_k) if not hidden(i) else 99
            if k < 1.6:                                       # travelling energy pulse
                p.save(); p.setOpacity(max(0.0, 1 - k / 1.6)); p.translate(cx, cy); s = sc * 0.55
                p.scale(s, s); p.drawPixmap(QPointF(-self.glow.width() / 2, -self.glow.height() / 2), self.glow); p.restore()
            if k < 0.6 and random.random() < 0.5 and i + 1 <= N_SEG:      # spark jumping to the next segment
                mx, my = (cx + pts[i + 1][0]) / 2, (cy + pts[i + 1][1]) / 2
                p.save(); p.setOpacity(0.9); p.translate(mx, my); p.rotate(random.uniform(-40, 40)); s = sc * 0.35
                p.scale(s, s); p.drawPixmap(QPointF(-self.spark.width() / 2, -self.spark.height() / 2), self.spark); p.restore()
        # head (antennae twitch)
        cx, cy = pts[0]; a = ang_at(0) + 0.05 * math.sin(t * 5)
        if mood == "angry": a += 0.08 * math.sin(t * 30)
        if burrow > 0.05:                                     # dirt ring where it dives in / pops out
            p.save(); p.setPen(Qt.NoPen); p.setBrush(QColor(255, 160, 40, int(120 * burrow)))
            p.drawEllipse(QPointF(cx, cy), W * 0.55, W * 0.32); p.setBrush(QColor(20, 16, 12, int(220 * burrow)))
            p.drawEllipse(QPointF(cx, cy), W * 0.42, W * 0.22); p.restore()
        if rear > 0.05:                                       # raised head: glow halo
            p.save(); p.setOpacity(0.6 * rear); s = sc * 0.9 * (1 + rear); p.translate(cx, cy); p.scale(s, s)
            p.drawPixmap(QPointF(-self.glow.width() / 2, -self.glow.height() / 2), self.glow); p.restore()
        blit(self.head, cx, cy, a, sc, self.head.width() / 2, self.head.height() * 0.42, i=0)
        p.restore()
