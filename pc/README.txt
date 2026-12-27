PulseDeck Desktop - Pulse & Hex corner buddies
================================================
Needs Python 3.10+ (python.org, tick "Add to PATH").

START (cmd):
  cd path\to\PulseDeckPC
  run.bat
or manually:
  py -m pip install -r requirements.txt
  pythonw pulsedeck_desktop.py

WHAT IT DOES
- Small, transparent, always on top, click-through: never blocks your mouse.
- Pulse wanders the top edge (top view when walking, front view when resting).
- Reads your real laptop battery + RAM every 5 s:
    battery <=15% unplugged  -> Pulse tired
    battery <=10% unplugged or RAM >=95% -> FIGHT, Hex takes over
    back to safe -> Hex returns to the void, Pulse peeks back in
- Speech bubbles in Clean / Spicy / Savage tone.

TRAY ICON (bottom-right, near the clock) -> right-click:
  Buddy size, Tone, Demo: battery crisis, Quick RAM celebration, Hide/show, Quit

Start with Windows: double-click autostart.bat
Everything runs offline. Settings are saved in settings.json.

WINDOWS .EXE + DESKTOP SHORTCUT
  Double-click build_exe.bat  (or in cmd:  cd PulseDeckPC  &&  build_exe.bat)
  -> builds dist\PulseDeck.exe, adds a PulseDeck icon to your Desktop, and starts it.
  To pin it: right-click the Desktop icon -> "Pin to taskbar" / "Pin to Start".
  The .exe runs on its own; Python is only needed to build it once.

APP WINDOW (v2)
  Opens when you start PulseDeck, double-click its tray icon, or open it again (only one copy ever runs).
  Overview: live widgets - Battery, Memory, CPU, Storage, Network speed, Uptime.
  Apps: biggest memory users, End selected app (asks first).
  Files: duplicate finder (SHA-256), moves a copy to the Recycle Bin (asks first).
  Ask AI: uses Ollama on your PC if installed (fully offline); otherwise built-in answers.
  Settings: buddy size, tone, show buddy, start with Windows.
  Closing the window keeps Pulse running in the tray. Quit from the tray menu.
