"""PulseDeck dashboard window: live widgets, app controls, duplicate finder, Ask AI, settings."""
import os, sys, json, time, hashlib, threading, urllib.request, platform
from datetime import timedelta
import psutil
from PySide6.QtCore import Qt, QTimer, Signal, QObject, QRectF
from PySide6.QtGui import QPainter, QColor, QPixmap, QFont, QPen, QPainterPath
from PySide6.QtWidgets import (QWidget, QVBoxLayout, QHBoxLayout, QGridLayout, QLabel, QPushButton, QTabWidget,
                               QTableWidget, QTableWidgetItem, QHeaderView, QLineEdit, QTextEdit, QComboBox,
                               QFileDialog, QMessageBox, QSlider, QCheckBox, QAbstractItemView)

MINT, PURPLE, RED, INK, DIM, CARD, BG = "#7cf2c6", "#9b5cff", "#ff4d6d", "#eef2f0", "#8f9aa3", "#15171c", "#0b0c10"
QSS = f"""
QWidget{{background:{BG};color:{INK};font-family:'Segoe UI';font-size:13px}}
QTabWidget::pane{{border:0}} QTabBar::tab{{background:transparent;color:{DIM};padding:10px 18px;font-size:14px;border:0}}
QTabBar::tab:selected{{color:{MINT};border-bottom:2px solid {MINT}}}
QPushButton{{background:{CARD};border:1px solid #2a2e36;border-radius:10px;padding:9px 16px;font-weight:600}}
QPushButton:hover{{border-color:{MINT};color:{MINT}}} QPushButton#danger:hover{{border-color:{RED};color:{RED}}}
QLineEdit,QTextEdit,QComboBox{{background:{CARD};border:1px solid #2a2e36;border-radius:10px;padding:8px}}
QTableWidget{{background:{CARD};border:1px solid #23262d;border-radius:12px;gridline-color:#23262d}}
QHeaderView::section{{background:{CARD};color:{DIM};border:0;padding:6px}}
QSlider::groove:horizontal{{height:6px;background:#2a2e36;border-radius:3px}}
QSlider::handle:horizontal{{background:{MINT};width:16px;margin:-6px 0;border-radius:8px}}
"""


def human(n):
    for u in ("B", "KB", "MB", "GB", "TB"):
        if n < 1024: return f"{n:.0f} {u}" if u in ("B", "KB") else f"{n:.1f} {u}"
        n /= 1024
    return f"{n:.1f} PB"


class Gauge(QWidget):
    """A widget card: title, big value, sub line and a ring."""
    def __init__(self, title, color=MINT):
        super().__init__(); self.title, self.color = title, color
        self.value, self.big, self.sub = 0, "--", ""
        self.setMinimumSize(200, 130)

    def set(self, value, big, sub="", color=None):
        self.value, self.big, self.sub = value, big, sub
        if color: self.color = color
        self.update()

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing)
        r = QRectF(self.rect()).adjusted(2, 2, -2, -2)
        path = QPainterPath(); path.addRoundedRect(r, 16, 16); p.fillPath(path, QColor(CARD))
        p.setPen(QPen(QColor("#23262d"), 1)); p.drawPath(path)
        p.setPen(QColor(DIM)); p.setFont(QFont("Segoe UI", 9, QFont.DemiBold)); p.drawText(r.adjusted(16, 12, 0, 0), self.title)
        p.setPen(QColor(INK)); p.setFont(QFont("Segoe UI", 22, QFont.Bold)); p.drawText(r.adjusted(16, 34, 0, 0), self.big)
        p.setPen(QColor(DIM)); p.setFont(QFont("Segoe UI", 9)); p.drawText(r.adjusted(16, 78, -80, 0), Qt.TextWordWrap, self.sub)
        d = 62; ring = QRectF(r.right() - d - 16, r.top() + 34, d, d)
        p.setPen(QPen(QColor("#262a31"), 7, Qt.SolidLine, Qt.RoundCap)); p.drawArc(ring, 0, 360 * 16)
        p.setPen(QPen(QColor(self.color), 7, Qt.SolidLine, Qt.RoundCap)); p.drawArc(ring, 90 * 16, -int(3.6 * self.value * 16))


class Avatar(QWidget):
    def __init__(self, buddy):
        super().__init__(); self.b = buddy; self.setFixedSize(170, 170)
        self.t = QTimer(self, timeout=self.update); self.t.start(83)

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.SmoothPixmapTransform); p.setRenderHint(QPainter.Antialiasing)
        hexy = self.b.mode in ("hex", "fight", "ret")
        g = QColor(PURPLE if hexy else MINT); g.setAlpha(40)
        p.setBrush(g); p.setPen(Qt.NoPen); p.drawEllipse(self.rect().adjusted(10, 10, -10, -10))
        f = int(time.time() * 12)
        from pulsedeck_desktop import CREATURE_SKINS
        if self.b.cfg.get("skin") in CREATURE_SKINS:            # show the creature he actually picked
            cr = self.b.creature_obj(); z = getattr(cr.c, "m", {}).get("z", 1.0); cr.draw(p, 100 if cr.key == "volt" else 85, 88, 100 / max(1.0, z * 0.9), time.time() % 100000, False, 1, "pulse", {}); return
        if self.b.cfg.get("skin") in ("mech", "mech2", "glitch"):
            from pulsedeck_desktop import RIG, draw_rig, MECH_COL
            p.save(); p.translate(85, 90); p.scale(0.075, 0.075)
            k_ = {"mech2": "k", "glitch": "g"}.get(self.b.cfg.get("skin"), "m"); draw_rig(p, RIG[k_], self.b.rigimg[k_], time.time() * 0.6, dict(stride=0.0, rot=0), MECH_COL.get(self.b.cfg.get("glow", "red")))
            p.restore(); return
        if hexy: pm = self.b.frames["hexidle"][f % 20]
        elif self.b.stats["has_bat"] and self.b.stats["bat"] <= 15 and not self.b.stats["plug"]: pm = self.b.frames["pulsetired"][f % 12]
        else: pm = self.b.frames["pulse"][f % 20]
        k = 140 / max(pm.width(), pm.height()); w, h = pm.width() * k, pm.height() * k
        p.drawPixmap(QRectF((170 - w) / 2, (170 - h) / 2, w, h), pm, QRectF(pm.rect()))


class AreaPicker(QWidget):
    """Full-screen crop tool: drag a box (or pick a preset); a confirm bar asks Done / Redraw / Cancel."""
    def __init__(self, buddy, save_cfg, done):
        super().__init__(None, Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.b, self.save_cfg, self.done = buddy, save_cfg, done
        self.setAttribute(Qt.WA_TranslucentBackground)
        from PySide6.QtWidgets import QApplication
        self.g = QApplication.primaryScreen().availableGeometry(); self.setGeometry(self.g)
        self.p0 = self.p1 = None; self.dragging = False; self.setCursor(Qt.CrossCursor)
        # top bar: presets
        self.bar = QWidget(self); self.bar.setStyleSheet(QSS + f"QWidget{{background:{CARD};border-radius:12px}}")
        h = QHBoxLayout(self.bar); h.setContentsMargins(14, 10, 14, 10)
        h.addWidget(QLabel("Drag a box where the buddy may roam, or pick:"))
        for name, key in (("Top strip", "top"), ("Top-right corner", "corner"), ("Bottom strip", "bottom"), ("Taskbar (left gap)", "taskbar")):
            bt = QPushButton(name); bt.clicked.connect(lambda _=False, k=key: self.finish(k)); h.addWidget(bt)
        cn = QPushButton("Cancel"); cn.clicked.connect(self.close); h.addWidget(cn)
        self.bar.adjustSize(); self.bar.move((self.g.width() - self.bar.width()) // 2, 24)
        # hint line (replaces the old pop-up that got stuck behind this window)
        self.hint = QLabel("", self); self.hint.setStyleSheet(f"background:{CARD};color:#ffb4b4;padding:8px 14px;border-radius:10px;font-size:14px")
        self.hint.hide()
        # confirm bar: appears after you draw a box
        self.conf = QWidget(self); self.conf.setStyleSheet(QSS + f"QWidget{{background:{CARD};border-radius:12px}}")
        c = QHBoxLayout(self.conf); c.setContentsMargins(12, 8, 12, 8)
        self.conf_lbl = QLabel("Use this area?"); c.addWidget(self.conf_lbl)
        okb = QPushButton("✓ Done"); okb.setStyleSheet(f"background:{MINT};color:#06140f;font-weight:700"); okb.clicked.connect(lambda: self.finish("custom"))
        rd = QPushButton("Redraw"); rd.clicked.connect(self.redraw)
        cc = QPushButton("Cancel"); cc.clicked.connect(self.close)
        for w_ in (okb, rd, cc): c.addWidget(w_)
        self.conf.adjustSize(); self.conf.hide()

    def say(self, text):
        self.hint.setText(text); self.hint.adjustSize()
        self.hint.move((self.g.width() - self.hint.width()) // 2, 24 + self.bar.height() + 10); self.hint.show(); self.hint.raise_()

    def redraw(self):
        self.p0 = self.p1 = None; self.conf.hide(); self.hint.hide(); self.update()

    def rect(self):
        if not (self.p0 and self.p1): return None
        x0, y0 = min(self.p0.x(), self.p1.x()), min(self.p0.y(), self.p1.y())
        return QRectF(x0, y0, abs(self.p1.x() - self.p0.x()), abs(self.p1.y() - self.p0.y()))

    def mousePressEvent(self, e):
        self.conf.hide(); self.hint.hide(); self.dragging = True; self.p0 = self.p1 = e.position(); self.update()
    def mouseMoveEvent(self, e):
        if self.dragging: self.p1 = e.position(); self.update()
    def mouseReleaseEvent(self, e):
        self.dragging = False; self.p1 = e.position(); r = self.rect(); self.update()
        if not r or r.width() < 120 or r.height() < 100:
            self.say("That box is too small. Drag at least 120 x 100, Sir."); return
        self.conf_lbl.setText(f"Use this {int(r.width())} x {int(r.height())} area?"); self.conf.adjustSize()
        x = min(max(8, r.center().x() - self.conf.width() / 2), self.width() - self.conf.width() - 8)
        y = r.bottom() + 12 if r.bottom() + 12 + self.conf.height() < self.height() else r.top() - self.conf.height() - 12
        self.conf.move(int(x), int(max(8, y))); self.conf.show(); self.conf.raise_()
    def keyPressEvent(self, e):
        if e.key() == Qt.Key_Escape: self.close()
        if e.key() in (Qt.Key_Return, Qt.Key_Enter) and self.conf.isVisible(): self.finish("custom")

    def paintEvent(self, _):
        p = QPainter(self); p.setRenderHint(QPainter.Antialiasing)
        dim = QColor(0, 0, 0, 150); r = self.rect()
        full = QPainterPath(); full.addRect(QRectF(self.rect_all()))
        if r and r.width() > 4:
            hole = QPainterPath(); hole.addRect(r); full = full.subtracted(hole)
            p.fillPath(full, dim)
            p.setPen(QPen(QColor(MINT), 2, Qt.DashLine)); p.drawRect(r)
            p.setBrush(QColor(MINT)); p.setPen(Qt.NoPen)
            for pt in (r.topLeft(), r.topRight(), r.bottomLeft(), r.bottomRight()): p.drawEllipse(pt, 6, 6)
            p.setPen(QColor(INK)); p.drawText(r.adjusted(8, 6, 0, 0), f"{int(r.width())} x {int(r.height())}")
        else:
            p.fillPath(full, dim)

    def rect_all(self): return QRectF(0, 0, self.width(), self.height())

    def finish(self, key):
        if key == "custom":
            r = self.rect()
            if not r or r.width() < 120 or r.height() < 100:
                self.say("Drag a box first (at least 120 x 100), Sir."); return
            self.b.cfg["rect"] = [int(self.g.left() + r.x()), int(self.g.top() + r.y()), int(r.width()), int(r.height())]
        self.b.cfg["area"] = key
        self.save_cfg(self.b.cfg); self.b.apply_area(); self.close(); self.done()


class Sig(QObject):
    ai = Signal(str)
    dup = Signal(object)
    dup_status = Signal(str)


class Dashboard(QWidget):
    def __init__(self, buddy, save_cfg):
        super().__init__(); self.b, self.save_cfg = buddy, save_cfg
        self.setWindowTitle("PulseDeck"); self.resize(1040, 720); self.setStyleSheet(QSS)
        ico = os.path.join(getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__))), "pulsedeck.ico")
        if os.path.exists(ico):
            from PySide6.QtGui import QIcon; self.setWindowIcon(QIcon(ico))
        self.sig = Sig(); self.sig.ai.connect(self.ai_reply); self.sig.dup.connect(self.dup_done); self.sig.dup_status.connect(lambda s: self.dup_lbl.setText(s))
        self.net0 = psutil.net_io_counters(); self.net_t = time.time()
        root = QVBoxLayout(self); root.setContentsMargins(24, 20, 24, 20); root.setSpacing(14)
        # header
        head = QHBoxLayout(); root.addLayout(head)
        head.addWidget(Avatar(buddy))
        col = QVBoxLayout(); head.addLayout(col, 1)
        t = QLabel("PulseDeck"); t.setStyleSheet("font-size:34px;font-weight:800"); col.addWidget(t)
        self.mood = QLabel(); self.mood.setWordWrap(True); self.mood.setStyleSheet(f"font-size:15px;color:{DIM}"); col.addWidget(self.mood)
        btns = QHBoxLayout(); col.addLayout(btns)
        for txt, fn in (("Clean RAM", self.clean_ram), ("Find duplicates", lambda: self.tabs.setCurrentIndex(2)),
                        ("Ask AI", lambda: self.tabs.setCurrentIndex(3)), ("Demo crisis", self.demo)):
            bt = QPushButton(txt); bt.clicked.connect(fn); btns.addWidget(bt)
        btns.addStretch()
        qb = QPushButton("⏻ Quit PulseDeck"); qb.setStyleSheet("QPushButton{color:#ff8a8a;border-color:#5a2a2a} QPushButton:hover{background:#3a1414}")
        def really_quit():
            from PySide6.QtWidgets import QApplication, QMessageBox
            if QMessageBox.question(self, "Quit PulseDeck", "Close PulseDeck completely? The creature leaves the screen until you start it again.") == QMessageBox.Yes:
                QApplication.quit()
        qb.clicked.connect(really_quit); btns.addWidget(qb)
        # tabs
        self.tabs = QTabWidget(); root.addWidget(self.tabs, 1)
        self.tabs.addTab(self.page_overview(), "Overview")
        self.tabs.addTab(self.page_apps(), "Apps")
        self.tabs.addTab(self.page_files(), "Files")
        self.tabs.addTab(self.page_ai(), "Ask AI")
        self.tabs.addTab(self.page_partner(), "Partner")
        self.tabs.addTab(self.page_custom(), "Customize")
        self.tabs.addTab(self.page_settings(), "Settings")
        self.timer = QTimer(self, timeout=self.refresh); self.timer.start(1000); self.refresh()

    # ---------------- Overview ----------------
    def page_overview(self):
        w = QWidget(); g = QGridLayout(w); g.setSpacing(14); g.setContentsMargins(0, 12, 0, 0)
        self.g_bat, self.g_ram, self.g_cpu = Gauge("BATTERY"), Gauge("MEMORY"), Gauge("CPU")
        self.g_disk, self.g_net, self.g_up = Gauge("STORAGE  C:"), Gauge("NETWORK"), Gauge("UPTIME")
        for i, x in enumerate((self.g_bat, self.g_ram, self.g_cpu, self.g_disk, self.g_net, self.g_up)):
            g.addWidget(x, i // 3, i % 3)
        return w

    def refresh(self):
        s = self.b.read_stats()
        b = psutil.sensors_battery()
        if b:
            left = "" if b.power_plugged or b.secsleft in (psutil.POWER_TIME_UNLIMITED, psutil.POWER_TIME_UNKNOWN) else f" · {timedelta(seconds=b.secsleft)} left"
            self.g_bat.set(b.percent, f"{b.percent:.0f}%", ("Plugged in" if b.power_plugged else "On battery") + left,
                           RED if b.percent <= 15 and not b.power_plugged else MINT)
        else:
            self.g_bat.set(100, "AC", "No battery detected (desktop PC)")
        vm = psutil.virtual_memory()
        self.g_ram.set(vm.percent, f"{vm.percent:.0f}%", f"{human(vm.used)} of {human(vm.total)}", RED if vm.percent >= 90 else MINT)
        cpu = psutil.cpu_percent(); self.g_cpu.set(cpu, f"{cpu:.0f}%", f"{psutil.cpu_count()} threads · {platform.processor()[:28]}", RED if cpu >= 90 else MINT)
        try:
            du = psutil.disk_usage("C:\\" if os.name == "nt" else "/")
            self.g_disk.set(du.percent, f"{du.percent:.0f}%", f"{human(du.free)} free of {human(du.total)}", RED if du.percent >= 90 else MINT)
        except Exception: pass
        n = psutil.net_io_counters(); dt = max(0.2, time.time() - self.net_t)
        down = (n.bytes_recv - self.net0.bytes_recv) / dt; up = (n.bytes_sent - self.net0.bytes_sent) / dt
        self.net0, self.net_t = n, time.time()
        self.g_net.set(min(100, down / 1e6 * 10), f"↓ {human(down)}/s", f"↑ {human(up)}/s")
        upt = time.time() - psutil.boot_time(); self.g_up.set(min(100, upt / 864), str(timedelta(seconds=int(upt))), "since last restart")
        hexy = self.b.mode in ("hex", "fight", "ret")
        self.mood.setText(("HEX is in control. " if hexy else "Pulse is on duty. ") + (self.b.say_text or "All systems nominal, Sir."))
        if self.tabs.currentIndex() == 1 and int(time.time()) % 3 == 0: self.fill_apps()

    # ---------------- Apps ----------------
    def page_apps(self):
        w = QWidget(); v = QVBoxLayout(w); v.setContentsMargins(0, 12, 0, 0)
        info = QLabel("Biggest memory users right now. Ending an app closes it immediately: save your work first.")
        info.setStyleSheet(f"color:{DIM}"); v.addWidget(info)
        self.apps = QTableWidget(0, 4); self.apps.setHorizontalHeaderLabels(["App", "Memory", "CPU %", "PID"])
        self.apps.horizontalHeader().setSectionResizeMode(0, QHeaderView.Stretch); self.apps.verticalHeader().hide()
        self.apps.setSelectionBehavior(QAbstractItemView.SelectRows); self.apps.setEditTriggers(QAbstractItemView.NoEditTriggers)
        v.addWidget(self.apps, 1)
        row = QHBoxLayout(); v.addLayout(row)
        r = QPushButton("Refresh"); r.clicked.connect(self.fill_apps); row.addWidget(r)
        e = QPushButton("End selected app"); e.setObjectName("danger"); e.clicked.connect(self.end_app); row.addWidget(e); row.addStretch()
        self.fill_apps(); return w

    PROTECT = {"system", "registry", "smss.exe", "csrss.exe", "wininit.exe", "winlogon.exe", "services.exe", "lsass.exe",
               "svchost.exe", "explorer.exe", "dwm.exe", "memory compression", "system idle process", "fontdrvhost.exe"}

    def fill_apps(self):
        rows = []
        for p in psutil.process_iter(["pid", "name", "memory_info", "cpu_percent"]):
            try:
                if (p.info["name"] or "").lower() in self.PROTECT or p.pid == os.getpid(): continue
                rows.append((p.info["name"], p.info["memory_info"].rss, p.info["cpu_percent"] or 0, p.pid))
            except Exception: pass
        rows.sort(key=lambda r: -r[1]); rows = rows[:25]
        sel = self.apps.currentRow()
        self.apps.setRowCount(len(rows))
        for i, (n, m, c, pid) in enumerate(rows):
            for j, v in enumerate((n, human(m), f"{c:.0f}", str(pid))): self.apps.setItem(i, j, QTableWidgetItem(v))
        if 0 <= sel < len(rows): self.apps.selectRow(sel)

    def end_app(self):
        r = self.apps.currentRow()
        if r < 0: return
        name, pid = self.apps.item(r, 0).text(), int(self.apps.item(r, 3).text())
        if QMessageBox.question(self, "End app", f"Close {name} (PID {pid}) now?\nUnsaved work in it will be lost.") != QMessageBox.Yes: return
        try:
            psutil.Process(pid).terminate(); self.b.set_mode("happy"); self.b.speak("happy")
        except Exception as ex:
            QMessageBox.warning(self, "PulseDeck", f"Couldn't close it: {ex}")
        QTimer.singleShot(800, self.fill_apps)

    def clean_ram(self):
        self.tabs.setCurrentIndex(1); self.fill_apps()
        if self.b.mode == "pulse": self.b.set_mode("happy"); self.b.speak("happy")

    # ---------------- Files ----------------
    def page_files(self):
        w = QWidget(); v = QVBoxLayout(w); v.setContentsMargins(0, 12, 0, 0)
        row = QHBoxLayout(); v.addLayout(row)
        b = QPushButton("Choose folder and scan"); b.clicked.connect(self.dup_scan); row.addWidget(b)
        self.dup_lbl = QLabel("Finds files with identical content (SHA-256). Nothing is deleted without asking."); self.dup_lbl.setStyleSheet(f"color:{DIM}")
        row.addWidget(self.dup_lbl, 1)
        self.dups = QTableWidget(0, 3); self.dups.setHorizontalHeaderLabels(["File", "Size", "Group"])
        self.dups.horizontalHeader().setSectionResizeMode(0, QHeaderView.Stretch); self.dups.verticalHeader().hide()
        self.dups.setSelectionBehavior(QAbstractItemView.SelectRows); self.dups.setEditTriggers(QAbstractItemView.NoEditTriggers)
        self.dups.setSelectionMode(QAbstractItemView.ExtendedSelection)
        v.addWidget(self.dups, 1)
        row2 = QHBoxLayout(); v.addLayout(row2)
        sa = QPushButton("Select all extra copies (keeps 1 of each)"); sa.clicked.connect(self.dup_select_all); row2.addWidget(sa)
        sn = QPushButton("Clear selection"); sn.clicked.connect(self.dups.clearSelection); row2.addWidget(sn)
        d = QPushButton("Move selected to Recycle Bin"); d.setObjectName("danger"); d.clicked.connect(self.dup_delete); row2.addWidget(d)
        row2.addStretch()
        return w

    def dup_scan(self):
        folder = QFileDialog.getExistingDirectory(self, "Folder to scan")
        if not folder: return
        folder = os.path.normpath(os.path.abspath(folder))
        self.dup_lbl.setText("Scanning…")
        def job():
            by_size = {}
            for root, _, files in os.walk(folder):
                for f in files:
                    pth = os.path.normpath(os.path.join(root, f))
                    try:
                        s = os.path.getsize(pth)
                        if s > 0: by_size.setdefault(s, []).append(pth)
                    except Exception: pass
            groups, n = [], 0
            for s, lst in by_size.items():
                if len(lst) < 2: continue
                hs = {}
                for pth in lst:
                    n += 1
                    if n % 50 == 0: self.sig.dup_status.emit(f"Checking {n} files…")
                    try:
                        h = hashlib.sha256()
                        with open(pth, "rb") as fh:
                            for chunk in iter(lambda: fh.read(1 << 20), b""): h.update(chunk)
                        hs.setdefault(h.hexdigest(), []).append(pth)
                    except Exception: pass
                groups += [(s, g) for g in hs.values() if len(g) > 1]
            groups.sort(key=lambda x: -x[0]); self.sig.dup.emit(groups)
        threading.Thread(target=job, daemon=True).start()

    def dup_select_all(self):
        self.dups.clearSelection(); seen = set()
        from PySide6.QtCore import QItemSelectionModel
        for r in range(self.dups.rowCount()):
            g = self.dups.item(r, 2).text()
            if g in seen:
                self.dups.selectionModel().select(self.dups.model().index(r, 0), QItemSelectionModel.Select | QItemSelectionModel.Rows)
            else: seen.add(g)
        self.dup_lbl.setText(f"{len(self.dups.selectionModel().selectedRows())} extra copies selected. The first file of each group is kept.")

    def dup_done(self, groups):
        rows = [(p, s, i + 1) for i, (s, g) in enumerate(groups) for p in g]
        self.dups.setRowCount(len(rows))
        for r, (p, s, gi) in enumerate(rows):
            for j, v in enumerate((p, human(s), str(gi))): self.dups.setItem(r, j, QTableWidgetItem(v))
        waste = sum(s * (len(g) - 1) for s, g in groups)
        self.dup_lbl.setText(f"{len(groups)} duplicate groups · {human(waste)} could be freed" if groups else "No duplicates found.")

    def dup_delete(self):
        rows = sorted({i.row() for i in self.dups.selectionModel().selectedRows()}, reverse=True)
        if not rows: return
        groups = {}
        for r in range(self.dups.rowCount()): groups.setdefault(self.dups.item(r, 2).text(), []).append(r)
        for g, rs in groups.items():   # never allow deleting every copy of a group
            if all(r in rows for r in rs):
                QMessageBox.warning(self, "PulseDeck", f"You selected every copy in group {g}. Leave at least one."); return
        if QMessageBox.question(self, "Recycle Bin", f"Move {len(rows)} file(s) to the Recycle Bin?\nYou can restore them from the Recycle Bin.") != QMessageBox.Yes: return
        from send2trash import send2trash
        bad = []
        for r in rows:
            pth = os.path.normpath(self.dups.item(r, 0).text())
            try: send2trash(pth); self.dups.removeRow(r)
            except Exception as ex: bad.append(f"{os.path.basename(pth)}: {ex}")
        done = len(rows) - len(bad)
        self.dup_lbl.setText(f"Moved {done} file(s) to the Recycle Bin." + (f" {len(bad)} failed." if bad else ""))
        if bad: QMessageBox.warning(self, "PulseDeck", "Some files couldn't be moved:\n" + "\n".join(bad[:8]))

    # ---------------- Ask AI ----------------
    def page_ai(self):
        w = QWidget(); v = QVBoxLayout(w); v.setContentsMargins(0, 12, 0, 0)
        top = QHBoxLayout(); v.addLayout(top)
        self.ai_state = QLabel(); self.ai_state.setStyleSheet(f"color:{DIM}"); top.addWidget(self.ai_state, 1)
        self.model = QComboBox(); self.model.setMinimumWidth(200); top.addWidget(self.model)
        rb = QPushButton("Reconnect"); rb.clicked.connect(self.ai_probe); top.addWidget(rb)
        su = QPushButton("Set up AI"); su.setToolTip("Install Ollama and download a small offline model"); su.clicked.connect(self.ai_setup); top.addWidget(su)
        self.chat = QTextEdit(); self.chat.setReadOnly(True); v.addWidget(self.chat, 1)
        row = QHBoxLayout(); v.addLayout(row)
        self.ask = QLineEdit(); self.ask.setPlaceholderText("Ask Pulse… e.g. why is my laptop slow?"); self.ask.returnPressed.connect(self.ai_send)
        row.addWidget(self.ask, 1); s = QPushButton("Send"); s.clicked.connect(self.ai_send); row.addWidget(s)
        for q in ("Why is my laptop slow?", "Is my battery okay?", "What should I close?"):
            qb = QPushButton(q); qb.clicked.connect(lambda _=False, q=q: (self.ask.setText(q), self.ai_send())); v.addWidget(qb, 0, Qt.AlignLeft)
        self.ai_probe(); return w

    def ai_setup(self):
        import subprocess, shutil, webbrowser
        exe = shutil.which("ollama") or os.path.expandvars(r"%LOCALAPPDATA%\Programs\Ollama\ollama.exe")
        if not os.path.exists(exe) and not shutil.which("ollama"):
            webbrowser.open("https://ollama.com/download/windows")
            self.ai_state.setText("AI: install Ollama from the page I opened, then press 'Set up AI' again to download the model."); return
        if os.name == "nt":
            subprocess.Popen(f'start "PulseDeck AI setup" cmd /k ""{exe}" pull llama3.2:1b && echo. && echo Done - go back to PulseDeck and press Reconnect"', shell=True)
        self.ai_state.setText("AI: downloading llama3.2:1b in the black window (~1.3 GB, one time). Press Reconnect when it says Done.")

    def ai_warm(self, model):
        """Load the model into memory in the background (and keep it 60 min) so the first answer is instant."""
        def job():
            try:
                body = json.dumps({"model": model, "prompt": "", "keep_alive": "60m"}).encode()
                urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:11434/api/generate", body,
                                                              {"Content-Type": "application/json"}), timeout=120).read()
            except Exception: pass
        threading.Thread(target=job, daemon=True).start()

    def ai_probe(self):
        self.model.clear(); self.ollama = False
        try:
            with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=2) as r:
                names = [m["name"] for m in json.load(r).get("models", [])]
            self.ollama = True; self.model.addItems(names)
            if names: self.ai_warm(names[0])
            self.ai_state.setText("AI: Ollama connected, runs offline on your PC" if names else
                                  "AI: Ollama is running but has no model. In cmd run:  ollama pull llama3.2:1b  then press Reconnect")
        except Exception:
            self.ai_state.setText("AI: built-in offline brain. For full AI install Ollama (ollama.com), run  ollama pull llama3.2:1b , press Reconnect")

    def context(self):
        s = self.b.read_stats(); vm = psutil.virtual_memory(); procs = []
        for p in psutil.process_iter(["name", "memory_info"]):
            try:
                if p.info["memory_info"] and p.info["name"]: procs.append((p.info["memory_info"].rss, p.info["name"]))
            except Exception: pass
        procs.sort(key=lambda x: -x[0])
        return s, vm, procs[:5]

    def render_chat(self):
        import html as H
        out = []
        for who, t in self.msgs:
            t = H.escape(t).replace("\n", "<br>")
            if who == "you": out.append(f"<p style='color:{MINT}'><b>You:</b> {t}</p>")
            elif who == "wait": out.append(f"<p style='color:{DIM}'><i>{t}</i></p>")
            else: out.append(f"<p><b style='color:{PURPLE if self.b.mode in ('hex','fight') else MINT}'>Pulse:</b> {t}</p>")
        self.chat.setHtml("".join(out)); sb = self.chat.verticalScrollBar(); sb.setValue(sb.maximum())

    def ai_send(self):
        q = self.ask.text().strip()
        if not q: return
        if not hasattr(self, "msgs"): self.msgs = []
        self.ask.clear(); self.msgs.append(("you", q)); self.msgs.append(("wait", "Pulse is thinking…")); self.render_chat()
        tone = ("polite and calm", "witty with mild swearing like damn or hell", "savage, blunt, swearing allowed")[self.b.cfg["tone"]]
        try: s, vm, top = self.context()
        except Exception: s, vm, top = self.b.read_stats(), psutil.virtual_memory(), []
        ctx = (f"Battery {s['bat']}% ({'plugged in' if s['plug'] else 'on battery'}), RAM {vm.percent:.0f}% of {human(vm.total)}, "
               f"CPU {psutil.cpu_percent():.0f}%, top memory apps: " + ", ".join(f"{n} {human(m)}" for m, n in top))
        model = self.model.currentText()
        def job():
            nonlocal model
            try:
                if not model:     # Ollama may have started after the app: look again
                    try:
                        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=1.5) as r:
                            ms = [m["name"] for m in json.load(r).get("models", [])]
                        if ms: model = ms[0]; self.sig.ai.emit("\x00probe")
                    except Exception: pass
                if model:
                    body = json.dumps({"model": model, "stream": False, "keep_alive": "60m", "messages": [
                        {"role": "system", "content": f"You are Pulse, a Jarvis-style PC assistant spider in the corner of Sir's screen. Tone: {tone}. Reply in 1-3 short practical sentences. Live PC status: {ctx}"},
                        {"role": "user", "content": q}]}).encode()
                    req = urllib.request.Request("http://127.0.0.1:11434/api/chat", body, {"Content-Type": "application/json"})
                    self.sig.ai.emit("\x01Pulse is thinking with " + model + " (first answer can take a minute while it loads)…")
                    with urllib.request.urlopen(req, timeout=300) as r:
                        self.sig.ai.emit(json.load(r)["message"]["content"].strip()); return
                self.sig.ai.emit(self.rule_answer(q, s, vm, top))
            except Exception as ex:
                try: self.sig.ai.emit(self.rule_answer(q, s, vm, top) + f"  (local AI error: {ex})")
                except Exception as ex2: self.sig.ai.emit(f"Sorry Sir, I hit an error: {ex2}")
        threading.Thread(target=job, daemon=True).start()

    def rule_answer(self, q, s, vm, top):
        ql = q.lower().strip(" ?!."); cpu = psutil.cpu_percent(interval=0.3)
        import datetime as _dt, subprocess as _sp
        now = _dt.datetime.now()
        def has(*w): return any(x in ql for x in w)
        if ql in ("hi", "hello", "hey", "yo", "sup", "hii", "hai") or has("good morning", "good evening", "good night"):
            part = "night owl hours" if now.hour < 5 else "morning" if now.hour < 12 else "afternoon" if now.hour < 17 else "evening"
            return ("Still up, Sir? " if part == "night owl hours" else f"Good {part}, Sir. ") + f"All systems watched. RAM {vm.percent:.0f}%, CPU {cpu:.0f}%. What do you need?"
        if has("who are you", "your name", "what are you"):
            return "I'm Pulse, your corner spider. I watch battery, RAM, CPU, storage and apps, and I can clean memory, find duplicates and open apps for you."
        if has("time", "date", "day today", "what day"):
            return now.strftime("It's %I:%M %p, %A %d %B %Y, Sir.")
        if has("thank", "thanks", "good job", "nice"): return "Anytime, Sir. That's what eight legs are for."
        if has("joke", "funny"):
            import random as _r
            return _r.choice(["I'd tell you a UDP joke, Sir, but you might not get it.", "My web has better uptime than your Wi-Fi.",
                              "Why did the PC go to therapy? Too many unresolved tabs."])
        if has("clean ram", "free ram", "free memory", "clear ram", "clean memory"):
            try: self.clean_ram(); return "Done, Sir. I trimmed background memory. Check the Overview gauge."
            except Exception as ex: return f"I couldn't clean RAM: {ex}"
        for word, cmd in (("notepad", "notepad"), ("calculator", "calc"), ("calc", "calc"), ("task manager", "taskmgr"),
                          ("explorer", "explorer"), ("chrome", "chrome"), ("settings", "ms-settings:"), ("paint", "mspaint")):
            if has("open " + word, "start " + word, "launch " + word):
                try:
                    os.startfile(cmd) if os.name == "nt" else _sp.Popen([cmd]); return f"Opening {word}, Sir."
                except Exception as ex: return f"Couldn't open {word}: {ex}"
        if has("help", "what can you do", "commands"):
            return ("Try: 'is my pc slow', 'battery', 'storage', 'what should I close', 'clean ram', 'open notepad', 'time', 'joke'. "
                    "For any other question (homework, coding, chat), install Ollama and I'll answer anything offline.")
        big = f"{top[0][1]} ({human(top[0][0])})" if top else "nothing unusual"
        du = psutil.disk_usage("C:\\" if os.name == "nt" else "/")
        if any(w in ql for w in ("battery", "charge", "charging", "power")):
            if not s["has_bat"]: return "This PC has no battery, Sir. It runs on mains power."
            state = "plugged in" if s["plug"] else "on battery"
            tip = " Unplug around 80-85% to protect it." if s["plug"] and s["bat"] >= 85 else (" Plug in soon." if s["bat"] <= 20 and not s["plug"] else "")
            return f"Battery is {s['bat']}% and {state}, Sir.{tip}"
        if any(w in ql for w in ("storage", "disk", "space", "full")):
            return f"Drive C: is {du.percent:.0f}% full with {human(du.free)} free. The Files tab can find duplicates to clear."
        if any(w in ql for w in ("close", "kill", "end", "which app", "what app")):
            return f"The biggest memory user is {big}. Close it from the Apps tab if you don't need it, Sir."
        if any(w in ql for w in ("slow", "lag", "hang", "freez", "fast", "speed")):
            if vm.percent >= 80: return f"RAM is at {vm.percent:.0f}%, Sir. {big} is the main hog. Close it in the Apps tab."
            if cpu >= 80: return f"CPU is at {cpu:.0f}%, Sir. Something's working hard. Check the Apps tab."
            if du.percent >= 90: return f"Drive C: is {du.percent:.0f}% full, which slows Windows down. Clear space in the Files tab."
            return f"Nothing's choking right now, Sir: RAM {vm.percent:.0f}%, CPU {cpu:.0f}%. A restart usually helps if it still feels slow."
        if has("ram", "memory", "cpu", "status", "pc", "computer", "laptop", "system", "health"):
            return (f"Here's the picture, Sir: RAM {vm.percent:.0f}%, CPU {cpu:.0f}%, battery {s['bat']}%, "
                    f"C: {du.percent:.0f}% full. Biggest app: {big}.")
        return ("That one needs the full AI brain, Sir. My built-in brain only knows your PC. Press 'Set up AI' above: "
                "install Ollama, then the model downloads once (~1.3 GB) and I'll answer anything, fully offline.")

    def ai_reply(self, text):
        if not hasattr(self, "msgs"): self.msgs = []
        if text == "\x00probe": self.ai_probe(); return
        self.msgs = [m for m in self.msgs if m[0] != "wait"]
        if text.startswith("\x01"): self.msgs.append(("wait", text[1:]))
        else:
            self.msgs.append(("pulse", text))
            if hasattr(self.b, "speak_text"): self.b.speak_text(text)
        self.render_chat()

    # ---------------- Partner: focus, clipboard, downloads, reactions ----------------
    def page_partner(self):
        from PySide6.QtWidgets import QListWidget
        self.partner = None; self.dl_log = []
        w = QWidget(); g = QGridLayout(w); g.setContentsMargins(0, 12, 0, 0); g.setSpacing(14)
        def card(title):
            c = QWidget(); c.setStyleSheet(f"background:{CARD};border-radius:14px"); v = QVBoxLayout(c); v.setContentsMargins(16, 14, 16, 14)
            t = QLabel(title); t.setStyleSheet("font-size:17px;font-weight:700;background:transparent"); v.addWidget(t); return c, v
        # focus
        c, v = card("Focus guard"); g.addWidget(c, 0, 0)
        self.focus_lbl = QLabel("Not running. If YouTube, Instagram, Netflix, Reddit… show up during focus, Hex stomps over.")
        self.focus_lbl.setWordWrap(True); self.focus_lbl.setStyleSheet(f"color:{DIM};background:transparent"); v.addWidget(self.focus_lbl)
        self.focus_big = QLabel(""); self.focus_big.setStyleSheet(f"font-size:40px;font-weight:800;color:{MINT};background:transparent"); v.addWidget(self.focus_big)
        h = QHBoxLayout(); v.addLayout(h)
        for m in (15, 25, 50):
            bt = QPushButton(f"{m} min"); bt.clicked.connect(lambda _=False, m=m: self.partner and self.partner.start_focus(m)); h.addWidget(bt)
        st = QPushButton("Stop"); st.clicked.connect(lambda: self.partner and self.partner.stop_focus()); h.addWidget(st); v.addStretch()
        # clipboard
        c, v = card("Clipboard pocket (last 10, text + images)"); g.addWidget(c, 0, 1, 2, 1)
        hint = QLabel("Click an item to copy it again. On the desktop: click the cocoon by the web, or drag something onto it."); hint.setStyleSheet(f"color:{DIM};background:transparent"); v.addWidget(hint)
        self.clip_list = QListWidget(); self.clip_list.setStyleSheet(f"background:{BG};border-radius:8px;padding:4px")
        self.clip_list.itemClicked.connect(lambda it: self.partner and self.partner.copy_back(self.clip_list.row(it))); v.addWidget(self.clip_list, 1)
        # downloads + reactions
        c, v = card("Downloads delivered"); g.addWidget(c, 1, 0)
        self.dl_list = QListWidget(); self.dl_list.setStyleSheet(f"background:{BG};border-radius:8px;padding:4px")
        self.dl_list.itemDoubleClicked.connect(lambda it: os.startfile(os.path.join(os.path.expanduser("~"), "Downloads", it.data(Qt.UserRole))) if os.name == "nt" else None)
        v.addWidget(self.dl_list, 1)
        c, v = card("Reactions"); g.addWidget(c, 2, 0, 1, 2)
        info = QLabel("Looks at your cursor • scurries away if you chase it • wiggle the cursor on it to pet it • drums when you type fast "
                      "(only counts keys, never records them) • naps after 10 min idle • Hex takes over if CPU stays maxed 30 s")
        info.setWordWrap(True); info.setStyleSheet(f"color:{DIM};background:transparent"); v.addWidget(info)
        h = QHBoxLayout(); v.addLayout(h)
        for key, label in (("partner", "Partner lines"), ("typing", "Typing reactions"), ("pocket", "Show pocket cocoon by the web"), ("chase", "Taskbar chase (every few min)"), ("bugs", "Message bugs on the web"), ("media", "Music controls + spider dance"), ("dlmeter", "Download meter"), ("flies", "Fly for each copy")):
            cb = QCheckBox(label); cb.setChecked(self.b.cfg.get(key, True))
            cb.toggled.connect(lambda on, k=key: (self.b.cfg.update({k: on}), self.save_cfg(self.b.cfg))); h.addWidget(cb)
        cb_ = QPushButton("▶ Chase now")
        # text + notification options
        h2 = QHBoxLayout(); v.addLayout(h2)
        for key, label in (("talk", "Show speech text"), ("notify_talk", "Say it when a message arrives")):
            cb = QCheckBox(label); cb.setChecked(self.b.cfg.get(key, True))
            cb.toggled.connect(lambda on, k=key: (self.b.cfg.update({k: on}), self.save_cfg(self.b.cfg))); h2.addWidget(cb)
        h2.addStretch()
        h3 = QHBoxLayout(); v.addLayout(h3)
        lab = QLabel("Notifications:"); lab.setStyleSheet(f"color:{DIM};background:transparent"); h3.addWidget(lab)
        from features import APPS
        def set_app(name, on):
            off = set(self.b.cfg.get("notify_off", []))
            off.discard(name) if on else off.add(name)
            self.b.cfg["notify_off"] = sorted(off); self.save_cfg(self.b.cfg)
        for name, _, _ in APPS:
            cb = QCheckBox(name); cb.setChecked(name not in self.b.cfg.get("notify_off", []))
            cb.toggled.connect(lambda on, n=name: set_app(n, on)); h3.addWidget(cb)
        h3.addStretch(); cb_.clicked.connect(lambda: self.partner and self.partner.chase and self.partner.chase.start()); h.addWidget(cb_)
        h.addStretch()
        g.setRowStretch(1, 1)
        self.ptimer = QTimer(self, timeout=self.partner_tick); self.ptimer.start(1000)
        return w

    def partner_tick(self):
        if not self.partner: return
        left = self.partner.focus_left()
        if left:
            self.focus_big.setText(f"{left // 60:02d}:{left % 60:02d}"); self.focus_lbl.setText(f"Focus running ({self.partner.focus_min} min). Distractions get called out.")
        else:
            self.focus_big.setText(""); self.focus_lbl.setText("Not running. If YouTube, Instagram, Netflix, Reddit… show up during focus, Hex stomps over.")

    def refresh_clips(self):
        if not hasattr(self, "clip_list") or not self.partner: return
        self.clip_list.clear()
        from PySide6.QtWidgets import QListWidgetItem
        from PySide6.QtGui import QIcon
        for kind, v in self.partner.clips:
            if kind == "image":
                it = QListWidgetItem(QIcon(QPixmap.fromImage(v).scaled(64, 64, Qt.KeepAspectRatio)), f"Image {v.width()}×{v.height()}")
            else: it = QListWidgetItem(" ".join(v.split())[:120] or "(blank)")
            self.clip_list.addItem(it)

    def note_download(self, name):
        from PySide6.QtWidgets import QListWidgetItem
        it = QListWidgetItem(time.strftime("%H:%M  ") + name); it.setData(Qt.UserRole, name); self.dl_list.insertItem(0, it)

    # ---------------- Customize: skins + 29 moves ----------------
    def page_custom(self):
        import moves as MV
        from pulsedeck_desktop import SKINS, SKIN_GROUPS, MECH_COL
        from PySide6.QtWidgets import QScrollArea
        w = QWidget(); v = QVBoxLayout(w); v.setContentsMargins(0, 12, 0, 0); v.setSpacing(12)
        top = QHBoxLayout(); v.addLayout(top)
        top.addWidget(QLabel("Skin"))
        grp = QComboBox(); grp.addItems(list(SKIN_GROUPS)); sk = QComboBox(); sk.setMinimumWidth(150)
        def fill(g):
            cur = self.b.cfg.get("skin", "auto"); keys = SKIN_GROUPS[g]; sk.blockSignals(True); sk.clear()
            for k in keys: sk.addItem(SKINS[k], k)
            sk.setCurrentIndex(keys.index(cur) if cur in keys else -1); sk.blockSignals(False)
        grp.setCurrentText(next((g for g, ks in SKIN_GROUPS.items() if self.b.cfg.get("skin", "auto") in ks), "Spiders")); fill(grp.currentText())
        grp.currentTextChanged.connect(fill)
        sk.currentIndexChanged.connect(lambda i: i >= 0 and (self.b.cfg.update(skin=sk.itemData(i)), self.save_cfg(self.b.cfg))); top.addWidget(grp); top.addWidget(sk)
        top.addSpacing(16); top.addWidget(QLabel("Glow"))
        gl = QComboBox(); gk = list(MECH_COL); gl.addItems([g.title() for g in gk]); gl.setCurrentIndex(gk.index(self.b.cfg.get("glow", "red")))
        gl.currentIndexChanged.connect(lambda i: (self.b.cfg.update(glow=gk[i]), self.save_cfg(self.b.cfg))); top.addWidget(gl)
        top.addSpacing(16); top.addWidget(QLabel("Speed"))
        sp = QSlider(Qt.Horizontal); sp.setRange(40, 200); sp.setValue(self.b.cfg.get("speed", 100)); sp.setFixedWidth(140)
        sp.valueChanged.connect(lambda x: (self.b.cfg.update(speed=x), self.save_cfg(self.b.cfg))); top.addWidget(sp)
        top.addSpacing(16); top.addWidget(QLabel("Tricks while resting"))
        tr = QSlider(Qt.Horizontal); tr.setRange(0, 100); tr.setValue(self.b.cfg.get("trick_rate", 50)); tr.setFixedWidth(140)
        tr.valueChanged.connect(lambda x: (self.b.cfg.update(trick_rate=x), self.save_cfg(self.b.cfg))); top.addWidget(tr); top.addStretch()
        info = QLabel(f"{len(MV.ALL_MOVES)} moves. Tick the ones he may use on his own; press ▶ to watch one now. "
                      "Walk styles are used while he travels, tricks while he rests.")
        info.setStyleSheet(f"color:{DIM}"); info.setWordWrap(True); v.addWidget(info)
        area = QScrollArea(); area.setWidgetResizable(True); area.setStyleSheet("QScrollArea{border:0}"); v.addWidget(area, 1)
        inner = QWidget(); grid = QGridLayout(inner); grid.setSpacing(8); area.setWidget(inner)
        enabled = set(self.b.cfg.get("moves", MV.ALL_MOVES))
        def toggle(name, on):
            cur = set(self.b.cfg.get("moves", MV.ALL_MOVES)); (cur.add if on else cur.discard)(name)
            self.b.cfg["moves"] = [m for m in MV.ALL_MOVES if m in cur]; self.save_cfg(self.b.cfg)
        for i, name in enumerate(MV.ALL_MOVES):
            box = QWidget(); box.setStyleSheet(f"background:{CARD};border-radius:10px"); h = QHBoxLayout(box); h.setContentsMargins(10, 6, 6, 6)
            cb = QCheckBox(name); cb.setChecked(name in enabled); cb.toggled.connect(lambda on, n=name: toggle(n, on)); h.addWidget(cb, 1)
            kind = QLabel("walk" if name in MV.WALKS else "trick"); kind.setStyleSheet(f"color:{MINT if name in MV.WALKS else PURPLE};font-size:11px"); h.addWidget(kind)
            pb = QPushButton("▶"); pb.setFixedWidth(40); pb.setToolTip(f"Play {name} now")
            pb.clicked.connect(lambda _=False, n=name: self.b.play_move(n)); h.addWidget(pb)
            grid.addWidget(box, i // 3, i % 3)
        row = QHBoxLayout(); v.addLayout(row)
        a1 = QPushButton("Enable all"); a1.clicked.connect(lambda: (self.b.cfg.update(moves=list(MV.ALL_MOVES)), self.save_cfg(self.b.cfg), [c.setChecked(True) for c in inner.findChildren(QCheckBox)]))
        a2 = QPushButton("Disable all tricks"); a2.clicked.connect(lambda: [c.setChecked(False) for c in inner.findChildren(QCheckBox) if c.text() in MV.TRICKS])
        row.addWidget(a1); row.addWidget(a2); row.addStretch()
        return w

    # ---------------- Settings ----------------
    def page_settings(self):
        w = QWidget(); v = QVBoxLayout(w); v.setContentsMargins(0, 12, 0, 0); v.setSpacing(14)
        v.addWidget(QLabel("Buddy size"))
        sl = QSlider(Qt.Horizontal); sl.setRange(20, 150); sl.setValue(self.b.cfg["size"]); sl.setMaximumWidth(420)
        lab = QLabel(f"{self.b.cfg['size']}%")
        def setsize(x): self.b.cfg["size"] = x; lab.setText(f"{x}%"); self.save_cfg(self.b.cfg); self.b.apply_area()
        sl.valueChanged.connect(setsize); h = QHBoxLayout(); h.addWidget(sl); h.addWidget(lab); h.addStretch(); v.addLayout(h)
        v.addWidget(QLabel("Web brightness"))
        wb = QSlider(Qt.Horizontal); wb.setRange(10, 300); wb.setSingleStep(5); wb.setPageStep(25); wb.setValue(self.b.cfg.get("web_light", 100)); wb.setMaximumWidth(420); wbl = QLabel(f"{wb.value()}%"); self.web_light = wb
        def setlight(x): self.b.cfg["web_light"] = x; wbl.setText(f"{x}%"); self.save_cfg(self.b.cfg); self.b.update()
        wb.valueChanged.connect(setlight); wr = QPushButton("Reset"); wr.clicked.connect(lambda: wb.setValue(100))
        h = QHBoxLayout(); h.addWidget(wb); h.addWidget(wbl); h.addWidget(wr); h.addStretch(); v.addLayout(h)
        v.addWidget(QLabel("Tone"))
        tone = QComboBox(); tone.addItems(["Clean", "Spicy", "Savage"]); tone.setCurrentIndex(self.b.cfg["tone"]); tone.setMaximumWidth(200)
        tone.currentIndexChanged.connect(lambda i: (self.b.cfg.update(tone=i), self.save_cfg(self.b.cfg), setattr(self.b, "last_key", "")))
        v.addWidget(tone)
        v.addWidget(QLabel("Where Pulse may roam (like cropping a photo)"))
        ar = QHBoxLayout(); v.addLayout(ar)
        self.area_lbl = QLabel(); self.area_lbl.setStyleSheet(f"color:{DIM}")
        names = {"top": "Top strip", "corner": "Top-right corner", "bottom": "Bottom strip", "custom": "Custom box", "taskbar": "Taskbar left gap"}
        def upd(): self.area_lbl.setText("Current: " + names.get(self.b.cfg.get("area", "top"), "Top strip"))
        for name, key in (("Top strip", "top"), ("Top-right corner", "corner"), ("Bottom strip", "bottom"), ("Taskbar", "taskbar")):
            bt = QPushButton(name); bt.clicked.connect(lambda _=False, k=key: (self.b.cfg.update(area=k), self.save_cfg(self.b.cfg), self.b.apply_area(), upd())); ar.addWidget(bt)
        cr = QPushButton("Draw my own area…"); cr.clicked.connect(lambda: self.open_picker(upd)); ar.addWidget(cr)
        ar.addWidget(self.area_lbl); ar.addStretch(); upd()
        show = QCheckBox("Show buddy on desktop"); show.setChecked(True); show.toggled.connect(self.b.setVisible); v.addWidget(show)
        from PySide6.QtWidgets import QLineEdit
        v.addWidget(QLabel("Notion sync (quick notes + starred clips → “PulseDeck Inbox” page)"))
        nh = QHBoxLayout(); v.addLayout(nh)
        self.ntok = QLineEdit(self.b.cfg.get("notion_token", "")); self.ntok.setEchoMode(QLineEdit.Password)
        self.ntok.setPlaceholderText("Paste your Notion integration secret (starts with ntn_)"); self.ntok.setMaximumWidth(420); nh.addWidget(self.ntok)
        def save_tok():
            self.b.cfg["notion_token"] = self.ntok.text().strip(); self.save_cfg(self.b.cfg)
            p_ = getattr(self, "partner", None)
            if p_:
                r = p_.notion.flush() if p_.notion.pending() else None
                if r is None:
                    p_.notion.push("note", "PulseDeck connected ✓"); r = p_.notion.flush()
                self.nstat.setText("✓ Connected — check the PulseDeck Inbox page" if r == "ok" else f"✗ {r}")
        tb = QPushButton("Save & test"); tb.clicked.connect(save_tok); nh.addWidget(tb)
        gh = QPushButton("How to get the key"); gh.clicked.connect(lambda: __import__("webbrowser").open("https://www.notion.so/profile/integrations")); nh.addWidget(gh); nh.addStretch()
        self.nstat = QLabel("1) Create an internal integration, copy its secret here.  2) Open “PulseDeck Inbox” in Notion → ••• → Connections → add your integration.")
        self.nstat.setWordWrap(True); self.nstat.setStyleSheet(f"color:{DIM}"); v.addWidget(self.nstat)
        from pulsedeck_desktop import VERSION
        cr = QLabel("PulseDeck · Made by Yukesh Kumar (YukeshWorks), 18, Coimbatore · "
                    "<a style='color:#7cf2c6' href='https://your-profile-showcase.vercel.app/pulsedeck#support'>Support Yukesh ♥</a>")
        cr.setOpenExternalLinks(True); cr.setWordWrap(True); cr.setStyleSheet(f"color:{DIM}"); v.addWidget(cr)
        uh = QHBoxLayout(); v.addLayout(uh)
        self.ver_lbl = QLabel(f"PulseDeck v{VERSION}"); self.ver_lbl.setStyleSheet(f"color:{DIM}"); uh.addWidget(self.ver_lbl)
        ub = QPushButton("Check for updates"); ub.clicked.connect(lambda: getattr(self, "updater", None) and self.updater.check(manual=True)); uh.addWidget(ub)
        fp = QComboBox(); fk = ["auto", "60", "30"]; fp.addItems(["Smooth: auto (30 fps on battery)", "Always 60 fps", "Battery saver 30 fps"])
        fp.setCurrentIndex(fk.index(self.b.cfg.get("fps", "auto"))); fp.currentIndexChanged.connect(lambda i: (self.b.cfg.update(fps=fk[i]), self.save_cfg(self.b.cfg), self.b.power_check()))
        uh.addWidget(fp)
        au = QCheckBox("Auto-update"); au.setChecked(self.b.cfg.get("autoupdate", True))
        au.toggled.connect(lambda on: (self.b.cfg.update(autoupdate=on), self.save_cfg(self.b.cfg))); uh.addWidget(au); uh.addStretch()
        start = QCheckBox("Start PulseDeck with Windows"); start.setChecked(self.autostart_on()); start.toggled.connect(self.set_autostart)
        start.setEnabled(os.name == "nt"); v.addWidget(start)
        v.addStretch(); wl = QHBoxLayout(); v.addLayout(wl); wl.addWidget(QLabel("Web corner"))
        wc = QComboBox(); wk = ["auto", "tr", "tl", "br", "bl"]
        wc.addItems(["Auto (nearest screen corner)", "Top-right", "Top-left", "Bottom-right", "Bottom-left"])
        wc.setCurrentIndex(wk.index(self.b.cfg.get("web_corner", "auto"))); wc.setMaximumWidth(260)
        def setwc(i):
            self.b.cfg["web_corner"] = wk[i]; self.save_cfg(self.b.cfg); self.b.place_webzone()
            self.b.web_state, self.b.weave = "rebuild", 0.0     # he goes and spins a new one there
        wc.currentIndexChanged.connect(setwc); wl.addWidget(wc); wl.addStretch()
        hl = QHBoxLayout(); v.addLayout(hl); hl.addWidget(QLabel("Clipboard home (cocoon, eggs, nest)"))
        hc = QComboBox(); hk = ["web", "tl", "tr", "ml", "mr", "bl", "br", "xy"]
        hc.addItems(["Beside the web", "Top left", "Top right", "Middle left", "Middle right", "Bottom left", "Bottom right", "Where I dragged it"])
        hc.setCurrentIndex(hk.index(self.b.cfg.get("home_at", "web"))); hc.setMaximumWidth(260)
        hc.currentIndexChanged.connect(lambda i: (self.b.cfg.update(home_at=hk[i]), self.save_cfg(self.b.cfg))); hl.addWidget(hc)
        hl.addWidget(QLabel("or just drag it with the mouse")); hl.addStretch()
        rb = QPushButton("Rebuild web now"); rb.setMaximumWidth(200)
        rb.clicked.connect(lambda: (setattr(self.b, "web_state", "rebuild"), setattr(self.b, "weave", 0.0))); v.addWidget(rb)
        return w

    def open_picker(self, cb):
        self.picker = AreaPicker(self.b, self.save_cfg, cb); self.picker.show(); self.picker.activateWindow()

    def startup_link(self):
        return os.path.join(os.environ.get("APPDATA", ""), r"Microsoft\Windows\Start Menu\Programs\Startup\PulseDeck.bat")

    def autostart_on(self):
        return os.name == "nt" and os.path.exists(self.startup_link())

    def set_autostart(self, on):
        try:
            if on:
                exe = sys.executable if getattr(sys, "frozen", False) else f'pythonw "{os.path.abspath(sys.argv[0])}"'
                with open(self.startup_link(), "w") as f: f.write(f'@start "" {exe if exe.startswith("pythonw") else chr(34)+exe+chr(34)} --background\n')
            elif os.path.exists(self.startup_link()): os.remove(self.startup_link())
        except Exception as ex:
            QMessageBox.warning(self, "PulseDeck", str(ex))

    def demo(self):
        self.b.demo = 60 * 12; self.b.update_stats()

    def closeEvent(self, e):
        e.ignore(); self.hide()   # closing the window keeps the buddy running in the tray
