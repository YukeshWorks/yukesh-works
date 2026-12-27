"""Auto-update: checks GitHub Releases of YukeshWorks/PulseDeck for a newer PulseDeck-Setup.exe,
downloads it in the background and runs it silently (it closes and restarts PulseDeck)."""
import os, sys, json, time, threading, tempfile, subprocess, urllib.request
from PySide6.QtCore import QObject, Signal, QTimer
from PySide6.QtWidgets import QMessageBox

REPO = "YukeshWorks/PulseDeck"
API = f"https://api.github.com/repos/{REPO}/releases/latest"


def vtuple(v):
    try: return tuple(int(x) for x in v.lstrip("vV").split(".")[:3])
    except Exception: return (0,)


class Updater(QObject):
    found = Signal(str, str, str)      # version, url, notes
    status = Signal(str)

    def __init__(self, buddy, dash, tray, version):
        super().__init__(); self.b, self.dash, self.tray, self.version = buddy, dash, tray, version
        self.found.connect(self.on_found); self.status.connect(self.on_status); self.manual = False
        self.daily = QTimer(self, timeout=self.auto_check); self.daily.start(6 * 3600 * 1000)

    def auto_check(self):
        if self.b.cfg.get("autoupdate", True) and getattr(sys, "frozen", False): self.check(manual=False)

    def check(self, manual=True):
        self.manual = manual
        if manual: self.on_status("Checking for updates…")
        threading.Thread(target=self._check, daemon=True).start()

    def _check(self):
        try:
            req = urllib.request.Request(API, headers={"User-Agent": "PulseDeck", "Accept": "application/vnd.github+json"})
            with urllib.request.urlopen(req, timeout=10) as r: rel = json.load(r)
            tag = rel.get("tag_name", "0"); url = next((a["browser_download_url"] for a in rel.get("assets", [])
                                                       if a["name"].lower().endswith(".exe")), None)
            if url and vtuple(tag) > vtuple(self.version): self.found.emit(tag, url, rel.get("body") or "")
            else: self.status.emit(f"You're on the latest version (v{self.version}).")
        except urllib.error.HTTPError as e:
            self.status.emit("No releases published yet." if e.code == 404 else f"Update check failed ({e.code}).")
        except Exception as e:
            self.status.emit(f"Update check failed: {e}")

    def on_status(self, msg):
        if hasattr(self.dash, "ver_lbl"): self.dash.ver_lbl.setText(f"PulseDeck v{self.version} — {msg}")

    def on_found(self, tag, url, notes):
        self.on_status(f"{tag} available")
        if True:     # always ask before installing
            ask = QMessageBox.question(self.dash, "PulseDeck update", f"PulseDeck {tag} is available (you have v{self.version}).\n\n"
                                       f"{notes[:400]}\n\nDownload and install now? PulseDeck restarts by itself.")
            if ask != QMessageBox.Yes: return
        self.on_status(f"Downloading {tag}…"); threading.Thread(target=self._download, args=(url, tag), daemon=True).start()

    def _download(self, url, tag):
        try:
            dst = os.path.join(tempfile.gettempdir(), f"PulseDeck-Setup-{tag}.exe")
            urllib.request.urlretrieve(url, dst)
            self.status.emit("Installing update…")
            subprocess.Popen([dst, "/SILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/CLOSEAPPLICATIONS"], close_fds=True)
        except Exception as e:
            self.status.emit(f"Download failed: {e}")
