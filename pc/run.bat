@echo off
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py) || (set PY=python)
echo Installing PulseDeck requirements (first run only)...
%PY% -m pip install --quiet -r requirements.txt
echo Starting PulseDeck... look at the top of your screen. Tray icon = settings.
start "" %PY%w pulsedeck_desktop.py 2>nul || start "" pythonw pulsedeck_desktop.py
