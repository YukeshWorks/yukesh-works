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
skins = ["pulse", "hex", "mech", "mech2", "glitch", "nox", "mech_wire", "m_hex", "spider", "centi", "ember", "yumi", "ronin"]; rows = []; spiders = []
def pic():
    i = QImage(b.size(), QImage.Format_ARGB32_Premultiplied); i.fill(Qt.transparent); b.render(i, QPoint(), QRegion(), QWidget.DrawChildren); return i
b.cfg["size"] = 100
for sk in skins:
    if D.Buddy.is_spider(types.SimpleNamespace(cfg={"skin": sk}, SPIDER_CLIPS=b.SPIDER_CLIPS)): spiders.append(sk)
    for song in ("calm", "groove", "hype"):
        b.cfg["skin"] = sk; b.mode = "pulse"; b.trick = None; b.centi = None; b.web_state = "ok"; b.look_at = None; b.look_rot = 0; b.dance = 0
        for _ in range(3): b.wait = 9999; b._tick()
        b.dance = 1.0; b.loud = 0.8; b.song = song; ims = []
        for f in range(4): b.beat = [0.5, 9.5, 17.05, 25.5][f]; b.beat_at = 0; b.beat_len = 1e9; ims.append(pic())
        rows.append((sk + " " + song, ims, int(b.x)))
print("dancing", [s for s in spiders], "errors", fails[:4])
if out:
    c = 210; S = QImage(12 * 130, len(skins) * 130, QImage.Format_RGB32); S.fill(QColor("#26332b")); p = QPainter(S); p.setRenderHint(QPainter.SmoothPixmapTransform)
    for n, (sk, ims, cx) in enumerate(rows):
        for x, i in enumerate(ims): p.drawImage(QRect((x + 4 * (n % 3)) * 130, n // 3 * 130, 130, 130), i, QRect(cx - c // 2, int(b.y) - c // 2, c, c))
        p.setPen(QColor("white")); p.drawText(4 + 520 * (n % 3), n // 3 * 130 + 12, sk)
    p.end(); S.save(os.path.join(out, "dance.png"))
b.cfg["skin"] = "mech2"
# the beat: a made-up song at 100 beats a minute
T = [1000.0]; F.time = types.SimpleNamespace(time=lambda: T[0]); sp = 0.6
o = types.SimpleNamespace(b=b, beat_prev=0, dance_t=0); m = types.SimpleNamespace(playing=True, meter=1, peak=lambda: 0.15 + 0.6 * math.exp(-9 * ((T[0] % sp) / sp)))
b.dance = 0; b.beat = 0; b.beat_len = 0.5; off = []
for i in range(1000):
    T[0] += 0.06; F.Partner.groove(o, m, T[0])
    if i > 700: ph = (b.beat - T[0] / sp) % 1; off.append(min(ph, 1 - ph))
print("beat length %.3f (song 0.600), off the beat by %.0f%%" % (b.beat_len, 100 * sum(off) / len(off)), "dance", b.dance)
def song(bpm, hit, level, title=""):
    global sp, o
    sp = 60 / bpm; o = types.SimpleNamespace(b=b, beat_prev=0, dance_t=0); mm = types.SimpleNamespace(playing=True, meter=1, title=title, artist="", peak=lambda: level + hit * math.exp(-9 * ((T[0] % sp) / sp))); b.beat_len = 0.5; b.loud = 0.5; b.song = "groove"
    for _ in range(330): T[0] += 0.06; F.Partner.groove(o, mm, T[0])
    return "%s (%.0f bpm, %.2f)" % (b.song, 60 / b.beat_len, o._mood)
print("soft slow song:", song(78, 0.06, 0.10)); print("normal song:", song(104, 0.25, 0.25)); print("loud fast song:", song(138, 0.65, 0.3)); print("same normal song, title says kuthu remix:", song(104, 0.25, 0.25, "Vaathi kuthu remix")); print("title says sad slowed:", song(104, 0.25, 0.25, "Starboy (sad slowed)"))
b.cfg["skin"] = "yumi"; b.dance = 1.0
for _ in range(20): T[0] += 0.06; F.Partner.groove(o, m, T[0])
print("others stay as they are", b.dance == 0); b.cfg["skin"] = "mech2"; b.dance = 1.0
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
