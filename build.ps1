# Tests, publishes and packs OpenIFC. Output: dist\OpenIFC-Setup-<version>.exe
# Needs node, the .NET 8 SDK and Inno Setup 6 or 7. The version is in src\OpenIFC\OpenIFC.csproj.
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$proj = Join-Path $root "src\OpenIFC\OpenIFC.csproj"
$publish = Join-Path $root "publish"
$version = ([xml](Get-Content $proj)).Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1

node --test (Join-Path $root "tests\ifc.test.mjs")
if ($LASTEXITCODE -ne 0) { throw "tests failed" }

if (Test-Path $publish) { Remove-Item $publish -Recurse -Force }
dotnet publish $proj -c Release -r win-x64 --self-contained false -o $publish -nologo -v q
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed" }
Get-ChildItem $publish -Include *.pdb, Microsoft.Web.WebView2.*.xml, Microsoft.Web.WebView2.WinForms.dll -Recurse | Remove-Item # not needed at run time

$iscc = foreach ($n in 7, 6) { foreach ($d in $env:ProgramFiles, ${env:ProgramFiles(x86)}, "$env:LOCALAPPDATA\Programs") { "$d\Inno Setup $n\ISCC.exe" } }
$iscc = $iscc | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw "Inno Setup 6 or 7 not found (winget install JRSoftware.InnoSetup)." }
& $iscc "/DAppVersion=$version" "/DPublishDir=$publish" (Join-Path $root "installer\OpenIFC.iss") /Q
if ($LASTEXITCODE -ne 0) { throw "ISCC failed" }

$setup = Join-Path $root "dist\OpenIFC-Setup-$version.exe"
Write-Host "Done: $setup ($([math]::Round((Get-Item $setup).Length / 1MB, 1)) MB)" -ForegroundColor Green
