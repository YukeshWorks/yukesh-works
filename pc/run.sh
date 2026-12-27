#!/bin/bash
# PulseDeck for Linux / Mac without building: just run it. By Yukesh Kumar.
cd "$(dirname "$0")"; python3 -m pip install -r requirements.txt && python3 pulsedeck_desktop.py
