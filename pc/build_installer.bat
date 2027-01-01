@echo off
rem Builds PulseDeck-Setup-x.y.z.exe (a real Windows installer) in installer_out\
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py) || (set PY=python)
taskkill /im PulseDeck.exe /f >nul 2>nul
echo [1/4] Installing build tools...
%PY% -m pip install --quiet -r requirements.txt pyinstaller || goto :fail
%PY% -m pip install --quiet pycaw comtypes
%PY% -m pip install --quiet winsdk || echo (winsdk not available for this Python - music titles off, controls still work)
echo [2/4] Building app folder (1-2 minutes)...
%PY% -m PyInstaller --noconfirm --clean --onedir --windowed --name PulseDeck ^
  --icon pulsedeck.ico --add-data "assets;assets" --add-data "pulsedeck.ico;." ^
  --hidden-import dashboard --hidden-import features --hidden-import weblife --hidden-import moves --hidden-import updater --hidden-import centipede --hidden-import creatures --hidden-import creatures_art ^
  --hidden-import send2trash --hidden-import winsdk --hidden-import pycaw --hidden-import comtypes --collect-submodules winsdk.windows.media --hidden-import PySide6.QtNetwork pulsedeck_desktop.py || goto :fail
echo [3/4] Finding Inno Setup...
set ISCC=
if exist "%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" set ISCC="%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe"
if exist "%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe" set ISCC="%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not defined ISCC (
  echo Installing Inno Setup with winget...
  winget install --id JRSoftware.InnoSetup -e --scope user --accept-package-agreements --accept-source-agreements
  if exist "%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe" set ISCC="%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe"
  if exist "%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe" set ISCC="%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
)
if not defined ISCC (echo Inno Setup not found. Install it from jrsoftware.org/isdl.php & goto :fail)
echo [4/4] Compiling installer...
%ISCC% /Q installer.iss || goto :fail
echo.
echo Done! Installer: %~dp0installer_out
if not "%1"=="nopause" explorer "%~dp0installer_out"
exit /b 0
:fail
echo Build failed.
exit /b 1
