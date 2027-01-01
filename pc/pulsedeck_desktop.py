"""PulseDeck Desktop - Pulse & Hex corner buddies for Windows/macOS/Linux.

A small transparent, always-on-top, click-through buddy that wanders the top
edge of your screen and reacts to your PC's real battery and RAM.

Run:  python pulsedeck_desktop.py          (or double-click run.bat on Windows)
Tray icon (bottom-right) -> size, tone, demo crisis, quit.
"""
import math, os, random, sys, json
import psutil
from PySide6.QtCore import Qt, QTimer, QPointF, QRectF
from PySide6.QtGui import QPainter, QPixmap, QTransform, QColor, QFont, QIcon, QAction, QPainterPath, QPen, QPolygonF
import moves as MV
from PySide6.QtWidgets import QApplication, QWidget, QSystemTrayIcon, QMenu

HERE = os.path.dirname(os.path.abspath(__file__))
# inside a PyInstaller .exe the assets are unpacked to sys._MEIPASS; settings live next to the .exe
BUNDLE = getattr(sys, "_MEIPASS", HERE)
ASSETS = os.path.join(BUNDLE, "assets")
APPDIR = os.path.dirname(sys.executable) if getattr(sys, "frozen", False) else HERE
VERSION = "2.6.0"
DATADIR = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "PulseDeck")
os.makedirs(DATADIR, exist_ok=True)
CFG = os.path.join(DATADIR, "settings.json")            # survives updates / reinstalls
_old = os.path.join(APPDIR, "settings.json")
if not os.path.exists(CFG) and os.path.exists(_old):
    try:
        import shutil; shutil.copy(_old, CFG)
    except Exception: pass

SETS = {"pulse": 20, "pulsecrawl": 8, "pulsehappy": 12, "pulsetired": 12, "pulseback": 12,
        "hexidle": 20, "hexcrawl": 12, "fight": 20, "hexreturn": 20, "hexangry": 12}

LINES = {  # (clean, spicy, savage)
    "ok":   ("All systems nominal, Sir.", "All systems nominal, Sir. Boring as hell, which is good.",
             "Nothing's on fire. Fucking miracle, honestly."),
    "tired": ("Battery is low, Sir. Plug in soon.", "Running on fumes and pure damn optimism, Sir.",
              "What the fuck have you been doing? Plug me in."),
    "ram":  ("RAM is nearly full, Sir.", "Apps are freeloading in RAM like they pay rent.",
             "Asshole apps squatting in RAM. Kill some."),
    "full": ("Fully charged, Sir. Unplug to protect the battery.", "Fully charged. Unplug me before I get lazy, Sir.",
             "100%, Sir. Unplug me, for fuck's sake."),
    "late": ("It's late, Sir. Rest is a feature.", "Even the spiders are asleep. Put it down, Sir.",
             "Go the fuck to sleep, Sir."),
    "hex":  ("HEX: Critical. Taking over.", "HEX: Step aside, kid. I've got this.",
             "HEX: Step aside, kid. {bat}%. Save your work. Move."),
    "back": ("Systems stable again, Sir.", "Uh... I had that under control, Sir.",
             "Don't look at me like that. I had it handled."),
    "web":  ("Someone touched my web, Sir. Rebuilding it.", "HEY! Who wrecked my web?! Took me all damn night.",
             "WHO THE FUCK TOUCHED MY WEB?!"),
    "hexweb": ("HEX: Do not touch the web.", "HEX: Touch my web again and see what happens.",
               "HEX: Touch it again, asshole. I dare you."),
    "happy": ("Memory cleaned, Sir.", "Squeaky clean. You're welcome, Sir.", "Evicted the bastards. Feels good."),
}


from creatures_art import CLIPS as _CL
RIG = {
    "p": dict(b="body", u="upper", l="lower", bw=534, bh=752, LS=0.92, L1=299, L2=311, lp=(34, 0.45), up=32,
              ay=0.50, ax=0.42, st=170, pl=0.22, bob=10, sw=14, wv=0, f=None, speed=0.030),
    "h": dict(b="hex_body", u="hex_upper", l="hex_lower", bw=458, bh=650, LS=0.82, L1=280, L2=359, lp=(32, 0.5), up=30,
              ay=0.52, ax=0.40, st=185, pl=0.24, bob=6, sw=8, wv=1, f="hex_flames", speed=0.024),
    "k": dict(b="mech_body", u="mech_upper", l="mech_lower", g="mech_glow", gc=(273, 272), bw=544, bh=829, LS=0.85,
              L1=300, L2=380, lp=(93, 0.5), up=100, ay=0.50, ax=0.30, st=175, pl=0.22, bob=5, sw=7, wv=0, f=None, speed=0.026),
    "g": dict(b="glitch_body", u="glitch_upper", l="glitch_lower", g="glitch_glow", gc=(293, 314), bw=543, bh=785, LS=0.85,
              L1=300, L2=360, lp=(83, 0.5), up=82, ay=0.50, ax=0.30, st=230, pl=0.34, bob=0, sw=0, wv=1.6, f=None, speed=0.014,
              glitch=True, idlewave=True, travel=0.6),
    "c": dict(centi=True, code=True, bw=400, bh=400, LS=1.0, L1=1, L2=1, speed=0.02, st=1, pl=0, bob=0, sw=0, wv=0, f=None, travel=0.8),
    **{k: dict(creature=k, code=True, bw=400, bh=400, LS=1.0, L1=1, L2=1, speed=0.02, st=1, pl=0, bob=0, sw=0, wv=0, f=None,
               travel={"firefly": 0.9, "beetle": 0.7, "volt": 0.9}.get(k, 0.9))
       for k in ("firefly", "beetle", "volt") + tuple(c for c in _CL if c not in ("glitch", "beetle", "centi", "mech_wire"))},
    "m": dict(code=True, bw=440, bh=620, LS=1.0, L1=300, L2=330, ay=0.48, ax=0.40, st=175, pl=0.22, bob=4, sw=6,
              wv=0, f=None, speed=0.022),
}
# Same names and groups as the Chrome and Android versions.
from creatures_art import CLIPS
RIGS = ("pulse_spider", "hex_spider", "mech_spider", "glitch", "centi", "mech_wire", "beetle")          # Windows draws these live, leg by leg
SPIDERS = {"auto": "Pulse / Hex (story)", "pulse": "Pulse", "hex": "Hex", "mech2": "Mech spider", "glitch": "Glitch Phantom", "centi": "Cyber Centipede", "mech": "Mech wire"}
CLIP_SKINS = {k: v for k, v in CLIPS.items() if k not in RIGS}
SKIN_GROUPS = {"Bugs": ["firefly", "volt", "beetle"], "Spiders": list(SPIDERS)}
for _k, _v in CLIP_SKINS.items(): SKIN_GROUPS.setdefault(_v["group"], []).append(_k)
SKINS = {**SPIDERS, "firefly": "Lumen", "volt": "Volt", "beetle": "Tank", **{k: v["name"] for k, v in CLIP_SKINS.items()}}
MECH_COL = {"red": (255, 73, 62), "mint": (60, 230, 170), "cyan": (40, 190, 255), "gold": (255, 170, 40), "violet": (170, 90, 255)}


MECH_PAL = {   # (main, accent, light) — "red" is the original PulseDeck 1.8 look
    "red": ((255, 73, 62), (255, 153, 128), (255, 233, 208)),
    "mint": ((60, 230, 170), (150, 255, 210), (225, 255, 240)),
    "cyan": ((40, 190, 255), (130, 220, 255), (220, 245, 255)),
    "gold": ((255, 170, 40), (255, 210, 120), (255, 245, 215)),
    "violet": ((170, 90, 255), (205, 150, 255), (240, 225, 255)),
}


def _neon_spider(p, T, Mv, pal, effort=1.0):
    """Port of PulseDeck 1.8 SpiderStory.creature(): neon wireframe mechanical spider.
    Units as in the app (head at -y); caller scales. Mv adds stride/lift/per-leg offsets."""
    R_, A_, L_ = [QColor(*c) for c in pal]
    def ln(c, a, w, pts, closed=False):
        c = QColor(c); c.setAlphaF(max(0.0, min(1.0, a))); pen = QPen(c, w); pen.setCapStyle(Qt.RoundCap); pen.setJoinStyle(Qt.RoundJoin)
        p.setPen(pen); p.setBrush(Qt.NoBrush); path = QPainterPath(QPointF(pts[0], pts[1]))
        for i in range(2, len(pts), 2): path.lineTo(pts[i], pts[i + 1])
        if closed: path.closeSubpath()
        p.drawPath(path)
    def pt(x, y, r, c, a):
        c = QColor(c); c.setAlphaF(a); p.setPen(Qt.NoPen); p.setBrush(c); p.drawEllipse(QPointF(x, y), r, r)
    def wire(pts, w, a):
        ln(R_, 0.11 * a, w + 2.65, pts); ln(R_, 0.24 * a, w + 1.14, pts); ln(A_, a, w, pts)
    eff = effort * Mv.get("stride", 1.0); lfm = Mv.get("lift", 1.0); rc = Mv.get("reach", 1.0)
    for side in (-1, 1):
        for k in range(4):
            ph = (0.5 * k + T + (0.5 if side == 1 else 0.0)) % 1.0
            E = 2.9 * eff
            if ph <= 0.63: sw = -E + 2 * E * (ph / 0.63); lift = 0.0
            else:
                e = ((ph - 0.63) / 0.37); e = e * e * (3 - 2 * e); sw = E - 2 * E * e; lift = math.sin(e * math.pi) * 2.3 * eff * lfm
            hy = 2.05 * k - 3.15
            fy = 7.1 * k - 12.4 + sw
            rx = (math.sin((k + 0.28) * 1.05) * 2.6 + 12.8) * rc
            fx = side * (rx - lift)
            o = Mv.get("legs", {}).get((side, k))
            if o: fx += o[0] / 40.0; fy -= o[1] / 40.0; lift = max(lift, 1.5)
            mix = lambda a, b, t: a + (b - a) * t
            P = [2.5 * side, hy, (5.25 + lift) * side, hy - 2.6, (lift + 8.9) * side, mix(hy, fy, 0.37) - 2.4,
                 (rx - 1.3 - 0.9 * lift) * side, mix(hy, fy, 0.78) - 0.6, fx, fy]
            wire(P, 0.82, 0.64)
            pt(P[4], P[5], 0.5, A_, 0.75); pt(P[6], P[7], 0.41, R_, 0.9); pt(fx, fy, 0.51, L_, 0.65)
            ln(R_, 0.51, 0.34, [P[0], P[1] + 0.45, P[2], P[3] + 0.69, P[4], P[5] + 0.67])
            pt(2.62 * side, hy, 0.62, A_, 0.89)
    pulse = 0.75 + 0.25 * math.sin(T * 6.28)
    ln(R_, 0.97, 0.69, [0, -4.27, 2.72, -2.5, 2.22, 0.58, 0, 1.71, -2.22, 0.58, -2.72, -2.5], True)
    ln(R_, 0.87, 0.69, [0, 0.43, 3.43, 2.32, 3.18, 5.45, 1.55, 7.21, -1.55, 7.21, -3.18, 5.45, -3.43, 2.32], True)
    ln(L_, 0.94, 0.49, [0, -3.61, 1.62, -2.05, 0, -0.38, -1.62, -2.05], True)
    ln(A_, 0.95 * pulse, 0.51, [0, 1.37, 2.08, 3.76, 0, 5.61, -2.08, 3.76], True)
    ln(R_, 0.65, 0.38, [-3.09, 2.47, 0, 3.55, 3.09, 2.47]); ln(R_, 0.76, 0.41, [-2.77, 5.48, 0, 6.24, 2.77, 5.48])
    ln(A_, 0.7, 0.47, [-1.74, -3.19, -2.76, -5.08, -2.07, -6.39]); ln(A_, 0.7, 0.47, [1.74, -3.19, 2.76, -5.08, 2.07, -6.39])
    blink = 0.15 if (T * 0.5 % 4.0) > 3.85 else 1.0
    pt(-0.82, -3.9, 0.41 * blink, L_, 0.94); pt(0.82, -3.9, 0.41 * blink, L_, 0.94); pt(0, 6.76, 0.57, R_, 0.78 * pulse)


def _gl_state():
    """Wall-clock glitch schedule: always a light RGB split, plus short bursts every 1-3 s."""
    import time as _t
    t = _t.time(); cyc = int(t / 2.0); rc = random.Random(cyc * 7919)
    start = cyc * 2.0 + rc.uniform(0.2, 1.5); dur = rc.uniform(0.12, 0.35)
    burst = start <= t < start + dur
    fr = random.Random(int(t * 24))          # changes 24x per second (glitches snap, not slide)
    return t, burst, fr


def _glitch_body(p, img, ox, oy, R, P):
    t, burst, fr = _gl_state()
    b = img["b"]; W, H = b.width(), b.height()
    d = 5 + 3 * math.sin(t * 3.1) + (fr.uniform(10, 26) if burst else 0)
    p.save(); p.setOpacity(0.55 if not burst else 0.85)
    p.drawPixmap(QPointF(ox - d, oy + (fr.uniform(-4, 4) if burst else 0)), img["cy"])
    p.drawPixmap(QPointF(ox + d, oy), img["mg"]); p.restore()
    if burst:   # slice the body into strips and shove some sideways
        n = 7; hs = H / n
        for i in range(n):
            off = fr.choice([0, 0, 0, fr.uniform(-40, 40)])
            p.drawPixmap(QRectF(ox + off, oy + i * hs, W, hs + 1), b, QRectF(0, i * hs, W, hs + 1))
    else:
        p.drawPixmap(int(ox), int(oy), b)
    # data core: pulse, flicker, and blink out during bursts
    g = img["g"]; pu = 1 + 0.12 * math.sin(t * 4.2) + 0.05 * math.sin(t * 17.3)
    op = 0.6 + 0.35 * (0.5 + 0.5 * math.sin(t * 4.2))
    if burst and fr.random() < 0.4: op = 0.1
    p.save(); p.setOpacity(op); p.translate(ox + R["gc"][0], oy + R["gc"][1]); p.scale(pu, pu)
    p.drawPixmap(int(-g.width() / 2), int(-g.height() / 2), g)
    if burst: p.drawPixmap(int(-g.width() / 2 + fr.uniform(-30, 30)), int(-g.height() / 2), g)
    p.restore()
    # pixel chips breaking off and drifting away, forever
    for i, chip in enumerate(img["chips"] * 2):
        per = 1.6 + 0.3 * (i % 4); ph = (t / per + i * 0.137) % 1.0; k = int(t / per + i * 0.137)
        rr = random.Random(k * 131 + i)
        sx_, sy_ = ox + rr.uniform(0.05, 0.95) * W, oy + rr.uniform(0.1, 0.9) * H
        ang = math.atan2(sy_ - (oy + H / 2), sx_ - (ox + W / 2)); dist = 40 + 220 * ph
        x = sx_ + math.cos(ang) * dist; y = sy_ + math.sin(ang) * dist - 60 * ph
        snap = 1 if int(t * 12 + i) % 5 else 0           # stutters instead of smooth fade
        p.save(); p.setOpacity((1 - ph) * (0.4 + 0.6 * snap)); sc = 0.9 * (1 - 0.5 * ph)
        p.translate(x, y); p.scale(sc, sc); p.drawPixmap(int(-chip.width() / 2), int(-chip.height() / 2), chip); p.restore()


def draw_rig(p, R, img, T, Mv=None, glow=(124, 242, 198)):
    """Procedural 8-leg walk (2-bone IK per leg) in a 1700x1700 local space centred on (0,0).
    Mv = movement modifiers from moves.py (gait/stride/lift/reach/offset/rotation/scale/per-leg raises)."""
    Mv = Mv or {}
    P = math.pi; bw, bh, LS = R["bw"], R["bh"], R["LS"]; L1, L2 = R["L1"] * LS, R["L2"] * LS
    st, lf, rc = Mv.get("stride", 1.0), Mv.get("lift", 1.0), Mv.get("reach", 1.0)
    bob = R["bob"] * 0.2 * Mv.get("bob", 1.0) * math.sin(T * 4 * P); sway = R["sw"] * 0.15 * math.sin(T * 2 * P) * min(1.0, st)  # body glides; legs do the work
    p.save(); p.translate(Mv.get("dx", 0), Mv.get("dy", 0)); p.rotate(Mv.get("rot", 0)); p.scale(Mv.get("sx", 1), Mv.get("sy", 1))
    if R.get("code"):
        pal = next((v for k_, v in MECH_PAL.items() if MECH_COL.get(k_) == tuple(glow)), MECH_PAL["red"])
        if tuple(glow) == (255, 60, 80): pal = MECH_PAL["red"]
        p.scale(44, -44)      # head points down like the other rigs
        _neon_spider(p, T, Mv, pal); p.restore(); return
    if R.get("glitch"):     # whole-body teleport jitter during bursts
        _t, _b, _fr = _gl_state()
        pass                      # body stays rock-stable; only legs move
    ox, oy = -bw / 2 + sway, -bh / 2 + bob
    legs = []
    for side in (-1, 1):
        for k in range(4):
            ay = oy + bh * (R["ay"] + 0.10 * k); ax = sway + side * bw * (R["ax"] - 0.03 * abs(k - 1.5))
            base = math.radians([72, 30, -18, -60][k]); reach = (L1 + L2) * 0.88 * rc
            rx, ry = ax + side * reach * math.cos(base), ay + reach * math.sin(base)
            grp = (k + (0 if side < 0 else 1)) % 2; ph = (T + grp * 0.5) % 1.0
            fx = [1, 1, 1.35, 1.6][k]; stride = R["st"] * fx * st
            if ph < 0.5:
                f = ph / 0.5; off = stride / 2 - stride * f; lift = 0
            else:
                f = (ph - 0.5) / 0.5; e = 0.5 - 0.5 * math.cos(P * f); off = -stride / 2 + stride * e; lift = math.sin(P * f) * lf * min(1.0, st * 2)
            pull = 1 - R["pl"] * fx * lift - 0.06 * (math.sin(P * f) if ph < 0.5 else 0) * min(1.0, st)
            tx, ty = ax + (rx - ax) * pull, ay + (ry - ay) * pull + off
            o = Mv.get("legs", {}).get((side, k))
            if o: tx += o[0]; ty += o[1]; lift = max(lift, 0.8)
            legs.append((ax, ay, tx, ty, side, lift * fx, k))
    def spr(pm, px, py, X, Y, a, s, flip):
        p.save(); p.translate(X, Y); p.rotate(math.degrees(a))
        if flip: p.scale(1, -1)
        p.drawPixmap(QRectF(-px * s, -py * s, pm.width() * s, pm.height() * s), pm, QRectF(pm.rect())); p.restore()
    for ax, ay, tx, ty, side, lift, k in legs:
        dx, dy = tx - ax, ty - ay; d = max(1.0, min(math.hypot(dx, dy), L1 + L2 - 1)); bs = math.atan2(dy, dx)
        A = math.acos(max(-1, min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))))
        a1 = bs - side * A + side * R["wv"] * 0.16 * math.sin(2 * P * (T * 2 + k * 0.25))
        kx, ky = ax + L1 * math.cos(a1), ay + L1 * math.sin(a1)
        a2 = math.atan2(ty - ky, tx - kx) - side * R["wv"] * 0.14 * math.sin(2 * P * (T * 2 + k * 0.25 + 0.15))
        sc = LS * (1 + 0.14 * lift)
        if True:
            spr(img["l"], R["lp"][0], img["l"].height() * R["lp"][1], kx, ky, a2, sc, side < 0)
            spr(img["u"], R["up"], img["u"].height() / 2, ax, ay, a1, sc, False)
    if True:
        if R["f"]:
            p.save(); p.translate(ox + 229, oy + 40); p.rotate(math.degrees(0.03 * math.sin(T * 4 * P)))
            p.scale(1 + 0.03 * math.sin(T * 8 * P), 1 + 0.07 * math.sin(T * 6 * P) + 0.05 * math.sin(T * 10.6 * P))
            p.drawPixmap(-285, -175, img["f"]); p.restore()
        if R.get("glitch"):
            _glitch_body(p, img, ox, oy, R, P); p.restore(); return
        p.drawPixmap(int(ox), int(oy), img["b"])
        if img.get("g") is not None:     # living reactor core: pulse + flicker
            g = img["g"]; pu = 1 + 0.10 * math.sin(T * 2 * P) + 0.03 * math.sin(T * 13.7)
            p.save(); p.setOpacity(0.55 + 0.35 * (0.5 + 0.5 * math.sin(T * 2 * P)))
            p.translate(ox + R["gc"][0], oy + R["gc"][1]); p.scale(pu, pu)
            p.drawPixmap(int(-g.width() / 2), int(-g.height() / 2), g); p.restore()
    p.restore()


DEFAULTS = {"size": 55, "tone": 1, "area": "top", "rect": None, "skin": "mech2", "glow": "red",
            "moves": MV.ALL_MOVES, "trick_rate": 50, "speed": 100, "web_light": 100}


def _crash_log(where):
    import traceback
    try:
        with open(os.path.join(DATADIR, "crash_log.txt"), "a", encoding="utf-8") as f:
            f.write(f"--- {where} {__import__('time').strftime('%Y-%m-%d %H:%M:%S')}\n{traceback.format_exc()}\n")
    except Exception: pass


def name_in_spider(n): return n in MV.TRICKS


CREATURE_SKINS = ("firefly", "beetle", "volt") + tuple(CLIP_SKINS)
NO_WEB_SKINS = CREATURE_SKINS          # these live in their own homes, not webs


def load_cfg():
    try:
        with open(CFG) as f:
            c = {**DEFAULTS, **json.load(f)}
            c["skin"] = {"rift": "ember", "bat": "storm"}.get(c.get("skin"), c.get("skin"))
            if c.get("skin") not in SKINS: c["skin"] = "firefly"      # its creature was removed
            return c
    except Exception:
        return dict(DEFAULTS)


def save_cfg(c):
    try:
        with open(CFG, "w") as f:
            json.dump(c, f)
    except Exception:
        pass


class Buddy(QWidget):
    BOX = 220  # logical size of the buddy area at 100%

    def __init__(self):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool
                         | Qt.WindowTransparentForInput)
        self.setAttribute(Qt.WA_TranslucentBackground)
        self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.cfg = load_cfg()
        self.frames = {k: [QPixmap(os.path.join(ASSETS, f"{k}_{i:02d}.png")) for i in range(n)]
                       for k, n in SETS.items()}
        ld = lambda n: QPixmap(os.path.join(ASSETS, f"rig_{n}.png"))
        self.rigimg = {k: ({"b": ld(R["b"]), "u": ld(R["u"]), "l": ld(R["l"]), "f": ld(R["f"]) if R["f"] else None, "g": ld(R["g"]) if R.get("g") else None,
                            **({"cy": ld("glitch_cyan"), "mg": ld("glitch_mag"), "chips": [ld(f"glitch_chip{i}") for i in range(6)]}
                               if R.get("glitch") else {})}
                           if not R.get("code") else None) for k, R in RIG.items()}
        self.trick = None; self.walkstyle = "Walk"; self.rest_count = 0
        self.dance = 0.0; self.beat = 0.0; self.beat_at = 0.0; self.beat_len = 0.5; self.loud = 0.6; self.song = "groove"          # set by Partner.groove while music plays
        self.hot = False; self.look_at = None; self.look_rot = 0.0; self.carry_until = 0; self.carry_name = ""; self.pet_hearts = 0
        self.rigT = 0.0
        self.web_state, self.web_t, self.angry_on_arrive, self.debris = "rebuild", 0, False, []; self.weave = 0.0
        from weblife import Life
        self.life = Life(self); self.rail0 = 0.0; self.x = self.y = 0.0
        self.apply_area()
        # state
        self.x = self.width() - self.margin(); self._placed = True
        self.tx = self.x; self.ty = self.y
        self.wait = 90; self.vel = 0.0; self.t = 0; self.ft = 0.0
        self.mode = "pulse"      # pulse | fight | hex | ret | back | happy
        self.mt = 0              # frames into current mode (12 fps units)
        self.say_text = ""; self.say_hex = False; self.say_until = 0
        self.last_key = ""
        self.demo = 0            # demo-crisis countdown (ticks)
        self.stats = self.read_stats()
        self.timer = QTimer(self, timeout=self.tick); self.timer.start(16)        # ~60 fps (adaptive, see power_check)
        self.power = QTimer(self, timeout=self.power_check); self.power.start(5000)
        self.stat_timer = QTimer(self, timeout=self.update_stats); self.stat_timer.start(5000)
        self.update_stats()

    # ---------- roaming area (like a photo crop) ----------
    def sync_float_bubble(self, cx, cy):
        show = bool(self.say_text) and self.t < self.say_until and self.isVisible() and self.cfg.get("talk", True)     # always a floating bubble: never clipped
        fb = getattr(self, "_fb", None)
        if not show:
            if fb and fb.isVisible(): fb.hide()
            return
        if fb is None:
            from PySide6.QtWidgets import QLabel
            fb = self._fb = QLabel(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool | Qt.WindowTransparentForInput)
            fb.setAttribute(Qt.WA_ShowWithoutActivating); fb.setWordWrap(True); fb.setFixedWidth(280)
        hx = self.say_hex
        fb.setStyleSheet(f"background:{'#160c24' if hx else '#0e1a17'};color:{'#e6d2ff' if hx else '#e1f5ee'};"
                         f"border:1.5px solid {'#7a3fd0' if hx else '#2f5a4b'};border-radius:12px;padding:9px 11px;font:10pt 'Segoe UI'")
        if fb.text() != self.say_text: fb.setText(self.say_text); fb.adjustSize()
        g = self.grect(); scr = QApplication.primaryScreen().availableGeometry(); box = self.BOX * 0.5 * self.size_pct() / 100
        gx, gy = g.left() + cx, g.top() + cy
        x = int(min(max(scr.left() + 4, gx - fb.width() / 2), scr.right() - fb.width() - 4))
        y = gy - box * 0.7 - fb.height() - 6                         # above the creature...
        if y < scr.top() + 4: y = gy + box * 0.6 + 6                  # ...or below it when there's no room
        if self.in_taskbar(): y = g.top() - fb.height() - 6
        fb.move(int(x), int(min(y, scr.bottom() - fb.height() - 4)))
        if not fb.isVisible(): fb.show()

    def in_taskbar(self): return self.cfg.get("area") == "taskbar" and getattr(self, "_tb", None) is not None

    def size_pct(self):
        if self.in_taskbar():                     # spider must fit inside the taskbar height
            return min(self.cfg["size"], self._tb.height() * 0.62 / (self.BOX * 0.5) * 100)
        return self.cfg["size"]

    def taskbar_zone(self):
        """Left empty part of the taskbar (e.g. where the weather widget was), found from the taskbar pixels."""
        from features import ChaseStrip
        cs = getattr(self, "_cs", None) or ChaseStrip.__new__(ChaseStrip)
        tb = ChaseStrip.taskbar(cs)
        if tb is None: return None
        try:
            gap = ChaseStrip.find_gap(cs, tb)
        except Exception: gap = None
        if not gap: gap = (16, int(tb.width() * 0.25))
        a, b_ = gap
        a = max(0, a - 16)
        return (tb.x() + a, tb.y(), max(160, b_ + 16 - a), tb.height())

    def area_rect(self):
        g = QApplication.primaryScreen().availableGeometry(); W, H = g.width(), g.height()
        a = self.cfg.get("area", "top"); band = 240
        if a == "taskbar":
            z = getattr(self, "_tbz", None) or self.taskbar_zone()
            if not z or os.name != "nt":          # no horizontal taskbar here (Mac/Linux, vertical or auto-hide)
                self._tb = None; a = "bottom"
            if z and os.name == "nt":
                from PySide6.QtCore import QRect
                self._tbz = z; self._tb = QRect(*z)
                if self.tb_fallback:            # sit on the taskbar's top edge (always visible), legs over the bar
                    x_, y_, w_, h_ = z; return (x_, y_ - 46, w_, 46)
                return z
            self._tb = None
        if a == "corner": return (g.left() + W - 460, g.top(), 460, band)
        if a == "bottom": return (g.left(), g.top() + H - band, W, band)
        if a == "custom" and self.cfg.get("rect"):
            x, y, w, h = self.cfg["rect"]; return (x, y, max(w, 160), max(h, 160))
        return (g.left(), g.top(), W, band)

    def apply_area(self):
        if self.cfg.get("area") == "taskbar":          # re-detect the empty gap with the buddy out of the picture
            was = self.isVisible(); self._tbz = None
            if was: self.hide(); QApplication.processEvents()
            x, y, w, h = self.area_rect()
            if was: self.show()
        else: self._tb = None
        x, y, w, h = self.area_rect()
        from features import embed_in_taskbar, unembed
        unembed(self); self.setGeometry(x, y, w, h)
        if self.in_taskbar() and not self.tb_fallback:    # live INSIDE the taskbar (topmost can't beat the Win11 bar)
            QTimer.singleShot(150, lambda: self.isVisible() and self._try_embed(x, y))
        self.place_webzone()
        self.y = h * 0.5 if self.in_taskbar() else (h * 0.42 if self.cfg.get("area") != "bottom" else h * 0.55)
        if getattr(self, "_placed", False):
            m = self.margin(); self.x = min(max(self.x, m), w - m); self.tx = self.x; self.wait = 30

    def break_web(self):
        if self.web_state != "ok": return
        self.web_state, self.web_t = "broken", 0
        self.debris = self.life.pieces(); self.life.drop_all(); self.life.brush = None
        if self.mode in ("pulse", "hex"):               # furious first, then it comes and builds a new one
            self.trick = None; self.angry_on_arrive = False; self.prev_mode = self.mode; self.set_mode("angry")
            self.speak("hexweb" if self.prev_mode == "hex" else "web", hexy=self.prev_mode == "hex", force=True)

    def rigkey(self):
        sk = self.cfg.get("skin", "auto")
        if sk == "mech": return "m"
        if sk == "mech2": return "k"
        if sk == "glitch": return "g"
        if sk == "centi": return "c"
        if sk in CREATURE_SKINS: return sk
        if sk == "hex" or (sk == "auto" and self.mode in ("hex",)): return "h"
        if sk == "pulse": return "p"
        return "h" if self.mode == "hex" else "p"

    def play_move(self, name):
        if self.life.active: return                     # busy on the web
        if name in MV.WALKS:
            self.walkstyle = name; self.trick = None
            W = self.width(); m = self.margin(); self.tx = m if self.x > W / 2 else W - m; self.wait = 0; self.vel = 0.3
        elif self.cfg.get("skin") in CREATURE_SKINS and self.mode in ("pulse", "hex", "happy", "angry"):
            cr = self.creature_obj(); T = cr.TRICKS
            if name not in T:
                low = name.lower(); name = next((n for n in T if any(w in n.lower() for w in low.split())), None) or random.choice(list(T))
            self.trick = (name, self.t, T[name][0])
        elif self.cfg.get("skin") == "centi" and self.mode in ("pulse", "hex", "happy", "angry"):
            from centipede import CENTI_TRICKS
            if name not in CENTI_TRICKS:            # a spider trick asked of the centipede: it does its own thing
                name = {"Spin": "Coil", "Circle run": "Chase tail", "Dance": "Figure eight", "Dash": "Strike",
                        "Jump": "Rear up", "Victory": "Rear up", "Shake off": "Tail flick", "Nap": "Burrow",
                        "Curl & roll": "Coil", "Stomp": "Strike", "Bounce": "S-wave"}.get(name) or random.choice(list(CENTI_TRICKS))
            self.trick = (name, self.t, CENTI_TRICKS[name][0])
            self._trick_home = (self.x, self.y)
        elif name in MV.TRICKS and self.mode in ("pulse", "hex"):
            self.trick = (name, self.t, MV.TRICKS[name][0])

    def creature_obj(self):
        sk = self.cfg.get("skin")
        if getattr(self, "_cr", None) is None or self._cr.key != sk:
            from creatures import Creature
            self._cr = Creature(sk)
        return self._cr

    def web_corner(self):
        """Which corner of the roam box holds the web: user choice, or auto = the box corner nearest a screen corner."""
        c = self.cfg.get("web_corner", "auto")
        if c == "auto":
            g = QApplication.primaryScreen().availableGeometry(); x, y, w, h = self.area_rect()
            right = (x + w / 2) >= g.left() + g.width() / 2; bottom = (y + h / 2) > g.top() + g.height() / 2
            c = ("b" if bottom else "t") + ("r" if right else "l")
        return c

    def web_anchor(self):
        c = self.web_corner(); W, H = self.width(), self.height()
        ax = W if c[1] == "r" else 0; ay = H if c[0] == "b" else 0
        base = {"tr": 90, "tl": 0, "bl": 270, "br": 180}[c]
        return ax, ay, [math.radians(base + i * 15) for i in range(7)]

    def span_x(self):
        """Where the creature may hang: beside its web, not in front of it, so the web and the cocoon stay visible."""
        m = self.margin(); lo, hi = m, max(m, self.width() - m)
        if self.life.webbed() and not self.in_taskbar():
            k = self.web_size() * 0.8 + self.BOX * 0.5 * self.size_pct() / 100 * 0.35
            if self.web_corner()[1] == "r": hi = max(lo + 30, min(hi, self.width() - k)) if hi - lo > 60 else hi
            else: lo = min(hi - 30, max(lo, k)) if hi - lo > 60 else lo
        return lo, hi

    def web_side_x(self):
        m = self.margin(); return self.width() - m if self.web_corner()[1] == "r" else m

    def speak_done_web(self):
        sk = self.cfg.get("skin", "auto")
        msg = {"glitch": "ACCESS GRANTED. Web online.", "mech2": "Laser web armed, Sir.", "mech": "Grid restored."}.get(sk, "Web's back up. Don't touch it.")
        self.say_free(msg, sk == "glitch" or self.mode == "hex", 4)

    def web_size(self):
        return (min(self.height(), 46) * 0.95) if self.in_taskbar() else max(84.0, 200 * self.size_pct() / 100)

    def place_webzone(self):
        if hasattr(self, "webzone"):
            g = self.grect(); w = int(self.web_size()); c = self.web_corner()
            x = g.right() - w + 1 if c[1] == "r" else g.left(); y = g.bottom() - w + 1 if c[0] == "b" else g.top()
            self.webzone.setGeometry(x, y, w, w)
            if self.cfg.get("skin") in NO_WEB_SKINS: self.webzone.hide(); return
            self.webzone.show(); self.webzone.raise_()
            from features import embed_in_taskbar, unembed
            if self.in_taskbar(): embed_in_taskbar(self.webzone, x, y)
            else: unembed(self.webzone)

    def margin(self):
        return (self.BOX * 0.5 * self.size_pct() / 100 * 1.05) if self.in_taskbar() else max(40.0, self.BOX * 0.5 * self.size_pct() / 100 * 1.05)

    # ---------- system reading ----------
    def read_stats(self):
        b = psutil.sensors_battery()
        bat = int(b.percent) if b else 100
        plugged = bool(b.power_plugged) if b else True
        ram = int(psutil.virtual_memory().percent)
        from datetime import datetime
        return {"bat": bat, "plug": plugged, "ram": ram, "hr": datetime.now().hour, "has_bat": b is not None}

    def update_stats(self):
        s = self.read_stats()
        if self.demo > 0:
            s["bat"], s["plug"], s["has_bat"] = 7, False, True
        self.stats = s
        serious = (s["has_bat"] and s["bat"] <= 10 and not s["plug"]) or s["ram"] >= 95 or getattr(self, "hot", False)
        if serious and self.mode in ("pulse", "happy", "back"):
            self.set_mode("fight"); self.speak("hex", hexy=True)
        elif not serious and self.mode in ("hex", "fight"):
            self.set_mode("ret")
        elif self.mode == "pulse":
            if s["has_bat"] and s["bat"] <= 15 and not s["plug"]: self.speak("tired")
            elif s["ram"] >= 85: self.speak("ram")
            elif s["has_bat"] and s["bat"] >= 99 and s["plug"]: self.speak("full")
            elif s["hr"] >= 23 or s["hr"] < 5: self.speak("late")
            else: self.speak("ok", quiet=True)

    def speak(self, key, hexy=False, quiet=False, force=False):
        if not force and key == self.last_key and self.t < self.say_until + 60 * 60:  # don't repeat within a minute
            return
        self.last_key = key
        txt = LINES[key][self.cfg["tone"]].format(bat=self.stats["bat"])
        self.say_text, self.say_hex = txt, hexy
        self.say_until = self.t + (150 if quiet else 420)

    tb_fallback = True          # never embed in the Win11 taskbar (it hides children on click): perch on its edge

    def power_check(self):
        """Low-end / laptop friendly: halve the frame rate on battery or when the CPU is busy. Visuals keep the same
        speed because motion steps are doubled at 30 fps."""
        try:
            bat = psutil.sensors_battery(); cpu = psutil.cpu_percent()
            low = self.cfg.get("fps", "auto") == "30" or (self.cfg.get("fps", "auto") == "auto" and
                                                         ((bat is not None and not bat.power_plugged) or cpu > 85))
            want = 33 if low else 16
            if self.timer.interval() != want: self.timer.setInterval(want); self.step_mult = 2 if low else 1
        except Exception: pass

    def grect(self):
        """The buddy's true on-screen rectangle. Once embedded in the taskbar, Qt's geometry() reports
        coordinates relative to the taskbar, so everything that needs screen coordinates uses this."""
        from PySide6.QtCore import QRect
        x, y, w, h = self.area_rect(); return QRect(int(x), int(y), int(w), int(h))

    def _try_embed(self, x, y):
        from features import embed_in_taskbar
        if not embed_in_taskbar(self, x, y) and os.name == "nt":
            self.tb_fallback = True; self._tbz = None; self.apply_area()       # Windows refused: use the edge strip
            self.say_free("Windows won't let me inside the taskbar, Sir, so I'm perching on top of it.", False, 6)

    def showEvent(self, e):
        super().showEvent(e)
        if self.in_taskbar() and not self.tb_fallback:
            g = self.grect(); QTimer.singleShot(150, lambda: self._try_embed(g.x(), g.y()))

    def say_free(self, text, hexy=False, secs=6):
        self.say_text, self.say_hex = text, hexy; self.say_until = self.t + int(secs * 60); self.last_key = ""

    def set_mode(self, m):
        self.mode, self.mt = m, 0
        self.wait = max(self.wait, 10)

    # ---------- animation ----------
    step_mult = 1

    def tick(self):
        try:
            for _ in range(self.step_mult): self._tick()        # at 30 fps run 2 logic steps per frame: same speed
        except Exception:
            self._errs = getattr(self, "_errs", 0) + 1
            if self._errs < 20: _crash_log("tick")

    def _tick(self):
        self.t += 1

        self.ft += 12 / 60
        if self.demo > 0:
            self.demo -= 1
            if self.demo == 0: self.update_stats()
        step12 = int(self.ft) != int(self.ft - 12 / 60)
        if step12:
            self.mt += 1
            if self.mode == "fight" and self.mt >= 20: self.set_mode("hex")
            elif self.mode == "ret" and self.mt >= 22:
                self.set_mode("back"); self.speak("back")
            elif self.mode == "back" and self.mt >= 14: self.set_mode("pulse")
            elif self.mode == "happy" and self.mt >= 13: self.set_mode("pulse")
            elif self.mode == "angry" and self.mt >= 30:
                self.set_mode(getattr(self, "prev_mode", "pulse") if getattr(self, "prev_mode", "pulse") in ("pulse", "hex") else "pulse")
                if self.web_state == "broken": self.web_state, self.web_t, self.weave = "rebuild", 0, 0.0
        self.web_t += 1
        if self.cfg.get("skin") in NO_WEB_SKINS: self.web_state = "ok"
        self.life.step(1 / 60)
        if self.web_state == "broken" and self.web_t > 60 * 20: self.web_state, self.web_t, self.weave = "rebuild", 0, 0.0   # rebuilds anyway
        for d_ in self.debris: d_[0] += d_[2]; d_[3] += 0.18; d_[1] += d_[3]; d_[4] += d_[5]
        self.debris = [d_ for d_ in self.debris if d_[1] < self.height() + 30]
        roaming = self.mode in ("pulse", "hex") and not self.life.active
        if self.cfg.get("skin") in CLIP_SKINS and CLIP_SKINS[self.cfg["skin"]]["kind"] == "still":      # people and scenes sit in one place
            m_ = self.margin(); self.x = self.tx = min(max(self.width() * 0.8, m_), max(m_, self.width() - m_))
        sc = self.size_pct() / 100
        W = self.width()
        if self.trick and self.t - self.trick[1] > self.trick[2] * 60: self.trick = None
        lo, hi = self.span_x(); self.tx = min(max(self.tx, lo), hi)
        if roaming and not self.trick:
            if self.wait > 0:
                self.wait -= 1; self.rail0 = self.x
                if self.wait == 0:
                    ws = [w for w in self.cfg.get("moves", MV.ALL_MOVES) if w in MV.WALKS] or ["Walk"]
                    self.walkstyle = random.choice(ws)
                    m, hi_ = self.span_x(); span = max(1.0, hi_ - m)
                    stops = [m + span * f for f in (1.0, 0.7, 0.4, 0.0)]
                    far = [s for s in stops if abs(s - self.x) > span * 0.2]
                    self.tx = random.choice(far) if far else self.x
                    self.vel = 0
            else:
                d = self.tx - self.x
                if abs(d) < 2.5:
                    self.x = self.tx; self.wait = 180 + random.randint(0, 300)
                    tr = [t for t in self.cfg.get("moves", MV.ALL_MOVES) if t in MV.TRICKS]
                    if self.cfg.get("skin") == "centi":
                        from centipede import CENTI_TRICKS; tr = list(CENTI_TRICKS)
                    elif self.cfg.get("skin") in CREATURE_SKINS: tr = list(self.creature_obj().TRICKS)
                    if tr and not self.angry_on_arrive and random.random() * 100 < self.cfg.get("trick_rate", 50):
                        self.play_move(random.choice(tr))
                    if self.angry_on_arrive:
                        self.angry_on_arrive = False; self.prev_mode = self.mode; self.set_mode("angry")
                        self.speak("hexweb" if self.prev_mode == "hex" else "web", hexy=self.prev_mode == "hex", force=True)
                else:
                    self.vel = min(1.0, self.vel + 0.03) * min(1.0, abs(d) / 60 + 0.3)
                    pace = 0.85
                    wsd = MV.WALKS.get(self.walkstyle, MV.WALKS["Walk"])
                    spd = 2.4 * sc * self.vel * pace * wsd["speed"] * self.cfg.get("speed", 100) / 100 * RIG[self.rigkey()].get("travel", 1.0)
                    self.x += math.copysign(min(abs(d), max(0.6, spd)), d)
        lo, hi = self.span_x(); self.x = min(max(self.x, lo), hi)
        self.update()

    def current_pixmap(self):
        f = int(self.ft)
        s = self.stats
        moving = self.mode in ("pulse", "hex") and self.wait == 0
        if self.mode == "pulse":
            if moving: return self.frames["pulsecrawl"][f % 8], True
            tired = s["has_bat"] and s["bat"] <= 15 and not s["plug"]
            return (self.frames["pulsetired"][f % 12] if tired else self.frames["pulse"][f % 20]), False
        if self.mode == "hex":
            if moving: return self.frames["hexcrawl"][f % 12], True
            return self.frames["hexidle"][f % 20], False
        if self.mode == "fight": return self.frames["fight"][min(self.mt, 19)], False
        if self.mode == "ret": return self.frames["hexreturn"][min(self.mt, 19)], False
        if self.mode == "back": return self.frames["pulseback"][min(self.mt, 11)], False
        if self.mode == "happy": return self.frames["pulsehappy"][min(self.mt, 11)], False
        if self.mode == "angry":
            if getattr(self, "prev_mode", "pulse") == "hex":
                seq = list(range(12)) + [10, 9, 8, 9, 10, 11] * 4
                return self.frames["hexangry"][seq[min(self.mt, len(seq) - 1)]], False
            return self.frames["pulse"][f % 20], False
        return self.frames["pulse"][0], False

    def web_style(self):
        sk = self.cfg.get("skin", "auto")
        if sk == "glitch": return "glitch"
        if sk == "centi": return "volt"
        if sk in ("mech", "mech2"): return "laser"
        if sk == "hex" or (sk == "auto" and self.mode == "hex"): return "void"
        return "silk"

    def silk(self, a):
        """How strong a thread is drawn, by the web brightness in Settings."""
        return max(0, min(255, int(a * self.cfg.get("web_light", 100) / 100)))

    def draw_web(self, p, cx, cy, box):
        """Web brightness: below 100% the web is see-through; above it, the same strands are laid over each other again, so they get brighter but not thicker."""
        k = 1.0 if self.cfg.get("skin") in NO_WEB_SKINS else self.cfg.get("web_light", 100) / 100
        while k > 0.01: p.save(); p.setOpacity(min(1.0, k)); self.draw_web_once(p, cx, cy, box); p.restore(); k -= 1

    def draw_web_once(self, p, cx, cy, box):
        if self.cfg.get("skin") in NO_WEB_SKINS:        # creatures live in their own home, no web
            import time as _tm
            ax, ay, _ = self.web_anchor(); s = self.web_size()
            self.creature_obj().draw_home(p, ax + (0 if ax == 0 else -s * 0.9), ay if ay == 0 else ay - s, s, _tm.time(),
                                          1, 1 if ay == 0 else -1)
            return
        import time as _tm
        st = self.web_style(); wsz = self.web_size(); ax, ay, ang = self.web_anchor(); now = _tm.time()
        col = {"silk": (124, 242, 198), "laser": (255, 73, 62), "void": (155, 92, 255), "glitch": (168, 92, 255), "volt": (255, 210, 31)}[st]
        prog = 1.0 if self.web_state == "ok" else (self.weave if self.web_state == "rebuild" else 0)
        if self.web_state in ("ok", "rebuild"):
            fl = random.Random(int(now * 20)); p.setBrush(Qt.NoBrush)
            burst = st == "glitch" and fl.random() < (0.5 if self.web_state == "rebuild" else 0.06)
            for i, pts in enumerate(self.life.strands(prog)):
                line = QPolygonF([QPointF(x, y) for x, y in pts])
                if st in ("silk", "void"):
                    p.setPen(QPen(QColor(*col, 80 if st == "silk" else 110), 1.2)); p.drawPolyline(line)
                elif st == "volt":                      # electric net: zig-zag strands that crackle
                    fz = random.Random(int(now * 12) + i); z = QPolygonF([q if k in (0, line.size() - 1) else q + QPointF(fz.uniform(-2.5, 2.5), fz.uniform(-2.5, 2.5)) for k, q in enumerate(line)])
                    p.setPen(QPen(QColor(255, 122, 26, 60), 3)); p.drawPolyline(z); p.setPen(QPen(QColor(255, 225, 120, 190), 1)); p.drawPolyline(z)
                elif st == "laser":
                    p.setPen(QPen(QColor(*col, 40), 4)); p.drawPolyline(line); p.setPen(QPen(QColor(255, 200, 180, 170), 1)); p.drawPolyline(line)
                else:                                   # glitch: data strands with RGB split + dropouts
                    if burst and fl.random() < 0.3: continue
                    off = fl.uniform(-3, 3) if burst else 0
                    p.setPen(QPen(QColor(61, 242, 255, 90), 1)); p.drawPolyline(line.translated(-1.5 + off, 0))
                    p.setPen(QPen(QColor(255, 61, 203, 90), 1)); p.drawPolyline(line.translated(1.5, 0))
                    pen = QPen(QColor(*col, 170), 1.2); pen.setDashPattern([4, 2, 1, 2]); p.setPen(pen); p.drawPolyline(line)
            if prog >= 1 and st in ("laser", "glitch"):
                spots = self.life.spots; p.setPen(Qt.NoPen)
                if st == "laser":                       # glowing knots on a finished laser web
                    for k, (x, y) in enumerate(spots[2::3]): p.setBrush(QColor(255, 73, 62, int(120 + 100 * math.sin(now * 3 + k * 1.3)))); p.drawEllipse(QPointF(x, y), 2.2, 2.2)
                elif fl.random() < 0.15:                # stray hex digits flicker on the strands
                    p.setFont(QFont("Consolas", 7)); p.setPen(QColor(61, 242, 255, 180)); x, y = fl.choice(spots); p.drawText(QPointF(x, y), fl.choice(["0x", "1F", "A7", "FF", "01", "C0"]))
            if self.web_state == "rebuild" and self.life.mode == "build":      # fresh silk shines where it is being laid
                p.setPen(Qt.NoPen); p.setBrush(QColor(*col, 200)); p.drawEllipse(QPointF(self.life.x, self.life.y), 2.4, 2.4)
        else:  # broken: torn strands hanging from the corner
            p.setPen(QPen(QColor(*col, 70), 1.1)); dy_ = 1 if ay == 0 else -1
            for i, a in enumerate(ang[::2]):
                L = wsz * (0.35 + 0.15 * i); sway = math.sin(self.t * 0.05 + i) * 4
                p.drawLine(QPointF(ax, ay), QPointF(ax + math.cos(a) * L + sway, ay + math.sin(a) * L + dy_ * L * 0.25))
        p.setPen(QPen(QColor(*col, 120), 1.1))
        for x_, y_, _, _, rot, _, ln in self.debris:
            p.save(); p.translate(x_, y_); p.rotate(rot); p.drawLine(QPointF(-ln / 2, 0), QPointF(ln / 2, 0)); p.restore()

    # what the spiders dance to each kind of song: slow and soft, a normal beat, fast and hard
    DANCES = {"calm": ("drift", "sway", "breathe", "sway"), "groove": ("sway", "step", "nod", "step", "twist"), "hype": ("hop", "stomp", "shimmy", "bang", "hop", "step")}
    SPIDER_CLIPS = ("pulse_spider", "hex_spider", "m_pulse", "m_hex", "mech_spider", "mech_wire", "nox", "spider")

    def is_spider(self):
        sk = self.cfg.get("skin", "auto"); return sk in self.SPIDER_CLIPS or sk in ("auto", "pulse", "hex", "mech", "mech2", "glitch")

    def beat_now(self):
        """The music is read 16 times a second; in between the beat simply runs on, so the dance is smooth."""
        import time as _tm
        return self.beat + min(0.15, max(0.0, _tm.time() - self.beat_at)) / self.beat_len

    def dance_step(self):
        L = self.DANCES[self.song]; return L[int(self.beat_now() // 8) % len(L)]

    def dance_pose(self, box, top):
        """How the body sits on this beat: (dx, dy, degrees, wide, tall). The step changes every 8 beats. Nothing ever flips over."""
        e = self.dance * self.dance * (3 - 2 * self.dance); B = self.beat_now(); k = self.dance_step()
        e *= (0.8 + 0.2 * self.loud) if self.song == "calm" else (0.55 + 0.45 * self.loud) if self.song == "groove" else (0.75 + 0.45 * self.loud)
        u = B % 1; hit = math.exp(-5 * u) + (0.5 * (u - 0.8) / 0.2 if u > 0.8 else 0); arc = math.sin(math.pi * u); side = 1 if int(B) % 2 else -1; S = math.sin
        turn = S(math.pi * B); slow = S(math.pi * B / 2); P = math.pi                               # turn: one way on one beat, back on the next; slow: over four beats
        if top: return 0, 0, 5 * turn * e, 1 + 0.05 * hit * e, 1 + 0.05 * hit * e                # on the move: only a pulse
        v = {"drift": (0.16 * slow, 0.05 * S(P * B), 7 * slow, 0, 0), "breathe": (0.03 * slow, -0.03 * S(P * B / 2), 3 * slow, 0.05 * slow, 0.05 * slow),
             "sway": (0.10 * turn, -0.03 * arc, 11 * turn, 0.04 * hit, -0.07 * hit) if self.song != "calm" else (0.09 * slow, 0.03 * abs(slow), 12 * slow, 0, 0),
             "step": (0.20 * slow, -0.06 * arc, 5 * side * arc, 0.03 * hit, -0.05 * hit), "nod": (0.02 * turn, 0.05 * hit, 9 * hit - 3, 0.05 * hit, -0.09 * hit),
             "twist": (0.05 * turn, 0.04 * hit, 17 * turn, 0.03 * hit, -0.05 * hit), "hop": (0.05 * turn, -0.20 * arc, 7 * turn * arc, 0.10 * hit, -0.13 * hit),
             "stomp": (0.07 * side * hit, 0.07 * hit, 8 * side * hit, 0.10 * hit, -0.12 * hit), "bang": (0, 0.10 * hit - 0.03, 15 * hit * side, 0.04 * hit, -0.10 * hit),
             "shimmy": (0.06 * S(4 * P * B), -0.02 * arc, 7 * S(4 * P * B), 0.04 * hit, -0.05 * hit)}[k]
        return v[0] * box * e, v[1] * box * e * (0.5 if self.in_taskbar() else 1), v[2] * e, 1 + v[3] * e, 1 + v[4] * e

    def dance_legs(self):
        """Every leg has a part, and it depends on the song."""
        B = self.beat_now(); u = B % 1; d = self.dance; up = math.sin(math.pi * u) * d * (0.6 + 0.4 * self.loud); side = -1 if int(B) % 2 else 1; k = self.dance_step(); S = math.sin; P = math.pi; L = {}
        if self.song == "calm":                                        # a slow wave runs through all eight legs, like something under water
            for s_ in (-1, 1):
                for i in range(4): a = S(P * B / 2 - i * 0.8 + (0 if s_ < 0 else 1.2)); L[(s_, i)] = (26 * s_ * a * d, -70 * max(0.0, a) * d)
        elif k in ("hop", "bang"): L = {(-1, 0): (-60 * up, -260 * up), (1, 0): (60 * up, -260 * up), (-1, 1): (-30 * up, -120 * up), (1, 1): (30 * up, -120 * up)}        # arms up
        elif k == "stomp":
            for i in range(4): L[(side if i % 2 == 0 else -side, i)] = (0, -150 * up)                                                                                   # four legs up, and down hard
        elif k == "shimmy":
            for s_ in (-1, 1):
                for i in range(4): L[(s_, i)] = (16 * S(4 * P * B + i) * d, -40 * abs(S(2 * P * B + i * P / 2)) * d)
        elif k == "nod": L = {(-1, 0): (0, -110 * abs(S(2 * P * B)) * d), (1, 0): (0, -110 * abs(S(2 * P * B + P / 2)) * d), (side, 3): (20 * side * up, -40 * up)}           # drumming with the front legs
        else: L = {(side, 0): (60 * side * up, -210 * up), (-side, 1): (0, -80 * up), (side, 2): (0, -60 * up), (-side, 3): (-30 * side * up, -60 * up)}
        return L

    def paintEvent(self, e):
        try: self._paint(e)
        except Exception:
            self._perrs = getattr(self, "_perrs", 0) + 1
            if self._perrs < 20: _crash_log("paint")

    def _paint(self, _):
        p = QPainter(self)
        p.setRenderHint(QPainter.SmoothPixmapTransform)
        p.setRenderHint(QPainter.Antialiasing)
        sc = self.size_pct() / 100
        pm, top = self.current_pixmap(); lf = self.life if self.life.active else None
        if lf: top = True
        box = self.BOX * 0.5 * sc * (1.7 if self.mode == "fight" else 1)
        bob = (0.0 if top else math.sin(self.t * 0.08) * 1.5)   # no screen-bounce while walking
        cx, cy = self.x, self.y + bob
        if lf: cx, cy = lf.x, lf.y; box *= lf.k
        D = None
        if self.dance > 0.01 and not lf and self.is_spider() and self.mode in ("pulse", "hex", "happy"):        # music: everything of the creature moves as one piece, around its feet
            dx_, dy_, ro_, wi_, ta_ = self.dance_pose(box, top); fy_ = cy + (0 if top else box * 0.42)
            D = QTransform(); D.translate(cx + dx_, fy_ + dy_); D.rotate(ro_); D.scale(wi_, ta_); D.translate(-cx, -fy_)
        # spider web in its corner (breakable, self-built, styled per skin)
        p.save(); self.draw_web(p, cx, cy, box); p.restore(); p.save(); self.life.draw_nest(p); self.life.draw_lines(p); self.life.draw_flies(p); p.restore(); p.save()
        if not lf and self.mode in ("pulse", "hex", "happy", "angry") and self.cfg.get("skin") not in NO_WEB_SKINS + ("centi",):
            p.setPen(QPen(QColor(220, 230, 235, self.silk(110)), 1.1)); at = QPointF(cx, cy - box * 0.38)        # its silk always ends on the spider
            if top:                                     # walking: it runs on a line between where it hung and where it will hang
                at = QPointF(cx, cy + (10 * math.sin(self.t * 0.12) if MV.WALKS.get(self.walkstyle, {}).get("zig") else 0)); p.drawLine(QPointF(self.rail0, 0), D.map(at) if D else at)
                if abs(self.tx - self.rail0) > 3: p.drawLine(QPointF(self.tx, 0), D.map(at) if D else at)
            else:
                mv = None; rs_ = box * 1.9 / 1700
                if self.trick and self.trick[0] in MV.TRICKS: mv = MV.TRICKS[self.trick[0]][1]((self.t - self.trick[1]) / (self.trick[2] * 60), (self.t - self.trick[1]) / 60)
                elif self.mode == "happy": mv = MV._jump(min(1, self.mt / 12), self.t / 60)
                if mv: at = QPointF(cx + mv.get("dx", 0) * rs_, cy + mv.get("dy", 0) * rs_)
                p.drawLine(QPointF(cx, 0), D.map(at) if D else at)
        p.restore(); p.save()
        if D: p.setTransform(D, True)
        if self.mode == "angry":   # shake + red rage glow
            cx += math.sin(self.t * 1.7) * 3 * (1 if self.mt < 20 else 0.4)
            pass   # (red glow circle removed)
        flip = False
        if self.mode == "back":
            flip = True
            if self.mt < 3: cx = self.width() - box / 2
        key = self.rigkey(); R = RIG[key]
        want = (self.look_at - 90) if self.look_at is not None else 0.0
        dd = (want - self.look_rot + 180) % 360 - 180; self.look_rot += dd * 0.12
        rig_rest = (self.trick is not None) or (key in ("m", "k", "g", "c") + CREATURE_SKINS and self.mode in ("pulse", "hex", "angry", "happy")) \
            or (self.look_at is not None and not top) or abs(self.look_rot) > 2 or (D is not None and key in ("p", "h"))
        if top or rig_rest:
            glow = MV_GLOW = MECH_COL.get(self.cfg.get("glow", "mint"), (124, 242, 198))
            if self.mode == "hex" and key == "m": glow = MECH_COL["violet"]
            if self.mode == "angry": glow = (255, 60, 80)
            rs = box * 1.9 / 1700           # rig box ~2x idle size (legs spread wide)
            if top:
                wsd = MV.WALKS.get(self.walkstyle, MV.WALKS["Walk"])
                self.rigT += R["speed"] * (lf.gait if lf else wsd["gait"] * self.cfg.get("speed", 100) / 100)
                Mv = dict(stride=wsd["stride"], lift=wsd["lift"])
                if lf: Mv = dict(stride=0.25, lift=1.0, legs={(-1, 0): (40 * math.sin(self.t * 0.9), 150 * abs(math.sin(self.t * 0.45))), (1, 0): (-40 * math.sin(self.t * 0.9), 150 * abs(math.cos(self.t * 0.45)))}) if lf.mode == "wrap" else dict(stride=0.9, lift=1.0)
                elif wsd.get("zig"): Mv["dx"] = 0; Mv["rot"] = 18 * math.sin(self.t * 0.12); cy += 10 * math.sin(self.t * 0.12)
                ang = lf.head if lf else -90 if self.tx > self.x else 90
            else:
                if self.trick and name_in_spider(self.trick[0]):
                    name, t0, dur = self.trick; u = (self.t - t0) / (dur * 60); Mv = MV.TRICKS[name][1](u, (self.t - t0) / 60)
                    self.rigT += R["speed"] * Mv.get("gait", 0.0)
                else:
                    Mv = dict(stride=0.0, lift=0.0, reach=1.0)
                    if R.get("idlewave"): self.rigT += R["speed"] * 0.6; Mv = dict(stride=0.25, lift=0.5, reach=1.0)
                    if D is not None: Mv["legs"] = self.dance_legs()
                    if self.mode == "angry": Mv = dict(stride=0.0, dx=14 * math.sin(self.t * 1.7), rot=4 * math.sin(self.t * 1.3))
                    if self.mode == "happy": Mv = MV._jump(min(1, self.mt / 12), self.t / 60)
                ang = self.look_rot if not self.trick else 0
            if R.get("creature"):
                cr = self.creature_obj(); cfx = {}; hx_, hy_ = cx, cy
                face = 1 if self.tx >= self.x else -1
                if self.trick and self.trick[0] in cr.TRICKS:
                    name, t0, dur = self.trick; u = min(1.0, (self.t - t0) / (dur * 60))
                    dx_, dy_, cfx = cr.TRICKS[name][1](u)
                    Rr = box * 0.9; Ry = min(Rr, self.height() * 0.38)
                    hx_ = min(max(box * 0.4, cx + dx_ * Rr * face), self.width() - box * 0.4)
                    hy_ = min(max(box * 0.45, cy + dy_ * Ry), self.height() - box * 0.2)
                    if dx_ < -0.05 and "flip" not in cfx: pass
                look = (self.look_at is not None and not self.trick)
                if look: face = 1 if math.cos(math.radians(self.look_at)) >= 0 else -1
                sk_ = 0.8 if self.in_taskbar() else 1.0
                cr.draw(p, hx_, hy_ + (box * 0.12 if not top else 0), box * sk_, self.t / 60, top, face, self.mode, cfx)
            elif R.get("centi"):
                cfx = {}; hx_, hy_ = cx, cy
                if self.trick and not name_in_spider(self.trick[0]):
                    from centipede import CENTI_TRICKS
                    name, t0, dur = self.trick; u = min(1.0, (self.t - t0) / (dur * 60))
                    dx_, dy_, cfx = CENTI_TRICKS[name][1](u)
                    Rr = box * 0.9; Ry = min(Rr, self.height() * 0.38)          # flat taskbar: squash loops vertically
                    face = 1 if self.tx >= self.x else -1
                    hx_ = cx + dx_ * Rr * face; hy_ = cy + dy_ * Ry
                    hx_ = min(max(box * 0.3, hx_), self.width() - box * 0.3)
                    Mv = {}
                if getattr(self, "centi", None) is None:
                    from centipede import Centipede
                    self.centi = Centipede(os.path.join(BUNDLE, "assets"))
                    self.centi.reset(cx, cy, 0.0 if self.tx >= self.x else math.pi)
                wig = (math.sin(self.x * 0.028) * box * 0.30) if top and not lf else 0.0     # slither: head weaves while travelling
                trick_on = bool(self.trick and not name_in_spider(self.trick[0]))
                self.centi.draw(p, hx_, hy_ + wig, box, self.t / 60, top or trick_on, self.mode,
                                (Mv.get("dx", 0) * rs, Mv.get("dy", 0) * rs * 0.5, Mv.get("rot", 0) * 0.3), cfx)
            else:
                p.save(); p.translate(cx, cy); p.rotate(ang); p.scale(rs, rs)
                draw_rig(p, R, self.rigimg[key], self.rigT, Mv, glow); p.restore()
            pm = None
        if pm is not None:
            p.save(); p.translate(cx, cy)
            if flip:
                p.scale(-1, 1)
            r = pm.rect(); k = box / max(r.width(), r.height()); w, h = r.width() * k, r.height() * k
            p.drawPixmap(QRectF(-w / 2, -h / 2, w, h), pm, QRectF(r))
            p.restore()
        p.restore()
        import time as _tm
        nowt = _tm.time()
        if nowt < self.carry_until:     # (7) carrying the finished download
            k = min(1.0, (self.carry_until - nowt) / 0.5); fx, fy = cx, cy - box * 0.62 + 3 * math.sin(self.t * 0.2)
            p.save(); p.setOpacity(k); p.translate(fx, fy)
            doc = QPainterPath(); doc.moveTo(-11, -14); doc.lineTo(5, -14); doc.lineTo(11, -8); doc.lineTo(11, 14); doc.lineTo(-11, 14); doc.closeSubpath()
            p.setPen(QPen(QColor(10, 14, 20), 2)); p.setBrush(QColor(235, 245, 240)); p.drawPath(doc)
            p.setBrush(QColor(124, 242, 198)); p.drawRect(QRectF(-7, -2, 14, 3)); p.drawRect(QRectF(-7, 4, 10, 3))
            p.setPen(QColor(124, 242, 198)); p.setFont(QFont("Segoe UI", 8, QFont.Bold)); p.drawText(QRectF(-80, 16, 160, 16), Qt.AlignCenter, "↓ done")
            p.restore()
        if nowt - self.pet_hearts < 2.2:  # (4) happy hearts when petted
            u = (nowt - self.pet_hearts) / 2.2
            p.save(); p.setFont(QFont("Segoe UI Emoji", 11)); p.setOpacity(1 - u)
            for i in range(3):
                p.setPen(QColor(255, 110, 160)); p.drawText(QPointF(cx - 22 + i * 18, cy - box * 0.4 - 50 * u - i * 6), "♥")
            p.restore()
        # speech bubble (in the taskbar there's no room: a floating bubble above the bar shows it instead)
        self.sync_float_bubble(cx, cy)
        if False:   # in-window bubble replaced by the floating one (never cut off in small areas)
            p.setFont(QFont("Segoe UI", 10))
            fm = p.fontMetrics()
            bw = 280
            rect = fm.boundingRect(0, 0, bw - 20, 400, Qt.TextWordWrap, self.say_text)
            bx = min(max(8, cx - bw + 40), self.width() - bw - 8)
            by = cy + box * 0.55 if cy < self.height() * 0.6 else cy - box * 0.55 - rect.height() - 18
            path = QPainterPath(); path.addRoundedRect(QRectF(bx, by, bw, rect.height() + 18), 12, 12)
            p.fillPath(path, QColor(22, 12, 36, 235) if self.say_hex else QColor(14, 26, 23, 235))
            p.setPen(QPen(QColor(122, 63, 208) if self.say_hex else QColor(47, 90, 75), 1.5)); p.drawPath(path)
            p.setPen(QColor(230, 210, 255) if self.say_hex else QColor(225, 245, 238))
            p.drawText(QRectF(bx + 10, by + 9, bw - 20, rect.height() + 4), Qt.TextWordWrap, self.say_text)
        p.end()


class WebZone(QWidget):
    """Tiny clickable patch over the web; everything else stays click-through."""
    def __init__(self, buddy):
        # click-through: windows under the web (Chrome's X, minimise...) stay clickable.
        # The web is broken by scrubbing the cursor across it instead (see Partner.web_scrub).
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool | Qt.WindowTransparentForInput)
        self.b = buddy; self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating)

    def paintEvent(self, _):
        p = QPainter(self); p.fillRect(self.rect(), QColor(0, 0, 0, 1)); p.end()   # alpha 1 = clickable, invisible

    def mousePressEvent(self, e):
        self.b.break_web()


def main():
    # any error in a button or timer gets logged instead of closing the app
    sys.excepthook = lambda *a: (_crash_log("ui"), None)[1]
    from PySide6.QtNetwork import QLocalServer, QLocalSocket
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)
    # single instance: a second launch just opens the window of the running one
    sock = QLocalSocket(); sock.connectToServer("PulseDeckYW")
    if sock.waitForConnected(300):
        sock.write(b"show"); sock.flush(); sock.waitForBytesWritten(300); return
    QLocalServer.removeServer("PulseDeckYW"); server = QLocalServer(); server.listen("PulseDeckYW")
    from dashboard import Dashboard
    b = Buddy(); b.show()
    b.webzone = WebZone(b); b.place_webzone()
    dash = Dashboard(b, save_cfg)
    from features import Partner
    partner = Partner(b, dash); dash.partner = partner; b.partner = partner
    from features import ChaseStrip
    partner.chase = ChaseStrip(b)
    def open_dash():
        dash.show(); dash.raise_(); dash.activateWindow()
    server.newConnection.connect(lambda: (server.nextPendingConnection(), open_dash()))
    ico = os.path.join(BUNDLE, "pulsedeck.ico")
    tray = QSystemTrayIcon(QIcon(ico if os.path.exists(ico) else os.path.join(ASSETS, "pulse_00.png")), app)
    tray.activated.connect(lambda r: open_dash() if r in (QSystemTrayIcon.Trigger, QSystemTrayIcon.DoubleClick) else None)
    menu = QMenu()
    menu.addAction("Open PulseDeck", open_dash)
    menu.addAction("Demo: battery crisis (Hex)", dash.demo)
    menu.addAction("Hide / show buddy", lambda: b.setVisible(not b.isVisible()))
    menu.addSeparator()
    fm = menu.addMenu("Focus timer")
    for mins in (15, 25, 50): fm.addAction(f"Start {mins} min", lambda m=mins: partner.start_focus(m))
    fm.addAction("Stop focus", partner.stop_focus)
    menu.addAction("Taskbar chase now", lambda: partner.chase.start() or tray.showMessage("PulseDeck", "No empty taskbar space found (needs a bottom/top taskbar)."))
    menu.addAction("Quick note…  (Ctrl+Alt+N)", partner.open_note)
    cm = menu.addMenu("Clipboard pocket")
    def fill_clips():
        cm.clear()
        if not partner.clips: cm.addAction("(empty)").setEnabled(False)
        for i, (kind, t) in enumerate(partner.clips):
            one = f"🖼 Image {t.width()}×{t.height()}" if kind == "image" else (" ".join(t.split())[:50] or "(blank)")
            cm.addAction(one, lambda i=i: partner.copy_back(i))
    cm.aboutToShow.connect(fill_clips)
    menu.addSeparator()
    menu.addAction("Quit PulseDeck", app.quit)
    tray.setContextMenu(menu); tray.setToolTip("PulseDeck: Pulse & Hex"); tray.show()
    try:
        from updater import Updater
        dash.updater = Updater(b, dash, tray, VERSION); dash.updater.auto_check()
    except Exception: pass
    if "--background" not in sys.argv: open_dash()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
