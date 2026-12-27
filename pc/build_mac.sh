#!/bin/bash
# PulseDeck for macOS — builds PulseDeck.app (needs Python 3.10–3.12 from python.org). By Yukesh Kumar.
cd "$(dirname "$0")"
python3 -m pip install -r requirements.txt pyinstaller pyobjc-framework-Cocoa || exit 1
python3 -m PyInstaller --noconfirm --windowed --name PulseDeck --add-data "assets:assets" \
  --hidden-import dashboard --hidden-import features --hidden-import moves --hidden-import updater \
  --hidden-import centipede --hidden-import creatures --hidden-import creatures_art pulsedeck_desktop.py || exit 1
echo "Done: dist/PulseDeck.app  (first launch: right-click > Open, because it isn't signed)"
open dist
