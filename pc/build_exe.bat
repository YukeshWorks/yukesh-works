@echo off
rem Builds PulseDeck.exe and puts a shortcut on your Desktop.
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py) || (set PY=python)
echo Closing any running PulseDeck copies...
taskkill /im PulseDeck.exe /f >nul 2>nul
echo [1/3] Installing build tools...
%PY% -m pip install --quiet -r requirements.txt pyinstaller || goto :fail
%PY% -m pip install --quiet pycaw comtypes
%PY% -m pip install --quiet winsdk || echo (winsdk not available for this Python - music titles off, controls still work)
echo [2/3] Building PulseDeck.exe (takes 1-2 minutes)...
%PY% -m PyInstaller --noconfirm --clean --onefile --windowed --name PulseDeck ^
  --icon pulsedeck.ico --add-data "assets;assets" --add-data "pulsedeck.ico;." --hidden-import dashboard --hidden-import features --hidden-import weblife --hidden-import moves --hidden-import updater --hidden-import centipede --hidden-import creatures --hidden-import creatures_art --hidden-import send2trash --hidden-import winsdk --hidden-import pycaw --hidden-import comtypes --collect-submodules winsdk.windows.media --hidden-import PySide6.QtNetwork ^
  pulsedeck_desktop.py || goto :fail
echo [3/3] Creating Desktop shortcut...
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\PulseDeck.lnk');$s.TargetPath='%~dp0dist\PulseDeck.exe';$s.WorkingDirectory='%~dp0dist';$s.IconLocation='%~dp0dist\PulseDeck.exe,0';$s.Save()"
echo.
echo Done! PulseDeck.exe is in the "dist" folder and on your Desktop.
start "" "%~dp0dist\PulseDeck.exe"
pause
exit /b 0
:fail
echo Build failed. Make sure Python 3.10+ is installed with "Add to PATH" ticked.
pause
exit /b 1
