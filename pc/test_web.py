"""Clipboard fly -> caught -> fetched -> stored, web torn by waving the mouse and rebuilt, thread always on the spider. Pictures with a folder."""
import sys, os, math, types, zlib, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PySide6.QtWidgets import *; from PySide6.QtGui import *; from PySide6.QtCore import *
a = QApplication([]); import pulsedeck_desktop as D, features as F, moves as MV
out = sys.argv[1] if len(sys.argv) > 1 else None; fails = []; D._crash_log = lambda w: fails.append((w, repr(sys.exc_info()[1])))
F.data_dir = lambda: __import__("tempfile").mkdtemp(); D.save_cfg = lambda c: None
b = D.Buddy(); b.timer.stop(); b.cfg.update(skin="mech2", talk=False, size=int(os.environ.get("SIZE", 100)), area="corner", web_corner="tr", home_at="bl"); b.cfg.pop("cocoon_in_web", None); b.show(); b.apply_area()
P = F.Partner(b, None); b.partner = P
for t in (P.timer, P.slow, P.media.t, P.meter.t): t.stop()
b.hide = lambda *x: None; shots = []
def pic(n):
    i = QImage(b.size(), QImage.Format_RGB32); i.fill(QColor("#26332b")); p = QPainter(i); b.render(p, QPoint(), QRegion(), QWidget.DrawChildren); ic = P.icon; q = ic.mapToGlobal(QPoint(0, 0)) - b.grect().topLeft()
    if ic.isVisible(): ic.render(p, q, QRegion(), QWidget.DrawChildren)
    p.setPen(QColor("white")); p.drawText(6, i.height() - 8, n); p.end(); shots.append(i)
def run(sec, each=None):
    for k in range(int(sec * 60)):
        b._tick()
        if each and each(): return (k + 1) / 60
    return sec
b.web_state = "rebuild"; b.weave = 0; P.place_icon(); gx = run(0.5)
for s in (1.2, 3, 3, 3): run(s); P.place_icon(); pic("building")
t = run(20, lambda: b.web_state == "ok" and not b.life.active); print("web built", b.web_state == "ok", "home again", not b.life.active, "x kept", round(b.x)); P.place_icon(); pic("done")
w = b.web_size(); ax, ay, _ = b.web_anchor(); m = P.icon_spot(); print("cocoon inside the web", m is not None and math.hypot(m[0] - ax, m[1] - ay) < w, P.b.cfg["home_at"])
texts = ["hello Sir, this is a note", "https://your-profile-showcase.vercel.app/", "mailtoyukesh33@gmail.com", "9080861733", "def f(x): return {x}"]
b.wait = 9999; P.add_clip(("text", texts[0])); print("waits outside", len(P.inside()) == 0 and len(P.clips) == 1)
for s, n in ((0.9, "fly comes"), (0.75, "caught"), (0.5, "spider comes"), (0.7, "wrapping"), (0.6, "wrapping"), (0.55, "carrying")): run(s); pic(n)
T = 4.0 + run(20, lambda: not b.life.active); print("stored", len(P.inside()) == 1, "whole trip %.1f s" % T); pic("stored")
for x in texts[1:]: P.add_clip(("text", x))
run(1.8); pic("four at once"); im = QImage(40, 30, QImage.Format_RGB32); im.fill(7); P.add_clip(("image", im)); run(40, lambda: not b.life.active and not b.life.flies); print("all stored", len(P.inside()), len(P.clips), "left", len(b.life.flies)); pic("all stored")
L = b.life; q = [L.gaps[n["gap"]] for n in L.nest]; mm = P.icon_spot(); near = min(math.hypot(u[0] - v[0], u[1] - v[1]) for i, u in enumerate(q) for v in q[:i]) if len(q) > 1 else 0
print("in gaps", len(L.nest), "different gaps", len(set(q)) == len(q), "nearest two %.0f px, cocoon %.0f px" % (near, L.mini()), "off the main one", all(math.hypot(u[0] - mm[0], u[1] - mm[1]) > L.mini() + 10 for u in q))
for k in range(4): P.clips.append(("text", "more %d" % k))
run(2.5); print("ten things:", len(P.clips), "in gaps", len(L.nest)); pic("ten"); del P.clips[-4:]; run(1); print("deleted ones go", len(L.nest))
P.add_clip(("text", texts[0])); print("old one again: no fly", len(b.life.flies) == 0)
# the mouse
g = b.grect(); now = [100.0]
def wave(nx, step):
    for i in range(nx): now[0] += 0.06; P.web_scrub(QPoint(int(g.left() + ax - w * 0.45 + w * 0.3 * math.sin(i * step)), int(g.top() + w * 0.4)), now[0]); b._tick(); b._tick(); b._tick(); b._tick()
for i in range(20): now[0] += 0.06; P.web_scrub(QPoint(int(g.left() + ax - w + i * w / 20), int(g.top() + w * 0.4)), now[0])
print("one pass leaves it", b.web_state == "ok"); wave(4, 0.8); pic("waving"); wave(16, 0.8); print("waving tears it", b.web_state, "mode", b.mode); pic("torn"); run(0.4); pic("falling")
t = run(40, lambda: b.web_state == "ok" and not b.life.active); print("rebuilt after %.1f s" % t, b.web_state); pic("new web")
P.clips.clear(); P.add_clip(("text", "x1")); run(2.0); b.break_web(); print("torn with a fly in it: kept", len(P.inside()) == 1, len(b.life.flies) == 0); run(40, lambda: b.web_state == "ok" and not b.life.active)
# thread
real = QPainter.drawLine; bad = []
for n in list(MV.TRICKS) + ["walk"]:
    b.wait = 9999; b.trick = None
    if n == "walk": b.rail0 = b.x; b.tx = b.x - 200; b.wait = 0; b.vel = 0.3; run(0.8)
    else: b.play_move(n); run(MV.TRICKS[n][0] * 0.45)
    if n in ("Dash", "Circle run", "Bounce", "Peek", "walk"): pic(n)
b.trick = None; run(15)
# every web look, and the other creatures
for sk in ("pulse", "hex", "mech", "glitch", "centi", "nox", "ember", "yumi", "firefly", "jelly"):
    b.cfg["skin"] = sk; b.trick = None; b.centi = None; b.web_state = "ok"; b.mode = "pulse"; b.wait = 9999; P.clips.clear(); P.place_icon(); run(0.3); P.add_clip(("text", sk)); run(2.3); pic(sk); run(25, lambda: not b.life.active and not b.life.flies); ok = len(P.inside()) == 1 and not b.life.flies
    if not ok: fails.append((sk, "not stored"))
print("errors", fails[:5])
if out:
    c = 5; W, H = 460, 240; S = QImage(c * W, -(-len(shots) // c) * H, QImage.Format_RGB32); S.fill(0); p = QPainter(S)
    for i, s in enumerate(shots): p.drawImage(QPoint(i % c * W, i // c * H), s.copy(s.width() - W, 0, W, H))
    p.end(); S.save(os.path.join(out, "web.png"))
