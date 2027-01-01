"""Every creature dances without an error and comes back to rest; the beat finds the song's speed; the meter follows a growing file. Writes pictures when a folder is given."""
import sys, os, time, types, tempfile, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("PULSEDECK_TEST", "1")
from PySide6.QtWidgets import *; from PySide6.QtGui import *; from PySide6.QtCore import *
a = QApplication([]); import pulsedeck_desktop as D, features as F
out = sys.argv[1] if len(sys.argv) > 1 else None; fails = []
D._crash_log = lambda w: fails.append((w, repr(sys.exc_info()[1])))
b = D.Buddy(); b.timer.stop() if hasattr(b, "timer") else None
b.cfg["talk"] = False
skins = ["pulse", "hex", "mech", "mech2", "glitch", "centi"] + list(D.CREATURE_SKINS); moved = {}; rows = []
def pic(): 
    i = QImage(b.size(), QImage.Format_ARGB32_Premultiplied); i.fill(Qt.transparent); b.render(i, QPoint(), QRegion(), QWidget.DrawChildren); return i
real = time.time
for sk in skins:
    b.cfg["skin"] = sk; b.mode = "pulse"; b.trick = None; b.centi = None; b.x = b.tx = b.width() * 0.5; b.wait = 9999; b.look_at = None; b.look_rot = 0; b.dance = 0
    for _ in range(30): b._tick()
    b.wait = 9999; b.dance = 1.0; b.loud = 0.8; ims = []
    for f in range(8): b.beat = 8 * [0, 0, 1, 1, 2, 3, 4, 4][f] + [0.05, .5, .5, 1.5, .5, .05, .1, .6][f]; b.beat_at = 0; b.beat_len = 1e9; ims.append(pic())
    n = sum(1 for i in range(1, 8) if ims[i] != ims[i - 1]); moved[sk] = n; rows.append((sk, ims, int(b.x)))
print("creatures", len(skins), "moving", sum(v >= 6 for v in moved.values()), "errors", fails[:4])
if out:
    c = int(b.BOX * 0.62 * b.size_pct() / 100 * 1.5); S = QImage(8 * 110, len(rows) * 110, QImage.Format_RGB32); S.fill(QColor("#26332b")); p = QPainter(S); p.setRenderHint(QPainter.SmoothPixmapTransform)
    for y, (sk, ims, cx) in enumerate(rows):
        for x, i in enumerate(ims):
            cy = int(b.y)
            p.drawImage(QRect(x * 110, y * 110, 110, 110), i, QRect(cx - c // 2, cy - c // 2, c, c))
        p.setPen(QColor("white")); p.drawText(4, y * 110 + 12, sk)
    p.end(); S.save(os.path.join(out, "dance.png"))
# the beat: a made-up song at 100 beats a minute
T = [1000.0]; F.time = types.SimpleNamespace(time=lambda: T[0]); sp = 0.6
o = types.SimpleNamespace(b=b, beat_prev=0, dance_t=0); m = types.SimpleNamespace(playing=True, meter=1, peak=lambda: 0.15 + 0.6 * math.exp(-9 * ((T[0] % sp) / sp)))
b.dance = 0; b.beat = 0; b.beat_len = 0.5; off = []
for i in range(1000):
    T[0] += 0.06; F.Partner.groove(o, m, T[0])
    if i > 700: ph = (b.beat - T[0] / sp) % 1; off.append(min(ph, 1 - ph))
print("beat length %.3f (song 0.600), off the beat by %.0f%%" % (b.beat_len, 100 * sum(off) / len(off)), "dance", b.dance)
m.playing = False
for i in range(20): T[0] += 0.06; F.Partner.groove(o, m, T[0])
print("stops", b.dance == 0)
# the meter
F.time = time; d = tempfile.mkdtemp(); f = os.path.join(d, "film.mp4.crdownload"); open(f, "wb").write(b"0" * 1000)
pr = types.SimpleNamespace(b=b, dl_dir=d, dl_known={"film.mp4.crdownload", "old.pdf"}, mbar=types.SimpleNamespace(isVisible=lambda: False, height=lambda: 28), buddy_global=lambda: (600, 600))
M = F.DownloadMeter(pr); M.t.stop(); M.read(); v0 = M.isVisible()
for k in range(6):
    open(f, "ab").write(b"0" * int(900000 * (1 + math.sin(k)))); M.at = time.time() - 1; M.read()
print("meter hidden first", not v0, "shown", M.isVisible(), F.nice(M.speed) + "/s", F.nice(M.got), F.nice(4.24 * 1024 ** 2), F.nice(1.5 * 1024 ** 3), F.nice(0))
if out:
    i = QImage(M.size() * 4, QImage.Format_RGB32); i.setDevicePixelRatio(4); i.fill(QColor("#26332b")); M.render(i); i.save(os.path.join(out, "meter.png"))
M.grew = 0; M.at = time.time() - 1; M.read(); print("paused: hidden", not M.isVisible())
