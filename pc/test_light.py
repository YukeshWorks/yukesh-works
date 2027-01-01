"""The web gets darker and brighter with the slider; the cocoons and the spider do not change; every web look."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PySide6.QtWidgets import *; from PySide6.QtGui import *; from PySide6.QtCore import *
a = QApplication([]); import pulsedeck_desktop as D, dashboard as H, inspect, time
out = sys.argv[1] if len(sys.argv) > 1 else None; fails = []; D._crash_log = lambda w: fails.append((w, repr(sys.exc_info()[1]))); D.save_cfg = lambda c: None
b = D.Buddy(); b.timer.stop(); b.cfg.update(talk=False, size=55, area="corner", web_corner="tr"); b.show(); b.apply_area(); b.web_state = "ok"
ax, ay, _ = b.web_anchor(); s = int(b.web_size()); t = time.time; time.time = lambda: 1000.0; ims = []
def pic():
    i = QImage(b.size(), QImage.Format_RGB32); i.fill(QColor("#26332b")); b.render(i, QPoint(), QRegion(), QWidget.DrawChildren); return i
def light(i):
    n = 0
    for y in range(4, s - 8, 2):
        for x in range(int(ax) - s + 8, int(ax) - 3, 2): c = QColor(i.pixel(x, y)); n += c.red() + c.green() + c.blue() - 132
    return n
for sk in ("mech2", "pulse", "hex", "glitch", "centi"):
    b.cfg["skin"] = sk; b.centi = None; b.x = b.tx = 60; r = []
    for k in (10, 50, 100, 200, 300): b.cfg["web_light"] = k; i = pic(); r.append(light(i)); ims.append((sk, k, i))
    print(sk, r, "rises", all(x < y for x, y in zip(r, r[1:])))
class S: pass
o = S(); o.b = b; o.save_cfg = lambda c: None; o.autostart_on = lambda: False; o.set_autostart = lambda *x: None; cls = next(c for c in vars(H).values() if isinstance(c, type) and "page_settings" in vars(c))
for n, f in vars(cls).items():
    if callable(f) and not hasattr(o, n) and not n.startswith("__"): setattr(o, n, f.__get__(o))
w = cls.page_settings(o); w.setStyleSheet("QWidget{background:#0e1014;color:#e6e8ec}" + next((v for k, v in vars(H).items() if isinstance(v, str) and "QSlider::handle" in v), "")); w.resize(900, 760); o.web_light.setValue(180); print("slider sets", b.cfg["web_light"])
btn = [q for q in w.findChildren(QPushButton) if q.text() == "Reset"][0]; btn.click(); print("reset", b.cfg["web_light"], "errors", fails)
if out:
    o.web_light.setValue(180); w.grab().copy(0, 0, 900, 260).save(os.path.join(out, "set.png")); S_ = QImage(5 * 250, 2 * 250, QImage.Format_RGB32); S_.fill(0); p = QPainter(S_)
    for n, (sk, k, i) in enumerate(ims[:10]): p.drawImage(QRect(n % 5 * 250, n // 5 * 250, 246, 246), i, QRect(int(ax) - 125, 0, 125, 125)); p.setPen(QColor("white")); p.drawText(n % 5 * 250 + 8, n // 5 * 250 + 236, f"{sk} {k}%")
    p.end(); S_.save(os.path.join(out, "light.png"))
