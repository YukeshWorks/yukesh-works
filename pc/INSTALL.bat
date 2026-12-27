@echo off
rem ===== PulseDeck one-click clean install =====
rem Closes PulseDeck, removes old builds and the old desktop shortcut, builds fresh, installs, starts it.
title PulseDeck clean install
cd /d "%~dp0"
echo [1/5] Closing any running PulseDeck...
taskkill /im PulseDeck.exe /f >nul 2>nul
timeout /t 2 /nobreak >nul
echo [2/5] Removing old builds and old shortcuts...
for %%D in ("%USERPROFILE%\Downloads\PulseDeckPC\PulseDeckPC\dist" "%USERPROFILE%\Downloads\PulseDeckPC\PulseDeckPC\build" "%USERPROFILE%\Downloads\PulseDeckPC\PulseDeckPC\installer_out" "%~dp0dist" "%~dp0build" "%~dp0installer_out") do if exist %%D rmdir /s /q %%D
del /q "%USERPROFILE%\Desktop\PulseDeck.lnk" >nul 2>nul
del /q "%USERPROFILE%\OneDrive\Desktop\PulseDeck.lnk" >nul 2>nul
del /q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\PulseDeck.bat" >nul 2>nul
del /q "%APPDATA%\PulseDeck\taskbar_log.txt" >nul 2>nul
echo [3/5] Building PulseDeck (2-4 minutes, please wait)...
call build_installer.bat nopause
if not exist "%~dp0installer_out\PulseDeck-Setup-*.exe" (echo Build failed - send Claude a screenshot of this window. & pause & exit /b 1)
echo [4/5] Installing...
for %%F in ("%~dp0installer_out\PulseDeck-Setup-*.exe") do "%%F" /SILENT /TASKS="desktopicon,startup"
echo [5/5] Done! PulseDeck is starting.
timeout /t 3 /nobreak >nul
exit /b 0
