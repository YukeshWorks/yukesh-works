; PulseDeck installer (Inno Setup 6). Built by build_installer.bat
#define AppName "PulseDeck"
#define AppVer "2.3.0"
#define AppExe "PulseDeck.exe"

[Setup]
AppId={{6F1C2B7A-9D3E-4C41-A1F0-5E2B9D7C4A11}
AppName={#AppName}
AppVersion={#AppVer}
AppVerName={#AppName} {#AppVer}
AppPublisher=YukeshWorks
AppPublisherURL=https://github.com/YukeshWorks
DefaultDirName={localappdata}\Programs\PulseDeck
DefaultGroupName=PulseDeck
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=installer_out
OutputBaseFilename=PulseDeck-Setup-{#AppVer}
SetupIconFile=pulsedeck.ico
UninstallDisplayIcon={app}\{#AppExe}
Compression=lzma2/ultra
SolidCompression=yes
WizardStyle=modern
CloseApplications=force
RestartApplications=no

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"
Name: "startup"; Description: "Start PulseDeck with Windows"; GroupDescription: "Startup:"

[Files]
Source: "dist\PulseDeck\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\PulseDeck"; Filename: "{app}\{#AppExe}"
Name: "{userprograms}\Uninstall PulseDeck"; Filename: "{uninstallexe}"
Name: "{userdesktop}\PulseDeck"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon
Name: "{userstartup}\PulseDeck"; Filename: "{app}\{#AppExe}"; Parameters: "--background"; Tasks: startup

[Run]
Filename: "{app}\{#AppExe}"; Description: "Launch PulseDeck"; Flags: nowait postinstall skipifsilent
Filename: "{app}\{#AppExe}"; Parameters: "--background"; Flags: nowait runasoriginaluser; Check: WizardSilent

[UninstallRun]
Filename: "{cmd}"; Parameters: "/c taskkill /im {#AppExe} /f"; Flags: runhidden; RunOnceId: "KillPD"
