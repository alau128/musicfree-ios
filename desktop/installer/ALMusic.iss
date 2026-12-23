#define MyAppName "AL Music"
#define MyAppVersion "1.0.10"
#define MyAppPublisher "AL Music"
#define MyAppExeName "AL Music.exe"

[Setup]
AppId={{EBCC9E36-B0CA-419A-B809-8B57705B1F0E}
AppName={#MyAppName}
AppVerName={#MyAppName} {#MyAppVersion} 正式版
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName=D:\AL Music
UsePreviousAppDir=yes
UsePreviousGroup=no
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=D:\ALRecords-Dev\dist
OutputBaseFilename=ALMusic-Setup-{#MyAppVersion}
SetupIconFile=C:\MusicFree\desktop\assets\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no
MinVersion=10.0

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "D:\ALRecords-Dev\stage\ALMusic\*"; DestDir: "{app}"; Excludes: "unins*"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#MyAppExeName}"
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#MyAppExeName}"

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "启动 {#MyAppName}"; Flags: nowait postinstall skipifsilent
Filename: "{app}\{#MyAppExeName}"; Flags: nowait; Check: IsUpdateInstall

[Code]
function IsUpdateInstall(): Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:UPDATE|0}') = '1');
end;