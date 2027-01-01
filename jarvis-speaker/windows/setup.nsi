Unicode true
!define N "JARVIS Speaker"
Name "${N}"
OutFile "JARVIS-Speaker-Windows-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\${N}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "icon.ico"
UninstallIcon "icon.ico"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "${N}"
VIAddVersionKey "CompanyName" "Yukesh Kumar"
VIAddVersionKey "FileDescription" "${N} setup"
VIAddVersionKey "FileVersion" "1.1"
VIAddVersionKey "LegalCopyright" "Yukesh Kumar"
Page instfiles
UninstPage instfiles
Function .onInstSuccess
  IfSilent +2
  Exec '"$INSTDIR\${N}.exe"'
FunctionEnd
Section
  nsExec::Exec 'taskkill /f /im "${N}.exe"'
  nsExec::Exec 'taskkill /f /im JarvisSpeakerServer.exe'
  Sleep 600
  SetOutPath "$INSTDIR"
  File /r "app\*"
  CreateShortCut "$SMPROGRAMS\${N}.lnk" "$INSTDIR\${N}.exe"
  CreateShortCut "$DESKTOP\${N}.lnk" "$INSTDIR\${N}.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker" "DisplayName" "${N}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker" "Publisher" "Yukesh Kumar"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker" "DisplayVersion" "1.1"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker" "DisplayIcon" "$INSTDIR\${N}.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /f /im "${N}.exe"'
  nsExec::Exec 'taskkill /f /im JarvisSpeakerServer.exe'
  Sleep 600
  Delete "$SMPROGRAMS\${N}.lnk"
  Delete "$DESKTOP\${N}.lnk"
  RMDir /r "$INSTDIR"
  RMDir /r "$LOCALAPPDATA\${N}"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JarvisSpeaker"
SectionEnd
