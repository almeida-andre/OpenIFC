; Inno Setup script for OpenIFC. Built by build.ps1, which publishes the app first and passes the version in.
; Installs per user (no admin rights) under %LOCALAPPDATA%\Programs\OpenIFC.
; It adds OpenIFC to "Open with" for .ifc and does not take the place of the program that opens them today.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef PublishDir
  #define PublishDir "..\publish"
#endif
#define AppName "OpenIFC"
#define AppExe "OpenIFC.exe"

[Setup]
AppId={{3C0B7E52-9A41-4F0D-8E57-6B1D2A94C8F3}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher=GRID
DefaultDirName={localappdata}\Programs\{#AppName}
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename={#AppName}-Setup-{#AppVersion}
SetupIconFile=..\src\OpenIFC\app.ico
UninstallDisplayIcon={app}\{#AppExe}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=auto
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no
ChangesAssociations=yes
MinVersion=10.0

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[CustomMessages]
en.FileType=IFC model
pt.FileType=Modelo IFC
en.About=IFC viewer
pt.About=Visualizador de IFC
en.NeedsDotNet=OpenIFC needs the Microsoft .NET 8 Desktop Runtime, which is not installed.%n%nOpen the download page now? Install the runtime and run this setup again.
pt.NeedsDotNet=O OpenIFC precisa do .NET 8 Desktop Runtime, da Microsoft, que não está instalado.%n%nAbrir a página de download agora? Instale o runtime e rode este instalador de novo.

[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"

[Registry]
Root: HKCU; Subkey: "Software\Classes\OpenIFC.ifc"; ValueType: string; ValueData: "{cm:FileType}"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\OpenIFC.ifc\DefaultIcon"; ValueType: string; ValueData: "{app}\{#AppExe},0"
Root: HKCU; Subkey: "Software\Classes\OpenIFC.ifc\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""
Root: HKCU; Subkey: "Software\Classes\.ifc\OpenWithProgids"; ValueType: string; ValueName: "OpenIFC.ifc"; ValueData: ""; Flags: uninsdeletevalue
; lists it in Settings > Default apps
Root: HKCU; Subkey: "Software\OpenIFC\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "{#AppName}"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\OpenIFC\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "{cm:About}"
Root: HKCU; Subkey: "Software\OpenIFC\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ifc"; ValueData: "OpenIFC.ifc"
Root: HKCU; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "OpenIFC"; ValueData: "Software\OpenIFC\Capabilities"; Flags: uninsdeletevalue

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; converted copies and settings; the .ifc files are never touched
Type: filesandordirs; Name: "{localappdata}\OpenIFC"

[Code]
// Installed versions of the .NET 8 Desktop Runtime are value names under this key; HKLM and HKLM32 both reach it from this 32-bit setup.
function HasDotNet8(RootKey: Integer): Boolean;
var
  Names: TArrayOfString;
  I: Integer;
begin
  Result := False;
  if RegGetValueNames(RootKey, 'SOFTWARE\dotnet\Setup\InstalledVersions\x64\sharedfx\Microsoft.WindowsDesktop.App', Names) then
    for I := 0 to GetArrayLength(Names) - 1 do
      if Copy(Names[I], 1, 2) = '8.' then Result := True;
end;

function InitializeSetup(): Boolean;
var
  ErrorCode: Integer;
begin
  Result := HasDotNet8(HKLM) or HasDotNet8(HKLM32) or HasDotNet8(HKLM64);
  if not Result then
    if MsgBox(CustomMessage('NeedsDotNet'), mbConfirmation, MB_YESNO) = IDYES then
      ShellExec('open', 'https://dotnet.microsoft.com/download/dotnet/8.0', '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);
end;
