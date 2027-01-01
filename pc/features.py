"""PulseDeck partner features: mouse awareness, typing reactions, petting, focus guard,
download watcher, clipboard pocket and heat/battery alarms."""
import os, re, sys, time, math, random, ctypes, json, threading, urllib.request, urllib.error
import psutil
from PySide6.QtCore import QObject, QTimer, QFileSystemWatcher, Qt, QMimeData, QUrl, QPoint, QRect, QSize, QPointF, QRectF
from PySide6.QtGui import QCursor, QDrag, QPixmap, QRadialGradient, QImage, QPainter, QColor, QFont, QPen, QPainterPath
from PySide6.QtWidgets import QApplication, QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton, QScrollArea, QFrame


class ClipCard(QFrame):
    """One clipboard item: click = copy back, drag = drop it into any app."""
    def __init__(self, panel, idx, item):
        super().__init__(); self.panel, self.idx, self.item = panel, idx, item; self.press = None
        self.setFixedSize(150, 96); self.setCursor(Qt.OpenHandCursor)
        self.setToolTip("Click to copy  •  Drag to drop anywhere  •  ☆ / right-click = star (kept + sent to Notion)")

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); r = self.rect().adjusted(1, 1, -1, -1)
        path = QPainterPath(); path.addRoundedRect(r, 10, 10)
        hov = self.underMouse()
        p.fillPath(path, QColor(28, 32, 40) if hov else QColor(20, 23, 29))
        p.setPen(QPen(QColor(124, 242, 198) if hov else QColor(50, 56, 66), 1.4)); p.drawPath(path)
        kind, val = self.item
        if kind == "text":
            fav = self.panel.partner.is_fav(self.item); p.setFont(QFont("Segoe UI Symbol", 11))
            p.setPen(QColor(255, 200, 60) if fav else QColor(90, 98, 110)); p.drawText(QRectF(r.right() - 22, r.y() + 2, 20, 20), Qt.AlignCenter, "★" if fav else "☆")
        if kind == "image":
            pm = QPixmap.fromImage(val).scaled(r.width() - 12, r.height() - 12, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            p.drawPixmap(r.x() + (r.width() - pm.width()) // 2, r.y() + (r.height() - pm.height()) // 2, pm)
            p.setPen(QColor(124, 242, 198)); p.setFont(QFont("Segoe UI", 7, QFont.Bold)); p.drawText(r.adjusted(6, 4, 0, 0), "IMG")
        else:
            p.setPen(QColor(226, 236, 232)); p.setFont(QFont("Segoe UI", 8))
            p.drawText(r.adjusted(8, 6, -24, -6), Qt.TextWordWrap, " ".join(val.split())[:140])
        from weblife import cocoon, look
        cocoon(p, r.right() - 12, r.bottom() - 15, 21, look(self.item))          # the same small cocoon that hangs in the web

    def enterEvent(self, e): self.update()
    def leaveEvent(self, e): self.update()

    def mousePressEvent(self, e):
        pos = e.position().toPoint()
        if e.button() == Qt.RightButton or (pos.x() > self.width() - 26 and pos.y() < 24):
            self.panel.partner.toggle_fav(self.idx); self.panel.refresh(); return
        if e.button() == Qt.LeftButton: self.press = pos

    def mouseMoveEvent(self, e):
        if self.press is None or (e.position().toPoint() - self.press).manhattanLength() < 8: return
        self.press = None; kind, val = self.item; md = QMimeData()
        if kind == "image":
            path = os.path.join(os.environ.get("TEMP", "/tmp"), f"pulsedeck_clip_{self.idx}_{int(time.time())}.png"); val.save(path)
            md.setImageData(val); md.setUrls([QUrl.fromLocalFile(path)])
            thumb = QPixmap.fromImage(val).scaled(90, 90, Qt.KeepAspectRatio, Qt.SmoothTransformation)
        else:
            md.setText(val); thumb = self.grab().scaled(110, 70, Qt.KeepAspectRatio, Qt.SmoothTransformation)
        dr = QDrag(self); dr.setMimeData(md); dr.setPixmap(thumb); dr.setHotSpot(QPoint(thumb.width() // 2, thumb.height() // 2))
        self.panel.dragging = True; dr.exec(Qt.CopyAction); self.panel.dragging = False

    def mouseReleaseEvent(self, e):
        if self.press is not None: self.panel.partner.copy_back(self.idx)
        self.press = None


def tray_hwnd():
    try: return ctypes.windll.user32.FindWindowW("Shell_TrayWnd", None) if WIN else 0
    except Exception: return 0


def _log(msg):
    try:
        with open(os.path.join(data_dir(), "taskbar_log.txt"), "a", encoding="utf-8") as fh: fh.write(time.strftime("%H:%M:%S ") + msg + "\n")
    except Exception: pass


def embed_in_taskbar(w, gx, gy):
    """Make w a child of the Windows taskbar at global (gx, gy) (Qt logical px). A topmost window can't stay above
    the Windows 11 taskbar, but a child of it is drawn as part of the bar. Returns True only if it really worked."""
    if not WIN: w.move(int(gx), int(gy)); return False
    try:
        u = ctypes.WinDLL("user32", use_last_error=True)
        u.FindWindowW.restype = ctypes.c_void_p; u.GetParent.restype = ctypes.c_void_p; u.SetParent.restype = ctypes.c_void_p
        u.GetParent.argtypes = [ctypes.c_void_p]; u.SetParent.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
        u.GetWindowLongPtrW.restype = ctypes.c_ssize_t; u.GetWindowLongPtrW.argtypes = [ctypes.c_void_p, ctypes.c_int]
        u.SetWindowLongPtrW.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_ssize_t]
        u.SetWindowPos.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint]
        u.GetWindowRect.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
        tray = u.FindWindowW("Shell_TrayWnd", None); h = int(w.winId())
        if not tray: _log("no Shell_TrayWnd"); return False
        if u.GetParent(h) != tray:
            st = u.GetWindowLongPtrW(h, -16)
            u.SetWindowLongPtrW(h, -16, (st & ~0x80000000) | 0x40000000)          # WS_POPUP -> WS_CHILD
            u.SetParent(h, tray)
            if u.GetParent(h) != tray:
                err = ctypes.get_last_error(); u.SetWindowLongPtrW(h, -16, st)
                _log(f"SetParent failed err={err}"); return False
        class R(ctypes.Structure): _fields_ = [("l", ctypes.c_long), ("t", ctypes.c_long), ("r", ctypes.c_long), ("b", ctypes.c_long)]
        r = R(); u.GetWindowRect(tray, ctypes.byref(r))
        dpr = w.devicePixelRatioF() or 1.0                                         # Qt logical px -> physical px
        x, y = int(gx * dpr) - r.l, int(gy * dpr) - r.t
        key = (x, y, w.width(), w.height())
        if getattr(w, "_emb_key", None) != key:
            u.SetWindowPos(h, 0, x, y, int(w.width() * dpr), int(w.height() * dpr), 0x0010 | 0x0040)
            w._emb_key = key; _log(f"embedded {type(w).__name__} at {x},{y} dpr={dpr} tray={r.l},{r.t},{r.r},{r.b}")
        return True
    except Exception as e:
        _log(f"embed error {e}"); return False


def unembed(w):
    if not WIN: return
    try:
        u = ctypes.windll.user32; u.GetParent.restype = ctypes.c_void_p; u.GetParent.argtypes = [ctypes.c_void_p]
        u.SetParent.argtypes = [ctypes.c_void_p, ctypes.c_void_p]; h = int(w.winId())
        if u.GetParent(h):
            w._emb_key = None; u.SetParent(h, 0); st = u.GetWindowLongW(h, -16); u.SetWindowLongW(h, -16, (st & ~0x40000000) | 0x80000000)
    except Exception: pass


def clear_of_controls(x, y, w, h):
    """Keep our clickable bits off other windows' title-bar buttons (close/maximise/minimise sit in the
    top-right ~150x48 px of the screen when a window is maximised). Returns a safe (x, y)."""
    scr = QApplication.primaryScreen().availableGeometry()
    if x + w > scr.right() - 150 and y < scr.top() + 48: y = scr.top() + 52
    return x, y


def keep_top(w):
    """Re-assert TOPMOST without stealing focus. Needed because clicking the taskbar or opening Start
    puts the shell above every other topmost window."""
    if not w.isVisible(): return
    if WIN:
        try:
            u = ctypes.windll.user32; h = int(w.winId())
            if u.GetParent(h):                       # embedded in the taskbar: stay above the bar's own parts
                # clicking the taskbar re-stacks its XAML content over child windows: push back on top + repaint
                u.SetWindowPos(h, 0, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040)
                u.RedrawWindow(h, None, None, 0x0001 | 0x0100 | 0x0080)       # INVALIDATE | UPDATENOW | ALLCHILDREN
                w.update(); return
            u.SetWindowPos(h, -1, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0200)
            return
        except Exception: pass
    w.raise_()


def shell_in_front():
    """True when the taskbar, Start menu, search or tray flyouts are the foreground window."""
    if not WIN: return False
    try:
        u = ctypes.windll.user32; h = u.GetForegroundWindow(); buf = ctypes.create_unicode_buffer(256)
        u.GetClassNameW(h, buf, 256); c = buf.value
        if c in ("Shell_TrayWnd", "Shell_SecondaryTrayWnd", "NotifyIconOverflowWindow", "TopLevelWindowForOverflowXamlIsland",
                 "Xaml_WindowedPopupClass", "XamlExplorerHostIslandWindow"): return True
        if c == "Windows.UI.Core.CoreWindow":
            t = ctypes.create_unicode_buffer(256); u.GetWindowTextW(h, t, 256)
            return t.value in ("Start", "Search", "Notification Center", "Quick settings", "Action center")
    except Exception: pass
    return False


NOTION_PAGE = "43cb2c8e927681919731cb31063bdc4c"     # "PulseDeck Inbox" in Yukesh's Knowledge Archive


def data_dir():
    d = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "PulseDeck"); os.makedirs(d, exist_ok=True); return d


class NotionSync:
    """Appends lines to the PulseDeck Inbox page via the Notion API. Offline-safe: unsent items wait in a queue file."""
    def __init__(self, buddy):
        self.b = buddy; self.qf = os.path.join(data_dir(), "notion_queue.json"); self.lock = threading.Lock()

    def token(self): return (self.b.cfg.get("notion_token") or "").strip()
    def page(self): return (self.b.cfg.get("notion_page") or NOTION_PAGE).replace("-", "").strip()

    def _load(self):
        try:
            with open(self.qf, encoding="utf-8") as f: return json.load(f)
        except Exception: return []

    def _save(self, q):
        with open(self.qf, "w", encoding="utf-8") as f: json.dump(q, f)

    def push(self, kind, text):
        with self.lock:
            q = self._load(); q.append({"kind": kind, "text": text, "at": time.strftime("%Y-%m-%d %H:%M")}); self._save(q)
        threading.Thread(target=self.flush, daemon=True).start()

    def flush(self):
        if not self.token(): return "no token"
        with self.lock:
            q = self._load()
            if not q: return "ok"
            blocks = []
            for it in q:
                icon = "📝" if it["kind"] == "note" else "⭐"
                blocks.append({"object": "block", "type": "paragraph", "paragraph": {"rich_text": [
                    {"type": "text", "text": {"content": f"{icon} {it['at']}  "}, "annotations": {"color": "gray"}},
                    {"type": "text", "text": {"content": it["text"][:1900]}}]}})
            try:
                req = urllib.request.Request(f"https://api.notion.com/v1/blocks/{self.page()}/children",
                                             json.dumps({"children": blocks[:90]}).encode(), method="PATCH",
                                             headers={"Authorization": f"Bearer {self.token()}", "Notion-Version": "2022-06-28",
                                                      "Content-Type": "application/json"})
                urllib.request.urlopen(req, timeout=15).read()
                self._save(q[90:]); return "ok"
            except urllib.error.HTTPError as e:
                return f"Notion error {e.code}: " + e.read().decode(errors="ignore")[:160]
            except Exception as e:
                return f"offline ({e})"

    def pending(self): return len(self._load())


class QuickNote(QWidget):
    """Ctrl+Alt+N (or tray): a tiny note box near the spider. Enter = save, Esc = cancel."""
    def __init__(self, partner):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        from PySide6.QtWidgets import QLineEdit
        self.partner = partner; self.setAttribute(Qt.WA_TranslucentBackground)
        box = QFrame(self); box.setObjectName("q"); box.setStyleSheet("QFrame#q{background:rgba(12,14,18,245);border:1px solid #7cf2c6;border-radius:12px}"
                                                                      "QLineEdit{background:transparent;border:0;color:#eef;font-size:14px}")
        h = QHBoxLayout(box); h.setContentsMargins(12, 8, 12, 8)
        lab = QLabel("📝"); h.addWidget(lab)
        self.ed = QLineEdit(); self.ed.setPlaceholderText("Quick note… (Enter to save, Esc to cancel)"); h.addWidget(self.ed, 1)
        self.ed.returnPressed.connect(self.save); box.resize(460, 46); self.resize(460, 46)

    def keyPressEvent(self, e):
        if e.key() == Qt.Key_Escape: self.hide()

    def open_near(self, gx, gy):
        scr = QApplication.primaryScreen().availableGeometry()
        x = int(min(max(scr.left() + 8, gx - 230), scr.right() - 470)); y = int(gy + 60 if gy + 120 < scr.bottom() else gy - 110)
        self.move(x, y); self.ed.clear(); self.show(); self.raise_(); self.activateWindow(); self.ed.setFocus()

    def save(self):
        t = self.ed.text().strip(); self.hide()
        if t: self.partner.save_note(t)


class PocketIcon(QWidget):
    """Tiny silk cocoon hanging near the web. Click it, or drag something onto it, to open the pocket."""
    ART = None; NEW = ("ember", "storm", "valka", "ronin")

    def __init__(self, partner):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.partner = partner; self.hot = 0.0; self.pop = 0.0; self.had = 0; self.grab = None; self.moved = False; self.drag_over = False
        self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setAcceptDrops(True); self.setFixedSize(50, 58); self.setCursor(Qt.PointingHandCursor)
        self.setToolTip("Clipboard pocket — click to open, drop something in, or drag it to another place")
        self.anim = QTimer(self, timeout=self.update); self.anim.start(40)

    def paintEvent(self, _):
        if self.partner.b.cfg.get("skin") in self.NEW: return self.paint_home()
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); t = time.time()
        sk = self.partner.b.cfg.get("skin", "auto")
        col = {"glitch": QColor(168, 92, 255), "mech": QColor(255, 73, 62), "mech2": QColor(255, 73, 62)}.get(sk, QColor(124, 242, 198))
        sway = math.sin(t * 1.6) * 2; cx = 13 + sway; big = 1.18 if (self.drag_over or self.underMouse()) else 1.0
        q = max(0.0, 1 - (t - self.pop) / 0.6) if self.pop else 0.0; big *= 1 + 0.2 * math.sin((1 - q) * 9) * q        # a little gulp when something new is put in
        self.minis(p, t); p.translate((self.width() - 26) / 2, 0)
        if sk == "centi": return self.paint_nest(p, t, big)
        if sk in ("firefly", "beetle", "volt"):
            p.fillRect(QRect(0, 0, 26, 38), QColor(0, 0, 0, 1)); self.partner.b.creature_obj().draw_home(p, 0, 2, 26 * big, t, 1, 1)
            n = len(self.partner.inside())
            if n:
                p.setPen(Qt.NoPen); p.setBrush(QColor(255, 210, 31)); p.drawEllipse(QPointF(20, 8), 6, 6); p.setPen(QColor(10, 10, 12))
                p.setFont(QFont("Segoe UI", 6, QFont.Bold)); p.drawText(QRectF(14, 2, 12, 12), Qt.AlignCenter, str(n))
            return
        p.fillRect(QRect(0, 0, 26, 38), QColor(0, 0, 0, 1))                           # alpha 1 = clickable but invisible
        p.setPen(QPen(QColor(220, 235, 235, 130), 1)); p.drawLine(QPointF(13, 0), QPointF(cx, 12))   # silk thread
        p.save(); p.translate(cx, 24); p.scale(0.6 * big, 0.6 * big)
        glow = QColor(col); glow.setAlpha(int(60 + 50 * math.sin(t * 3)) if self.partner.clips else 25)
        p.setPen(Qt.NoPen); p.setBrush(glow); p.drawEllipse(QPointF(0, 0), 19, 22)
        path = QPainterPath(); path.addEllipse(QPointF(0, 0), 12, 17)       # cocoon
        p.setBrush(QColor(28, 32, 40)); p.setPen(QPen(col, 1.6)); p.drawPath(path)
        p.setPen(QPen(QColor(col.red(), col.green(), col.blue(), 150), 1))  # silk wraps
        for k in range(-2, 3): p.drawLine(QPointF(-11, k * 6 - 2), QPointF(11, k * 6 + 3))
        n = len(self.partner.inside())
        if n:
            p.setBrush(col); p.setPen(Qt.NoPen); p.drawEllipse(QPointF(10, -14), 8, 8)
            p.setPen(QColor(10, 12, 16)); p.setFont(QFont("Segoe UI", 7, QFont.Bold)); p.drawText(QRectF(2, -22, 16, 16), Qt.AlignCenter, str(n))
        p.restore()

    def spot(self):
        """Middle of the cocoon on the screen."""
        from PySide6.QtCore import QPoint
        return self.mapToGlobal(QPoint(self.width() // 2, self.height() // 2 if self.width() == self.height() else 24))

    def minis(self, p, t):
        """Every copied thing hangs under the main cocoon as a small cocoon of its own."""
        from weblife import cocoon, look
        if self.height() < 50: return
        own = self.partner.inside()[:6]; x0 = self.width() / 2
        for i, it in enumerate(own):
            a = (i - (len(own) - 1) / 2); x = x0 + a * 8.2 + math.sin(t * 1.6 + i) * 1.2; y = 48 - abs(a) * 3.2 + (i % 2) * 2
            p.setPen(QPen(QColor(220, 235, 235, 130), 0.8)); p.drawLine(QPointF(x0 + a * 2, 30), QPointF(x, y - 5))
            p.setPen(Qt.NoPen); p.setBrush(QColor(0, 0, 0, 1)); p.drawRect(QRectF(x - 5, y - 8, 10, 16)); cocoon(p, x, y, 13, look(it))

    def paint_nest(self, p, t, big):
        """Centipede version of the pocket: a small burrow nest with glowing amber eggs (badge = item count)."""
        p.fillRect(QRect(0, 0, 26, 38), QColor(0, 0, 0, 1)); p.save(); p.translate(13, 26); p.scale(big, big)
        p.setPen(Qt.NoPen); p.setBrush(QColor(255, 140, 30, 50 + int(30 * math.sin(t * 3)))); p.drawEllipse(QPointF(0, 0), 13, 9)
        p.setBrush(QColor(28, 22, 16)); p.setPen(QPen(QColor(255, 122, 26), 1.2)); p.drawEllipse(QPointF(0, 2), 11, 6)   # burrow rim
        for i, (ex, ey) in enumerate(((-4, -1), (3, -2), (0, -5))):                                                       # eggs
            g = 0.6 + 0.4 * math.sin(t * 2.5 + i * 2.1)
            p.setPen(QPen(QColor(10, 10, 12), 1)); p.setBrush(QColor(255, int(180 + 50 * g), 40)); p.drawEllipse(QPointF(ex, ey), 3.6, 4.4)
            p.setPen(Qt.NoPen); p.setBrush(QColor(255, 250, 220, int(200 * g))); p.drawEllipse(QPointF(ex - 1, ey - 1.5), 1.1, 1.3)
        n = len(self.partner.inside())
        if n:
            p.setBrush(QColor(255, 210, 31)); p.drawEllipse(QPointF(9, -9), 6, 6); p.setPen(QColor(10, 10, 12))
            p.setFont(QFont("Segoe UI", 6, QFont.Bold)); p.drawText(QRectF(3, -15, 12, 12), Qt.AlignCenter, str(n))
        p.restore()

    @classmethod
    def home(cls, skin, glow="red"):
        """Picture and colour of this creature's home."""
        if cls.ART is None:
            d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "homes")
            with open(os.path.join(d, "homes.json")) as f: cls.ART = {"dir": d, "pix": {}, **json.load(f)}
        from creatures_art import CLIPS
        A = cls.ART; k = A["of"].get(skin) or A["group"].get(CLIPS.get(skin, {}).get("group"), ["cocoon", "mint"])
        if skin in ("mech", "mech2"): k = ["cocoon", {"red": "rose", "mint": "mint", "cyan": "cyan", "gold": "gold", "violet": "violet"}.get(glow, "rose")]
        name = "_".join(k)
        if name not in A["pix"]: A["pix"][name] = QPixmap(os.path.join(A["dir"], name + ".png"))
        return k[0], A["pix"][name], QColor({"ember": "#ff9a3d", "storm": "#46d9ff", "pink": "#ff5fb4", "mint": "#4be3a8", "violet": "#a56bff",
                                             "gold": "#ffc95e", "cyan": "#4fe6ff", "rose": "#ff6f91"}[k[1]])

    def paint_home(self):
        """Homes of the newer creatures (bats, Valka, Ronin)."""
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setRenderHint(QPainter.SmoothPixmapTransform); t = time.time()
        p.fillRect(self.rect(), QColor(0, 0, 0, 1))                           # alpha 1 = clickable but invisible
        kind, pix, col = self.home(self.partner.b.cfg.get("skin", "auto"), self.partner.b.cfg.get("glow", "red")); S = min(self.width(), self.height()); n = len(self.partner.inside())
        if n > self.had: self.pop = t                                         # something new was copied: a little gulp
        self.had = n; q = max(0.0, 1 - (t - self.pop) / 0.6) if self.pop else 0.0; gulp = math.sin((1 - q) * 14) * q * 0.10
        big = 1.0 if (self.drag_over or self.underMouse()) else 0.93
        p.translate(self.width() / 2, self.height() / 2); u = S / 240 * big
        if kind == "cocoon":                                                  # it hangs, so it swings a little
            p.translate(0, -S * 0.45); p.rotate(math.sin(t * 1.5) * 2.4); p.translate(0, S * 0.45)
        g = QRadialGradient(QPointF(0, 0), S * 0.5); a = 0.10 + (0.12 + 0.08 * math.sin(t * 2.6) if n else 0) + 0.25 * q
        c0 = QColor(col); c0.setAlphaF(min(1, a)); c1 = QColor(col); c1.setAlpha(0); g.setColorAt(0, c0); g.setColorAt(1, c1)
        p.setPen(Qt.NoPen); p.setBrush(g); p.drawEllipse(QPointF(0, 0), S * 0.5, S * 0.5)
        p.save(); p.scale(u * (1 + gulp), u * (1 - gulp))
        for i in range(min(3, n)):                                            # the copied things stick out
            p.save(); p.translate((17, -21, 0)[i], (-60, -58, -66)[i]); p.rotate((16, -17, 1)[i]); p.setPen(QPen(QColor(11, 11, 16), 2)); p.setBrush(QColor(247, 244, 234))
            p.drawRoundedRect(QRectF(-16, -21, 32, 42), 3, 3); p.setPen(QPen(col, 2.6)); [p.drawLine(QPointF(-9, y), QPointF(9, y)) for y in (-12, -4)]; p.restore()
        p.drawPixmap(QRectF(-120, -120, 240, 240), pix, QRectF(pix.rect())); p.restore()
        if n:
            r = max(6.5, S * 0.13); x, y = S * 0.5 - r - 1, -S * 0.5 + r + 1
            p.setPen(QPen(QColor(10, 12, 16), 1.2)); p.setBrush(col); p.drawEllipse(QPointF(x, y), r, r)
            p.setPen(QColor(10, 12, 16)); p.setFont(QFont("Segoe UI", 7 if S > 50 else 6, QFont.Bold)); p.drawText(QRectF(x - r, y - r, 2 * r, 2 * r), Qt.AlignCenter, str(n))

    def mousePressEvent(self, e):
        self.grab = e.globalPosition().toPoint() if e is not None else None; self.moved = False

    def mouseMoveEvent(self, e):                                              # drag it anywhere on the screen
        if self.grab is None: return
        at = e.globalPosition().toPoint()
        if not self.moved and (at - self.grab).manhattanLength() < 7: return
        if not self.moved: self.moved = True; self.partner.panel.hide(); self.partner._icon_at = None; unembed(self)
        self.move(at.x() - self.width() // 2, at.y() - self.height() // 2); keep_top(self)

    def mouseReleaseEvent(self, e):
        grab, self.grab = self.grab, None
        if self.moved:
            self.moved = False; a = QApplication.primaryScreen().availableGeometry(); b = self.partner.b
            b.cfg["home_xy"] = [max(0.0, min(1.0, (self.x() - a.left()) / max(1, a.width() - self.width()))), max(0.0, min(1.0, (self.y() - a.top()) / max(1, a.height() - self.height())))]
            b.cfg["home_at"] = "xy"
            from pulsedeck_desktop import save_cfg
            save_cfg(b.cfg); return
        pan = self.partner.panel
        if pan.isVisible() and not pan.pinned: pan.hide()
        else: self.partner.open_pocket()

    def dragEnterEvent(self, e):          # something is being dragged onto the cocoon -> open the pocket
        self.drag_over = True; e.acceptProposedAction(); self.partner.open_pocket()
    def dragLeaveEvent(self, e): self.drag_over = False
    def dropEvent(self, e):
        self.drag_over = False; self.partner.panel.dropEvent(e)


class ClipPanel(QWidget):
    """Floating clipboard pocket that pops out of the roam box when the cursor comes in."""
    def __init__(self, partner):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.partner = partner; self.pinned = False; self.dragging = False
        self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating); self.setAcceptDrops(True)
        outer = QVBoxLayout(self); outer.setContentsMargins(0, 0, 0, 0)
        self.box = QFrame(); self.box.setStyleSheet("QFrame#bx{background:rgba(12,14,18,238);border:1px solid #2a3a35;border-radius:14px}"
                                                   "QLabel{color:#e6f0ec} QPushButton{background:#15171c;color:#cfe;border:1px solid #2a2e36;"
                                                   "border-radius:8px;padding:3px 8px;font-size:11px} QPushButton:hover{border-color:#7cf2c6}")
        self.box.setObjectName("bx"); outer.addWidget(self.box)
        v = QVBoxLayout(self.box); v.setContentsMargins(10, 8, 10, 10); v.setSpacing(6)
        top = QHBoxLayout(); v.addLayout(top)
        t = QLabel("📋  Clipboard pocket"); t.setStyleSheet("font-weight:700;font-size:12px"); top.addWidget(t); top.addStretch()
        self.pin = QPushButton("📌 Pin"); self.pin.clicked.connect(self.toggle_pin); top.addWidget(self.pin)
        cl = QPushButton("Clear"); cl.clicked.connect(self.clear); top.addWidget(cl)
        x = QPushButton("✕"); x.clicked.connect(lambda: (setattr(self, "pinned", False), self.hide())); top.addWidget(x)
        self.hint = QLabel("Click = copy • Drag = drop anywhere • Drop things here to keep them")
        self.hint.setStyleSheet("color:#8f9aa3;font-size:10px"); v.addWidget(self.hint)
        self.row = QHBoxLayout(); self.row.setSpacing(8)
        holder = QWidget(); holder.setLayout(self.row); holder.setStyleSheet("background:transparent")
        sa = QScrollArea(); sa.setWidget(holder); sa.setWidgetResizable(True); sa.setFixedHeight(118)
        sa.setHorizontalScrollBarPolicy(Qt.ScrollBarAsNeeded); sa.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        sa.setStyleSheet("QScrollArea{background:transparent;border:0}"); v.addWidget(sa)
        self.empty = QLabel("Nothing yet. Copy text or an image (Ctrl+C / screenshot) and it lands here.")
        self.empty.setStyleSheet("color:#8f9aa3;font-size:11px;padding:20px"); self.row.addWidget(self.empty)
        self.resize(520, 178)

    def toggle_pin(self):
        self.pinned = not self.pinned; self.pin.setText("📌 Pinned" if self.pinned else "📌 Pin")

    def clear(self):
        self.partner.clips.clear(); self.refresh()
        if self.partner.dash: self.partner.dash.refresh_clips()

    def refresh(self):
        while self.row.count():
            w = self.row.takeAt(0).widget()
            if w and w is not self.empty: w.deleteLater()
        if not self.partner.clips: self.row.addWidget(self.empty); self.empty.show(); return
        self.empty.hide()
        for i, it in enumerate(self.partner.clips): self.row.addWidget(ClipCard(self, i, it))
        self.row.addStretch()

    def popup_near(self, gx, gy, area):
        self.refresh(); scr = QApplication.primaryScreen().availableGeometry()
        px = int(gx - self.width() + 30) if gx > scr.center().x() else int(gx - 30)
        py = int(gy + 40) if gy + 40 + self.height() < scr.bottom() else int(gy - 40 - self.height())
        px = max(scr.left() + 4, min(px, scr.right() - self.width() - 4)); self.move(px, py); self.show(); self.raise_()

    # drop text / images / files INTO the pocket
    def dragEnterEvent(self, e):
        if e.source() is None or not isinstance(e.source(), ClipCard): e.acceptProposedAction()
    def dropEvent(self, e):
        md = e.mimeData()
        if md.hasImage(): self.partner.add_clip(("image", QImage(md.imageData())))
        elif md.hasUrls():
            for u in md.urls():
                f = u.toLocalFile()
                if f.lower().endswith((".png", ".jpg", ".jpeg", ".bmp", ".gif", ".webp")) and QImage(f).width() > 0:
                    self.partner.add_clip(("image", QImage(f)))
                else: self.partner.add_clip(("text", f or u.toString()))
        elif md.hasText(): self.partner.add_clip(("text", md.text()))
        e.acceptProposedAction()

WIN = os.name == "nt"
DISTRACT = ("youtube", "instagram", "netflix", "facebook", "reddit", "twitter", " / x", "tiktok", "prime video",
            "hotstar", "twitch", "9gag", "snapchat")
PARTIAL = (".crdownload", ".part", ".tmp", ".download", ".partial", ".opdownload")

LINES = {
    "pet": ["Hehe. Okay, that tickles, Sir.", "Pet the spider. Smart move, Sir.", "Careful, I bite… bugs. Only bugs."],
    "flee": ["Whoa, hands off the merchandise!", "Too close, Sir!", "Nope. Nope. Nope."],
    "look": ["I see you, Sir.", "Looking for something?"],
    "typefast": ["Look at those fingers go!", "Typing like a hacker, Sir.", "Keyboard's on fire. I like it."],
    "idle": ["Still there, Sir? *yawn*", "Taking a break? Good call.", "Quiet… too quiet."],
    "focus_on": ["Focus mode: {m} minutes. I'm watching the distractions, Sir.",],
    "focus_bad": ["Sir. {app}? During focus? Close it.", "Nope. {app} can wait {left} more minutes.",
                  "I see {app}. Back to work, Sir!"],
    "focus_done": ["Focus done! {m} minutes of pure work. Respect, Sir.", "Session complete. Take a 5-minute break, Sir."],
    "dl": ["Download done: {name}", "Got it, Sir: {name} is ready.", "Delivery! {name} just landed."],
    "hot": ["CPU has been maxed for a while, Sir. Something's cooking this PC. I'm taking over.",],
    "lowbat": ["Battery {bat}%, Sir. Plug me in before I starve.",],
}


def pick(k, **kw): return random.choice(LINES[k]).format(**kw)


class Partner(QObject):
    def __init__(self, buddy, dash=None):
        super().__init__(); self.b = buddy; self.dash = dash
        self.clips = []                         # clipboard pocket (newest first): ("text", str) | ("image", QImage)
        self.ignore_clip = False; self.enter_t = 0; self.leave_t = 0; self.pocket_cool = 0
        self.notion = NotionSync(buddy); self.qnote = QuickNote(self); self.hk_prev = False
        self.favs = self._load_favs()          # starred text clips: never drop out
        self.panel = ClipPanel(self); self.icon = PocketIcon(self)
        self.b.life.store = self.stored; self.b.life.home = self.icon_spot
        if not self.b.cfg.get("cocoon_in_web"): self.b.cfg["cocoon_in_web"] = True; self.b.cfg["home_at"] = "web"        # the main cocoon lives in the web now (it can still be dragged away)
        self.notify = NotifyWatcher(self); self.media = Media(); self.mbar = MediaBar(self); self.meter = None; self.mbar_t = 0; self.beat_prev = 0; self.dance_t = 0
        self.sync_t = QTimer(self, timeout=lambda: threading.Thread(target=self.notion.flush, daemon=True).start()); self.sync_t.start(5 * 60 * 1000)
        self.chase = None   # created lazily (needs rig images)
        self.focus_end = 0; self.focus_min = 0; self.focus_warn = 0
        self.keys_prev = set(); self.key_times = []; self.last_input = time.time(); self.idle_said = False
        self.last_mouse = QCursor.pos(); self.mouse_t = time.time(); self.hover_t = 0; self.wiggle = []
        self.cpu_hi = 0; self.next_line = 0
        self.timer = QTimer(self, timeout=self.tick); self.timer.start(60)
        self.slow = QTimer(self, timeout=self.slow_tick); self.slow.start(2000)
        cb = QApplication.clipboard(); cb.dataChanged.connect(self.on_clip)
        self.dl_dir = os.path.join(os.path.expanduser("~"), "Downloads"); self.dl_known = self._list_dl()
        self.dl_pending = {}; self.meter = DownloadMeter(self)
        if os.path.isdir(self.dl_dir):
            self.watch = QFileSystemWatcher([self.dl_dir]); self.watch.directoryChanged.connect(self.on_dl_dir)

    # ---------- helpers ----------
    def say(self, text, hexy=False, secs=6):
        if not self.b.cfg.get("partner", True): return
        self.b.say_free(text, hexy, secs)

    def buddy_global(self):
        g = self.b.grect(); return g.left() + self.b.x, g.top() + self.b.y

    def calm(self): return self.b.mode in ("pulse", "happy") and not self.b.trick

    # ---------- fast tick: mouse, petting, typing ----------
    def tick(self):
        now = time.time(); c = QCursor.pos()
        bx, by = self.buddy_global(); sc = self.b.size_pct() / 100
        dx, dy = c.x() - bx, c.y() - by; d = math.hypot(dx, dy)
        moved = math.hypot(c.x() - self.last_mouse.x(), c.y() - self.last_mouse.y())
        speed = moved / max(0.001, now - self.mouse_t)
        if moved > 1: self.last_input = now
        self.last_mouse, self.mouse_t = c, now
        self.check_pocket(c, now)
        fg_shell = shell_in_front()
        period = 0.5 if self.b.in_taskbar() else 1.5            # embedded in the taskbar: re-assert often
        if fg_shell or now - getattr(self, "_raise_t", 0) > period:
            self._raise_t = now
            for w_ in (self.b, self.icon, getattr(self.b, "_fb", None), getattr(self, "chase", None)):
                if w_ is not None: keep_top(w_)
        if WIN:
            try:
                gs = ctypes.windll.user32.GetAsyncKeyState
                hk = bool(gs(0x11) & 0x8000 and gs(0x12) & 0x8000 and gs(0x4E) & 0x8000)   # Ctrl+Alt+N
                if hk and not self.hk_prev: self.open_note()
                self.hk_prev = hk
            except Exception: pass
        near = 170 * max(0.6, sc); touch = 55 * max(0.6, sc)
        self.media_tick(c, now, d, near); self.web_scrub(c, now)
        # (1) look at the cursor when it comes close
        self.b.look_at = math.degrees(math.atan2(dy, dx)) if d < near * 1.6 and self.calm() else None
        # (4) petting = wiggling the cursor back and forth over the spider
        if d < touch:
            self.wiggle.append((now, c.x()))
            self.wiggle = [w for w in self.wiggle if now - w[0] < 1.2]
            turns = sum(1 for i in range(2, len(self.wiggle))
                        if (self.wiggle[i][1] - self.wiggle[i - 1][1]) * (self.wiggle[i - 1][1] - self.wiggle[i - 2][1]) < 0)
            if turns >= 4 and self.calm():
                self.wiggle = []; self.b.play_move(random.choice(["Shake off", "Bounce", "Dance"]))
                self.b.set_mode("happy"); self.say(pick("pet")); self.b.pet_hearts = now
            elif speed > 2200 and len(self.wiggle) <= 1 and self.calm() and self.b.wait > 0:
                # (1) chased fast -> scurry to the far side
                W = self.b.width(); m = self.b.margin()
                self.b.tx = m if self.b.x > W / 2 else W - m; self.b.walkstyle = "Scurry"; self.b.wait = 0; self.b.vel = 0.6
                if now > self.next_line: self.say(pick("flee")); self.next_line = now + 8
        # (3) typing reactions (Windows: poll key state, no hooks, no logging of keys)
        if WIN and self.b.cfg.get("typing", True):
            try:
                gs = ctypes.windll.user32.GetAsyncKeyState
                down = {k for k in list(range(0x41, 0x5B)) + [0x20, 0x08, 0x0D] if gs(k) & 0x8000}
                new = down - self.keys_prev; self.keys_prev = down
                if new: self.last_input = now; self.key_times += [now] * len(new)
                self.key_times = [t for t in self.key_times if now - t < 5]
                kps = len(self.key_times) / 5
                if kps > 5.5 and self.calm() and now > self.next_line:
                    self.b.play_move("Drum roll"); self.say(pick("typefast"), secs=4); self.next_line = now + 90
            except Exception: pass
        if now - self.last_input > 600 and not self.idle_said and self.calm():
            self.idle_said = True; self.b.play_move("Nap"); self.say(pick("idle"))
        if now - self.last_input < 2 and self.idle_said:
            self.idle_said = False; self.b.play_move("Stretch")

    # ---------- slow tick: focus guard, heat, battery ----------
    def slow_tick(self):
        now = time.time()
        if self.focus_end:
            left = int((self.focus_end - now) / 60) + 1
            if now >= self.focus_end:
                self.focus_end = 0; self.b.set_mode("happy"); self.b.play_move("Victory")
                self.say(pick("focus_done", m=self.focus_min), secs=10)
            else:
                title = self.fg_title().lower()
                hit = next((w for w in DISTRACT if w in title), None)
                if hit and now - self.focus_warn > 20:
                    self.focus_warn = now; app = hit.strip(" /").title() or "That"
                    self.b.prev_mode = self.b.mode; self.b.set_mode("angry"); self.b.play_move("Stomp")
                    self.say(pick("focus_bad", app=app, left=left), hexy=True, secs=7)
                    W = self.b.width(); self.b.tx = W - self.b.margin(); self.b.walkstyle = "Strut"; self.b.wait = 0; self.b.vel = 0.5
        # (9) heat proxy: CPU pegged >= 90% for 30 s; Hex takes over and stomps the edge
        cpu = psutil.cpu_percent()
        self.cpu_hi = self.cpu_hi + 2 if cpu >= 90 else 0
        hot = self.cpu_hi >= 30
        if hot and not self.b.hot:
            self.b.hot = True; self.b.update_stats(); self.say(pick("hot"), hexy=True, secs=8)
        elif not hot and self.b.hot and cpu < 60:
            self.b.hot = False; self.b.update_stats()
        # downloads that finished writing
        for path, (size, seen) in list(self.dl_pending.items()):
            try: s = os.path.getsize(path)
            except OSError: self.dl_pending.pop(path, None); continue
            if s == size and now - seen > 3 and s > 0:
                self.dl_pending.pop(path, None); self.deliver(os.path.basename(path))
            elif s != size: self.dl_pending[path] = (s, now)

    def fg_title(self):
        if not WIN: return ""
        try:
            u = ctypes.windll.user32; h = u.GetForegroundWindow(); n = u.GetWindowTextLengthW(h)
            buf = ctypes.create_unicode_buffer(n + 1); u.GetWindowTextW(h, buf, n + 1); return buf.value
        except Exception: return ""

    # ---------- break the web by scrubbing the cursor across it (the web itself is click-through) ----------
    def web_scrub(self, c, now):
        b = self.b
        if not b.life.webbed() or b.web_state != "ok" or not b.isVisible(): self._scrub = []; return
        g = b.grect(); ax, ay, _ = b.web_anchor(); w = b.web_size()
        x0 = g.left() + (ax - w if ax > 0 else ax); y0 = g.top() + (ay - w if ay > 0 else ay)
        inside = x0 <= c.x() <= x0 + w and y0 <= c.y() <= y0 + w
        sc = getattr(self, "_scrub", [])
        if inside:
            px = sc[-1][1:] if sc else (c.x(), c.y()); lim = w * 0.3; pull = lambda v: max(-lim, min(lim, v * 0.8))
            if px != (c.x(), c.y()): b.life.brush = (c.x() - g.left(), c.y() - g.top(), pull(c.x() - px[0]), pull(c.y() - px[1]))      # strands give way under the mouse
            if not sc or px != (c.x(), c.y()): sc.append((now, c.x(), c.y()))
            sc = [s for s in sc if now - s[0] < 1.3]
            turns = sum(1 for i in range(2, len(sc)) if (sc[i][1] - sc[i - 1][1]) * (sc[i - 1][1] - sc[i - 2][1]) < 0
                        or (sc[i][2] - sc[i - 1][2]) * (sc[i - 1][2] - sc[i - 2][2]) < 0)
            if turns >= 3 and max(s[1] for s in sc) - min(s[1] for s in sc) + max(s[2] for s in sc) - min(s[2] for s in sc) > w * 0.35: sc = []; b.break_web()
        else: sc = []
        self._scrub = sc

    # ---------- media: hover controls + dance to the beat ----------
    def media_tick(self, c, now, d, near):
        if not self.b.cfg.get("media", True): self.mbar.hide(); self.b.dance = 0.0; return
        m = self.media; self.mbar.sync(m.playing); over = self.mbar.isVisible() and self.mbar.frameGeometry().contains(c)
        if (m.playing or self.mbar.holding()) and d < near * 0.9 and not over:      # it stays still under the mouse
            gx, gy = self.buddy_global(); self.mbar_t = now
            self.mbar.show_for(gx, gy, (m.title + (" — " + m.artist if m.artist else "")) or "Now playing")
        elif self.mbar.isVisible() and now - self.mbar_t > 1.2 and not self.mbar.frameGeometry().adjusted(-15, -15, 15, 15).contains(c):
            self.mbar.hide()
        self.groove(m, now)

    def groove(self, m, now):
        """Keeps the beat: a steady pulse that is pulled towards the loud hits of the song. The creature dances on it, whichever it is."""
        b = self.b; dt = min(0.2, max(0.0, now - getattr(self, "_gt", now))); self._gt = now; pk = m.peak() if m.playing and m.meter else 0.0
        if pk > 0.015: self._loud = now
        on = m.playing and b.is_spider() and (not m.meter or now - getattr(self, "_loud", 0) < 1.5)                    # a muted or silent player: no dance
        b.dance += (1 if on else -1) * dt * 2.5; b.dance = max(0.0, min(1.0, b.dance))
        if not on: self.beat_prev = 0; return
        b.beat += dt / b.beat_len; b.beat_at = now; b.loud += ((min(1.0, pk * 1.6) if m.meter else 0.7) - b.loud) * min(1.0, dt * 3)
        if m.meter and pk > 0.08 and pk > self.beat_prev * 1.22 and now - self.dance_t > 0.28:
            gap = now - self.dance_t; self.dance_t = now
            while gap > 0.8: gap /= 2
            if 0.33 <= gap <= 0.8: b.beat_len += (gap - b.beat_len) * 0.12
            b.beat -= ((b.beat + 0.5) % 1 - 0.5) * 0.3
        # the mood of the song: how fast it is, how hard the beats hit and how loud it is; words in the title help
        self._hit = getattr(self, "_hit", 0.3) + (min(1.0, max(0.0, pk - self.beat_prev) * 6) - getattr(self, "_hit", 0.3)) * min(1.0, dt * 0.5)
        fast = max(0.0, min(1.0, (60 / b.beat_len - 80) / 65)); e = 0.45 * fast + 0.35 * min(1.0, self._hit * 2.2) + 0.2 * b.loud if m.meter else 0.5
        name = (str(getattr(m, "title", "")) + " " + str(getattr(m, "artist", ""))).lower(); w = lambda ws: any(re.search(r"\b" + x + r"\b", name) for x in ws)
        if w(SOFT): e -= 0.3
        if w(WILD): e += 0.3
        self._mood = getattr(self, "_mood", e) + (e - getattr(self, "_mood", e)) * min(1.0, dt * 0.4); g = 0.05                            # slow to change, so one quiet bar does not stop the party
        now_is = b.song; v = self._mood
        b.song = "calm" if v < 0.27 + (g if now_is == "calm" else -g) else "hype" if v > 0.52 - (g if now_is == "hype" else -g) else "groove"
        self.beat_prev = max(pk, self.beat_prev * max(0.0, 1 - dt * 3.5)) if pk > self.beat_prev else self.beat_prev * max(0.0, 1 - dt * 3.5) + pk * min(1.0, dt * 3.5)

    # ---------- quick notes + favourites (synced to Notion) ----------
    def save_note(self, text):
        with open(os.path.join(data_dir(), "notes.txt"), "a", encoding="utf-8") as f: f.write(time.strftime("%Y-%m-%d %H:%M  ") + text + "\n")
        self.notion.push("note", text); self.b.play_move("Victory")
        self.say("Noted, Sir. " + ("Sent to Notion." if self.notion.token() else "Saved locally (add your Notion key in Settings to sync)."), secs=4)

    def open_note(self):
        gx, gy = self.buddy_global(); self.qnote.open_near(gx, gy)

    def _load_favs(self):
        try:
            with open(os.path.join(data_dir(), "favourites.json"), encoding="utf-8") as f: return json.load(f)
        except Exception: return []

    def _save_favs(self):
        with open(os.path.join(data_dir(), "favourites.json"), "w", encoding="utf-8") as f: json.dump(self.favs, f)

    def is_fav(self, item): return item[0] == "text" and item[1] in self.favs

    def toggle_fav(self, i):
        if not (0 <= i < len(self.clips)): return
        kind, v = self.clips[i]
        if kind != "text": self.say("Only text can be starred for now, Sir.", secs=3); return
        if v in self.favs: self.favs.remove(v)
        else: self.favs.insert(0, v); self.notion.push("fav", v)
        self._save_favs(); self.add_clip(("text", v))

    # ---------- (6) focus ----------
    def start_focus(self, minutes=25):
        self.focus_min = minutes; self.focus_end = time.time() + minutes * 60; self.focus_warn = 0
        self.b.play_move("Flex"); self.say(pick("focus_on", m=minutes), secs=6)

    def stop_focus(self):
        self.focus_end = 0; self.say("Focus stopped, Sir.", secs=3)

    def focus_left(self):
        return max(0, int(self.focus_end - time.time())) if self.focus_end else 0

    # ---------- (7) downloads ----------
    def _list_dl(self):
        try: return set(os.listdir(self.dl_dir))
        except Exception: return set()

    def on_dl_dir(self, _):
        now_set = self._list_dl()
        for n in now_set - self.dl_known:
            if n.lower().endswith(PARTIAL) or n.startswith("~") or n.startswith("."): continue
            p = os.path.join(self.dl_dir, n)
            if os.path.isfile(p): self.dl_pending[p] = (os.path.getsize(p), time.time())
        self.dl_known = now_set

    def deliver(self, name):
        short = name if len(name) <= 34 else name[:31] + "…"
        self.b.carry_until = time.time() + 6; self.b.carry_name = short
        self.b.play_move("Victory"); self.say(pick("dl", name=short), secs=7)
        if self.dash: self.dash.note_download(name)

    # ---------- (8) clipboard ----------
    def on_clip(self):
        if self.ignore_clip: self.ignore_clip = False; return
        try:
            md = QApplication.clipboard().mimeData()
            if md.hasImage():
                img = QImage(md.imageData())
                if img.isNull(): return
                self.add_clip(("image", img)); return
            t = md.text()
        except Exception: return
        if t and t.strip(): self.add_clip(("text", t))

    def _same(self, a, b):
        if a[0] != b[0]: return False
        if a[0] == "text": return a[1] == b[1]
        return a[1].size() == b[1].size() and a[1].pixel(a[1].width() // 2, a[1].height() // 2) == b[1].pixel(b[1].width() // 2, b[1].height() // 2)

    def icon_spot(self):
        """Middle of the main cocoon in the buddy's window, or None when it is somewhere else or switched off."""
        if not self.icon.isVisible() or not self.b.cfg.get("flies", True): return None
        g = self.b.grect(); i = self.icon.spot(); x, y = i.x() - g.left(), i.y() - g.top()
        return (x, y) if -5 <= x <= g.width() + 5 and -5 <= y <= g.height() + 5 else None

    def stored(self, item): self.icon.pop = time.time(); self.icon.update()

    def inside(self):
        """What already hangs in the main cocoon (a fly still on its way is not there yet)."""
        out = self.b.life.pending(); return [c for c in self.clips if not any(c is o for o in out)]

    def add_clip(self, item):
        new = not any(self._same(c, item) for c in self.clips)
        self.clips = [c for c in self.clips if not self._same(c, item)]
        self.clips.insert(0, item)
        favs = [c for c in self.clips if self.is_fav(c)]; rest = [c for c in self.clips if not self.is_fav(c)]
        for f_ in self.favs:
            if not any(c[1] == f_ for c in favs): favs.append(("text", f_))
        self.clips = favs + rest[:10]
        if new and not self.b.life.catch(item): self.stored(item)
        if self.dash: self.dash.refresh_clips()
        if self.panel.isVisible(): self.panel.refresh()

    def copy_back(self, i):
        if 0 <= i < len(self.clips):
            kind, v = self.clips[i]; self.ignore_clip = True
            if kind == "image": QApplication.clipboard().setImage(v)
            else: QApplication.clipboard().setText(v)
            self.say("Back on your clipboard, Sir. Ctrl+V it.", secs=3)

    # ---------- pocket: opens only from the cocoon icon (click or drag-over) ----------
    def place_icon(self):
        b = self.b
        if not (b.isVisible() and b.cfg.get("pocket", True)): self.icon.hide(); return
        g = b.grect(); ax, ay, _ = b.web_anchor(); w = b.web_size()
        own = b.cfg.get("skin") in PocketIcon.NEW                             # these have a bigger home of their own, right in the corner
        size = max(30, min(44, g.height() - 2)) if b.in_taskbar() else int(max(62, min(110, 96 * b.size_pct() / 100)))
        size = (size, size) if own else (26, 38) if b.in_taskbar() else (50, 58)
        if (self.icon.width(), self.icon.height()) != size: self.icon.setFixedSize(*size); self._icon_at = None
        if self.icon.moved: return                                            # he is dragging it right now
        at = b.cfg.get("home_at", "web")
        if at != "web":                                                       # his own place on the screen
            if getattr(self, "_icon_at", None): self._icon_at = None; unembed(self.icon)
            a = QApplication.primaryScreen().availableGeometry(); m = 10; iw, ih = size
            if at == "xy": u, v = (b.cfg.get("home_xy") or [1, 1]); x, y = a.left() + u * (a.width() - iw), a.top() + v * (a.height() - ih)
            else:
                x = a.left() + m if at[1] == "l" else a.right() - iw - m
                y = a.top() + m if at[0] == "t" else a.bottom() - ih - m if at[0] == "b" else a.top() + (a.height() - ih) / 2
                x, y = clear_of_controls(int(x), int(y), iw, ih)
            if (self.icon.x(), self.icon.y()) != (int(x), int(y)): self.icon.move(int(x), int(y))
            if not self.icon.isVisible(): self.icon.show()
            keep_top(self.icon); return
        sx = -1 if ax > 0 else 1; sy = -1 if ay > 0 else 1
        if b.in_taskbar():
            x = g.left() + ax + sx * (2 if own else w * 0.95) - (self.icon.width() if sx < 0 else 0)
            y = g.top() + (g.height() - self.icon.height()) // 2
            if not self.icon.isVisible(): self.icon.show()
            if self.b.tb_fallback: y = g.top() + g.height() - self.icon.height() - 2
            if getattr(self, "_icon_at", None) != (int(x), int(y)):
                self._icon_at = (int(x), int(y))
                if self.b.tb_fallback or not embed_in_taskbar(self.icon, x, y): self.icon.move(int(x), int(y)); keep_top(self.icon)
            return
        if getattr(self, "_icon_at", None): self._icon_at = None; unembed(self.icon)
        if b.life.webbed():                                                   # in the middle of the web
            x = g.left() + ax + sx * w * 0.47 - self.icon.width() / 2; y = g.top() + ay + sy * w * 0.47 - 26
        else:
            x = g.left() + ax + sx * (size[0] * 0.6 if own else w * 0.78) - self.icon.width() / 2
            y = g.top() + ay + (0 if sy > 0 else -self.icon.height()) + sy * 4
        x = int(min(max(g.left(), x), g.right() - self.icon.width()))
        x, y = clear_of_controls(x, int(y), self.icon.width(), self.icon.height())
        if (self.icon.x(), self.icon.y()) != (x, int(y)): self.icon.move(x, int(y))
        if not self.icon.isVisible(): self.icon.show()
        keep_top(self.icon)

    def open_pocket(self):
        ic = self.icon.geometry(); self.panel.popup_near(ic.center().x(), ic.center().y(), self.b.area_rect())

    def check_pocket(self, c, now):
        self.place_icon()
        if not self.panel.isVisible() or self.panel.pinned or self.panel.dragging: self.leave_t = 0; return
        over = self.panel.frameGeometry().adjusted(-20, -20, 20, 20).contains(c) or self.icon.geometry().contains(c)
        if over: self.leave_t = 0; return
        if self.leave_t == 0: self.leave_t = now
        if now - self.leave_t > 1.0: self.panel.hide()


class ChaseStrip(QWidget):
    """Pulse and Hex chase each other across the EMPTY part of the Windows taskbar.
    The empty gap is found by looking at the taskbar pixels, so it never runs over icons."""
    def __init__(self, buddy):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool | Qt.WindowTransparentForInput)
        self.b = buddy; self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.t0 = 0; self.dur = 0; self.T = 0.0
        self.timer = QTimer(self, timeout=self.step); self.next_auto = time.time() + random.uniform(120, 240)
        self.auto = QTimer(self, timeout=self.maybe_auto); self.auto.start(5000)

    def taskbar(self):
        scr = QApplication.primaryScreen(); g, a = scr.geometry(), scr.availableGeometry()
        if a.bottom() < g.bottom(): return QRect(g.left(), a.bottom() + 1, g.width(), g.bottom() - a.bottom())
        if a.top() > g.top(): return QRect(g.left(), g.top(), g.width(), a.top() - g.top())
        return None                                   # auto-hidden or vertical taskbar: skip

    def find_gap(self, tb):
        """Largest run of 'empty' columns (same colour as the bar background, no icons/text)."""
        try:
            img = QApplication.primaryScreen().grabWindow(0, tb.x(), tb.y(), tb.width(), tb.height()).toImage()
        except Exception: return None
        if img.isNull() or img.width() < 50: return None
        W, H = img.width(), img.height(); ys = [int(H * f) for f in (0.2, 0.35, 0.5, 0.65, 0.8)]
        ref = QColor(img.pixel(W // 2 + W // 2 - 4, 2)) if False else None
        # background = most common colour along the middle row
        counts = {}
        for x in range(0, W, 3):
            c = img.pixel(x, H // 2) & 0xF0F0F0; counts[c] = counts.get(c, 0) + 1
        bg = QColor(max(counts, key=counts.get))
        def empty(x):
            for y in ys:
                c = QColor(img.pixel(x, y))
                if abs(c.red() - bg.red()) + abs(c.green() - bg.green()) + abs(c.blue() - bg.blue()) > 36: return False
            return True
        best = (0, 0); start = None
        for x in range(W):
            if empty(x):
                if start is None: start = x
            else:
                if start is not None and x - start > best[1] - best[0]: best = (start, x)
                start = None
        if start is not None and W - start > best[1] - best[0]: best = (start, W)
        scale = tb.width() / W
        a, b_ = int(best[0] * scale) + 16, int(best[1] * scale) - 16
        return (a, b_) if b_ - a >= 220 else None

    def maybe_auto(self):
        if not self.b.cfg.get("chase", True) or self.timer.isActive() or not self.b.isVisible(): return
        if time.time() >= self.next_auto:
            self.next_auto = time.time() + random.uniform(180, 420); self.start()

    def start(self):
        tb = self.taskbar()
        if tb is None: return False
        self.hide(); QApplication.processEvents()
        gap = self.find_gap(tb)
        if not gap: return False
        a, b_ = gap; self.setGeometry(tb.x() + a, tb.y(), b_ - a, tb.height())
        self.dur = 4.0 + (b_ - a) / 260.0; self.t0 = time.time(); self.T = 0.0
        self.script = random.choice(["chase", "chase_back", "ambush"])
        self.show(); self.raise_(); self.timer.start(16); return True

    def step(self):
        u = (time.time() - self.t0) / self.dur
        if u >= 1: self.timer.stop(); self.hide(); return
        self.T += 0.05; keep_top(self); self.update()

    def positions(self, u):
        W = self.width(); s = self.height() * 1.1; ease = lambda v: v * v * (3 - 2 * v)
        span = W + 2 * s
        if self.script == "chase":            # Pulse runs right, Hex hot on his tail
            px = -s + span * ease(u) ; hx = px - s * (1.6 - 0.6 * math.sin(u * 9)); return px, 1, hx, 1
        if self.script == "chase_back":       # out and back: Pulse turns the tables halfway
            if u < 0.5:
                v = ease(u * 2); px = -s + (W * 0.75 + s) * v; hx = px - s * 1.5; return px, 1, hx, 1
            v = ease((u - 0.5) * 2); hx = (W * 0.75 - s * 1.5) - (W * 0.75 + s) * v; px = hx + s * 1.4; return px, -1, hx, -1
        # ambush: Hex drops in from the right, Pulse flees left
        hx = W + s - span * ease(u); px = hx - s * 1.7; return px, -1, hx, -1

    def paintEvent(self, _):
        if not self.timer.isActive(): return
        from pulsedeck_desktop import RIG, draw_rig
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); p.setRenderHint(QPainter.SmoothPixmapTransform)
        u = (time.time() - self.t0) / self.dur; px, pd, hx, hd = self.positions(u)
        H = self.height(); cy = H * 0.5; rs = H * 0.95 * 1.9 / 1700
        for key, x, d, tphase in (("h", hx, hd, 0.37), ("p", px, pd, 0.0)):
            R = RIG[key]; img = self.b.rigimg.get(key)
            if img is None: continue
            p.save(); p.translate(x, cy); p.rotate(-90 if d > 0 else 90); p.scale(rs, rs)
            draw_rig(p, R, img, self.T * 2.6 + tphase, dict(stride=1.25, lift=1.3), (124, 242, 198)); p.restore()
            p.setPen(Qt.NoPen)                     # little dust puffs behind each runner
            for k in range(3):
                a_ = (self.T * 3 + k / 3 + tphase) % 1.0; c = QColor(155, 92, 255) if key == "h" else QColor(124, 242, 198)
                c.setAlpha(int(120 * (1 - a_))); p.setBrush(c)
                p.drawEllipse(QPointF(x - d * (H * 0.55 + a_ * H * 0.5), cy + H * 0.25 - a_ * 4), 2 + a_ * 3, 2 + a_ * 3)
        p.end()


# ======================= (1) notification bugs on the web =======================
APPS = [  # (name, colour, matcher(title) -> unread count or None)
    ("WhatsApp", (37, 211, 102), r"^\((\d+)\)\s*WhatsApp|WhatsApp.*\((\d+)\)"),
    ("Gmail", (234, 67, 53), r"Inbox \((\d+)\).*(Gmail|@)"),
    ("Telegram", (42, 171, 238), r"Telegram.*\((\d+)\)|^\((\d+)\).*Telegram"),
    ("Discord", (88, 101, 242), r"^\((\d+)\).*Discord"),
    ("Instagram", (225, 48, 108), r"^\((\d+)\).*Instagram"),
    ("Outlook", (0, 120, 212), r"Inbox.*\((\d+)\).*Outlook|^\((\d+)\).*Outlook"),
    ("Slack", (224, 30, 90), r"^\*?\s*Slack.*\((\d+)\)|^!\s.*Slack"),
]


def window_titles():
    """[(hwnd, title)] of visible top-level windows (Windows only)."""
    out = []
    if not WIN: return out
    u = ctypes.windll.user32
    CB = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
    def cb(h, _):
        if u.IsWindowVisible(h):
            n = u.GetWindowTextLengthW(h)
            if n:
                b = ctypes.create_unicode_buffer(n + 1); u.GetWindowTextW(h, b, n + 1); out.append((h, b.value))
        return True
    u.EnumWindows(CB(cb), 0); return out


def unread_counts(titles):
    import re
    found = {}
    for h, t in titles:
        for name, col, rx in APPS:
            m = re.search(rx, t)
            if m:
                n = next((int(g) for g in m.groups() if g and g.isdigit()), 1)
                if n > found.get(name, (0, None))[0]: found[name] = (n, h)
    return found


class Bug(QWidget):
    """A tiny glowing bug stuck in the web = unread messages in one app. Hover = preview, click = open app."""
    def __init__(self, watcher, name, col):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.w, self.name, self.col = watcher, name, QColor(*col); self.count = 0; self.hwnd = None; self.born = time.time()
        self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating)
        self.setFixedSize(24, 24); self.setCursor(Qt.PointingHandCursor); self.setMouseTracking(True)
        self.anim = QTimer(self, timeout=self.update); self.anim.start(50)

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); t = time.time()
        p.fillRect(self.rect(), QColor(0, 0, 0, 1))
        wig = math.sin(t * 9 + hash(self.name) % 7) * 1.5; pop = min(1.0, (t - self.born) * 3)
        p.translate(12, 12); p.scale(pop, pop); p.rotate(wig * 6)
        g = QColor(self.col); g.setAlpha(int(70 + 50 * math.sin(t * 4))); p.setPen(Qt.NoPen); p.setBrush(g); p.drawEllipse(QPointF(0, 0), 10, 10)
        p.setPen(QPen(QColor(20, 20, 24), 1.2))
        for s in (-1, 1):                                   # little legs
            for k in (-3, 0, 3): p.drawLine(QPointF(s * 3, k), QPointF(s * (7 + abs(k) * 0.3), k + wig))
        p.setBrush(self.col); p.drawEllipse(QPointF(0, 1), 4, 5.5); p.setBrush(QColor(20, 20, 24)); p.drawEllipse(QPointF(0, -4.5), 2.6, 2.4)
        if self.count > 1:
            p.resetTransform(); p.setBrush(QColor(240, 240, 240)); p.setPen(Qt.NoPen); p.drawEllipse(QPointF(18, 6), 6, 6)
            p.setPen(QColor(10, 10, 12)); p.setFont(QFont("Segoe UI", 6, QFont.Bold))
            p.drawText(QRectF(12, 0, 12, 12), Qt.AlignCenter, str(min(self.count, 99)))

    def enterEvent(self, e):
        self.w.p.say(f"{self.name}: {self.count} unread. Click the bug to open it.", secs=4)

    def mousePressEvent(self, e):
        if WIN and self.hwnd:
            try:
                u = ctypes.windll.user32
                if u.IsIconic(self.hwnd): u.ShowWindow(self.hwnd, 9)
                u.SetForegroundWindow(self.hwnd)
            except Exception: pass
        self.w.eat(self.name)


class NotifyWatcher(QObject):
    """Reads unread counts from window titles (WhatsApp, Gmail tab, Telegram, Discord, Instagram, Outlook, Slack).
    Nothing is read from inside the apps: only the (n) badge Windows already shows in the title."""
    def __init__(self, partner):
        super().__init__(); self.p = partner; self.b = partner.b; self.bugs = {}; self.last = {}
        self.t = QTimer(self, timeout=self.poll); self.t.start(3000)

    def poll(self):
        if not self.b.cfg.get("bugs", True) or not WIN:
            for n in list(self.bugs): self.drop(n)
            return
        found = unread_counts(window_titles()); new = []
        off = set(self.b.cfg.get("notify_off", []))
        for name, col, _ in APPS:
            n, h = found.get(name, (0, None))
            if name in off: n = 0
            if n > 0:
                bug = self.bugs.get(name)
                if bug is None:
                    bug = self.bugs[name] = Bug(self, name, col); self.b.play_move("Twitch"); new.append(f"{name} ({n})")
                elif n > bug.count: self.b.play_move("Twitch")
                bug.count, bug.hwnd = n, h
            elif name in self.bugs: self.eat(name)
        if new and self.b.cfg.get("notify_talk", True): self.p.say("Caught something, Sir: " + ", ".join(new) + ".", secs=5)
        self.place()

    def place(self):
        if not self.bugs: return
        g = self.b.grect(); ax, ay, ang = self.b.web_anchor(); w = self.b.web_size()
        for i, bug in enumerate(self.bugs.values()):
            a = ang[(1 + i * 2) % len(ang)]; r = 0.55 + 0.25 * (i % 2)
            x = g.left() + ax + math.cos(a) * w * r - 12; y = g.top() + ay + math.sin(a) * w * r - 12
            if not bug.isVisible(): bug.show()
            x, y = clear_of_controls(int(x), int(y), 24, 24);
            if self.b.in_taskbar() and not self.b.tb_fallback and embed_in_taskbar(bug, x, y): pass
            else: bug.move(int(x), int(y)); keep_top(bug)

    def eat(self, name):
        bug = self.bugs.pop(name, None)
        if bug:
            self.b.play_move("Jump"); bug.hide(); bug.deleteLater()

    def drop(self, name):
        bug = self.bugs.pop(name, None)
        if bug: bug.hide(); bug.deleteLater()


SOFT = ("sad", "slow", "slowed", "lofi", "lo-fi", "acoustic", "unplugged", "lullaby", "sleep", "calm", "piano", "melody", "soft", "ambient", "relax", "relaxing", "reverb", "flute", "rain")
WILD = ("kuthu", "dance", "party", "remix", "dj", "edm", "phonk", "rock", "metal", "mass", "dubstep", "drill", "trap", "hardstyle", "workout", "bass", "boosted", "techno", "house", "rave")


# ======================= (3) media control + dance to the beat =======================
VK_PREV, VK_PLAY, VK_NEXT = 0xB1, 0xB3, 0xB0


def media_key(vk):
    if WIN:
        u = ctypes.windll.user32; u.keybd_event(vk, 0, 1, 0); u.keybd_event(vk, 0, 3, 0)


class Media(QObject):
    """Now-playing info via Windows media sessions (winsdk), loudness via the audio peak meter (pycaw)."""
    def __init__(self):
        super().__init__(); self.title = ""; self.artist = ""; self.playing = False; self.meter = None; self._last_peak = 0
        try:
            from pycaw.pycaw import AudioUtilities, IAudioMeterInformation
            from comtypes import CLSCTX_ALL
            dev = AudioUtilities.GetSpeakers(); dev = getattr(dev, "_dev", dev); it = dev.Activate(IAudioMeterInformation._iid_, CLSCTX_ALL, None)
            self.meter = it.QueryInterface(IAudioMeterInformation)
        except Exception: self.meter = None
        self.t = QTimer(self, timeout=lambda: threading.Thread(target=self.refresh, daemon=True).start()); self.t.start(2000)

    def peak(self):
        try: return float(self.meter.GetPeakValue()) if self.meter else 0.0
        except Exception: return 0.0

    def refresh(self):
        try:
            import asyncio
            from winsdk.windows.media.control import GlobalSystemMediaTransportControlsSessionManager as M
            async def go():
                mgr = await M.request_async(); s = mgr.get_current_session()
                if not s: return "", "", False
                info = await s.try_get_media_properties_async(); st = s.get_playback_info().playback_status
                return info.title or "", info.artist or "", int(st) == 4          # 4 = Playing
            self.title, self.artist, self.playing = asyncio.run(go())
        except Exception:
            self.playing = self.peak() > 0.02                                     # fallback: something is making sound


def beside(w, gx, gy, sc, skip=0):
    """Puts a small bar above the creature (below it in the upper half of the screen); skip leaves room for another bar."""
    scr = QApplication.primaryScreen().geometry(); gap = 14 + 52 * max(0.5, sc) + skip
    y = gy - gap - w.height() if gy > scr.center().y() else gy + gap
    w.move(int(max(scr.left() + 4, min(gx - w.width() / 2, scr.right() - w.width() - 4))), int(max(scr.top() + 2, min(y, scr.bottom() - w.height() - 2))))


def nice(n, rate=False):
    for u in ("B", "KB", "MB", "GB", "TB"):
        if n < 1000 or u == "TB": break
        n /= 1024
    return f"{n:.1f} {u}" if n < 10 and u not in ("B", "KB") else f"{n:.0f} {u}"


class DownloadMeter(QWidget):
    """A tiny pill by the creature while something downloads: speed now, the last seconds as small bars, and how much has arrived."""
    def __init__(self, partner):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool | Qt.WindowTransparentForInput)
        self.p = partner; self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating); self.setFixedSize(136, 20)
        self.sizes = {}; self.hist = [0.0] * 10; self.speed = 0.0; self.got = 0; self.grew = 0; self.at = time.time()
        self.t = QTimer(self, timeout=self.read); self.t.start(1000); self.f = QTimer(self, timeout=self.frame)

    def read(self):
        """Browsers write to a part file first: how fast those files grow is the download speed."""
        now = time.time(); dt = max(0.2, now - self.at); self.at = now; new = {}; more = 0
        if self.p.b.cfg.get("dlmeter", True):
            for n in self.p.dl_known:
                if not n.lower().endswith(PARTIAL): continue
                try: new[n] = os.stat(os.path.join(self.p.dl_dir, n)).st_size
                except OSError: continue
                if n in self.sizes: more += max(0, new[n] - self.sizes[n])
        self.sizes = new; v = more / dt; self.hist = self.hist[1:] + [v]
        if more > 0: self.grew = now; self.speed = v if self.speed == 0 else self.speed * 0.5 + v * 0.5
        self.got = sum(new.values())
        if new and now - self.grew < 5:
            if not self.isVisible(): self.place(); self.show(); self.f.start(66)
            keep_top(self)
        elif self.isVisible(): self.hide(); self.f.stop(); self.speed = 0.0; self.hist = [0.0] * 10

    def place(self):
        gx, gy = self.p.buddy_global(); bar = self.p.mbar
        beside(self, gx, gy, self.p.b.size_pct() / 100, bar.height() + 4 if bar.isVisible() else 0)

    def frame(self): self.place(); self.update()

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); mint = QColor("#7cf2c6"); w, h = self.width(), self.height()
        p.setPen(QPen(QColor("#2f5a4b"), 1)); p.setBrush(QColor(12, 14, 18, 240)); p.drawRoundedRect(QRectF(0.5, 0.5, w - 1, h - 1), h / 2 - 0.5, h / 2 - 0.5)
        u = (time.time() * 1.3) % 1; p.save(); p.setClipRect(QRectF(5, 3, 10, h - 6)); p.setPen(QPen(mint, 1.6, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin))      # an arrow that keeps falling
        for k in (u - 1, u):
            y = 10 + k * 14; p.drawLine(QPointF(10, y - 4), QPointF(10, y + 3)); p.drawPolyline([QPointF(7.2, y + 0.4), QPointF(10, y + 3.2), QPointF(12.8, y + 0.4)])
        p.restore(); f = QFont("Segoe UI"); f.setPixelSize(10); f.setBold(True); p.setFont(f); p.setPen(QColor("#e1f5ee"))
        p.drawText(QRectF(18, 0, 52, h), Qt.AlignVCenter | Qt.AlignLeft, nice(self.speed) + "/s")
        top = max(max(self.hist), 1.0); p.setPen(Qt.NoPen)
        for i, v in enumerate(self.hist):
            x = 1.5 + 9 * v / top; c = QColor(mint); c.setAlpha(90 + 16 * i); p.setBrush(c); p.drawRoundedRect(QRectF(70 + i * 3, 15 - x, 2, x), 0.8, 0.8)
        f.setBold(False); f.setPixelSize(9); p.setFont(f); p.setPen(QColor("#8fb5a6")); p.drawText(QRectF(100, 0, 31, h), Qt.AlignVCenter | Qt.AlignRight, nice(self.got).replace(" ", "")); p.end()


class PlayKey(QPushButton):
    """A round player button, painted (Windows draws the ⏮ ⏯ ⏭ characters as blue emoji squares)."""
    def __init__(self, kind, tip):
        super().__init__(); self.kind = kind; self.on = True; self.big = kind == "play"; n = 24 if self.big else 20
        self.setFixedSize(n, n); self.setCursor(Qt.PointingHandCursor); self.setFocusPolicy(Qt.NoFocus); self.setToolTip(tip); self.setAccessibleName(tip)

    def set_playing(self, on):
        if on != self.on: self.on = on; t = "Pause" if on else "Play"; self.setToolTip(t); self.setAccessibleName(t); self.update()

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing); n = self.width(); hot = self.underMouse(); k = 0.9 if self.isDown() else 1.0
        p.translate(n / 2, n / 2); p.scale(k * 0.63, k * 0.63); n /= 0.63; p.setPen(Qt.NoPen); R = n / 2 - 3
        if self.big:
            g = QRadialGradient(0, 0, n / 2); g.setColorAt(0.7, QColor(124, 242, 198, 150 if hot else 80)); g.setColorAt(1, QColor(124, 242, 198, 0))
            p.setBrush(g); p.drawEllipse(QPointF(0, 0), n / 2, n / 2)
            p.setBrush(QColor("#a6ffdf" if hot else "#7cf2c6")); p.drawEllipse(QPointF(0, 0), R, R); ink = QColor("#07130f")
        else:
            p.setBrush(QColor(124, 242, 198, 56 if hot else 0)); p.drawEllipse(QPointF(0, 0), R, R); ink = QColor("#ffffff" if hot else "#c9f7e6")
        p.setBrush(ink); p.setPen(QPen(ink, 1.6, Qt.SolidLine, Qt.RoundCap, Qt.RoundJoin))               # the thin pen rounds the corners
        if self.big and self.on:
            for x in (-5.2, 1.8): p.drawRoundedRect(QRectF(x, -6, 3.4, 12), 1, 1)
        elif self.big: self.tri(p, -3.8, 7, 6.6)
        else:
            if self.kind == "prev": p.scale(-1, 1)
            self.tri(p, -5.6, 3.4, 5.2); p.drawRoundedRect(QRectF(5, -5.2, 1.4, 10.4), 0.7, 0.7)
        p.end()

    def tri(self, p, x0, x1, h):
        q = QPainterPath(); q.moveTo(x0, -h); q.lineTo(x1, 0); q.lineTo(x0, h); q.closeSubpath(); p.drawPath(q)


class MediaBar(QWidget):
    """Back, play/pause, next + track title, shown when the cursor hovers the spider while music plays."""
    def __init__(self, partner):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.p = partner; self.setAttribute(Qt.WA_TranslucentBackground); self.setAttribute(Qt.WA_ShowWithoutActivating); self.pressed_at = 0; self.paused_at = 0
        box = QFrame(self); box.setObjectName("m")
        box.setStyleSheet("QFrame#m{background:rgba(12,14,18,240);border:1px solid #2f5a4b;border-radius:14px} QLabel{color:#e1f5ee;font-size:10px}")
        h = QHBoxLayout(box); h.setContentsMargins(5, 2, 10, 2); h.setSpacing(2); self.keys = {}
        for kind, tip, vk in (("prev", "Previous", VK_PREV), ("play", "Pause", VK_PLAY), ("next", "Next", VK_NEXT)):
            b_ = PlayKey(kind, tip); b_.clicked.connect(lambda _=False, k=kind, v=vk: self.press(k, v)); h.addWidget(b_); self.keys[kind] = b_
        h.addSpacing(3); self.lbl = QLabel(""); self.lbl.setMaximumWidth(130); h.addWidget(self.lbl)
        box.adjustSize(); self.box = box

    def press(self, kind, vk):
        if kind == "play":
            on = not self.keys["play"].on; self.keys["play"].set_playing(on); self.pressed_at = time.time(); self.paused_at = 0 if on else time.time()
        media_key(vk); self.p.b.play_move("Drum roll")

    def sync(self, playing):
        """The picture on the button follows the real player, which is read every 2 seconds: right after a press it would still be old."""
        if time.time() - self.pressed_at > 4.5: self.keys["play"].set_playing(playing)
        if playing and time.time() - self.pressed_at > 4.5: self.paused_at = 0

    def holding(self):
        """Paused from here: stay ready for half a minute, so that play can be pressed again."""
        return time.time() - self.paused_at < 30

    def show_for(self, gx, gy, title):
        t = title if len(title) <= 22 else title[:21].rstrip() + "…"
        if self.lbl.text() != t: self.lbl.setText(t); self.box.adjustSize()
        self.resize(self.box.size())
        beside(self, gx, gy, self.p.b.size_pct() / 100)
        if not self.isVisible(): self.show()
        keep_top(self)
