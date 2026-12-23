param(
    [switch]$SkipBuild,
    [switch]$SkipInstall
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$version = "1.0.10"
$appDir = "D:\AL Music"
$stage = "D:\ALRecords-Dev\stage\ALMusic"
$dist = "D:\ALRecords-Dev\dist"
$iss = Join-Path $root "installer\ALMusic.iss"
$iscc = "D:\Inno Setup 6\ISCC.exe"

# Close any running copy so the app directory can be replaced.
Get-Process -Name "AL Music", "AL Records" -ErrorAction SilentlyContinue | ForEach-Object {
    $_.CloseMainWindow() | Out-Null
    Start-Sleep -Milliseconds 900
    if (-not $_.HasExited) { Stop-Process -Id $_.Id -Force }
}
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*AL Records*" -or $_.CommandLine -like "*AL Music*"
} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

if (-not $SkipBuild) {
    & (Join-Path $root "build-tauri.ps1") -Action build-nobundle
    if ($LASTEXITCODE -ne 0) { throw "Tauri build failed" }
}

if (-not (Test-Path (Join-Path $appDir "AL Music.exe"))) { throw "Built app not found: $appDir" }
if (-not (Test-Path $iscc)) { throw "Inno Setup compiler not found: $iscc" }

Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $stage, $dist | Out-Null
Get-ChildItem $appDir -Force | Where-Object { $_.Name -notlike "unins*" } | ForEach-Object {
    Copy-Item $_.FullName -Destination $stage -Recurse -Force
}

& $iscc $iss
if ($LASTEXITCODE -ne 0) { throw "Inno Setup compile failed" }

$setup = Join-Path $dist "ALMusic-Setup-$version.exe"
$zip = Join-Path $dist "ALMusic-Portable-$version.zip"
if (-not (Test-Path $setup)) { throw "Installer not produced: $setup" }
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip -CompressionLevel Optimal

$sums = @($setup, $zip) | ForEach-Object {
    $hash = (Get-FileHash $_ -Algorithm SHA256).Hash
    "$hash  $(Split-Path $_ -Leaf)"
}
$sumFile = Join-Path $dist "SHA256SUMS-$version.txt"
$sums | Set-Content -Path $sumFile -Encoding ascii

if (-not $SkipInstall) {
    $listener = Get-NetTCPConnection -LocalPort 41234 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) { Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue }
    Start-Process -FilePath $setup -ArgumentList "/SILENT", "/NORESTART", "/CLOSEAPPLICATIONS" -Wait
    $oldShortcut = Join-Path ([Environment]::GetFolderPath("Desktop")) "AL Records.lnk"
    if (Test-Path $oldShortcut) { Remove-Item $oldShortcut -Force }
}

"Release $version ready:"
Get-ChildItem $dist | Where-Object { $_.Name -match [regex]::Escape($version) } | Select-Object Name, Length, LastWriteTime | Format-Table -AutoSize
Get-Content $sumFile