$ErrorActionPreference = "Stop"
$toolRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$appRoot = Join-Path $toolRoot "tauri"
$vcvars = "D:\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if (-not (Test-Path $vcvars)) { throw "vcvars64.bat not found: $vcvars" }

$env:PATH = "C:\Program Files (x86)\Microsoft Visual Studio\Installer;" + $env:PATH
$envLines = cmd /c "`"$vcvars`" >nul && set"
foreach ($line in $envLines) {
    if ($line -match '^([^=]+)=(.*)$') { Set-Item -Path ("Env:" + $matches[1]) -Value $matches[2] }
}
$env:CARGO_HOME = "D:\Rust\cargo"
$env:RUSTUP_HOME = "D:\Rust\rustup"
$env:CARGO_TARGET_DIR = "D:\ALRecords-Dev\license-desk-target"
$env:PATH = "D:\Rust\cargo\bin;" + $env:PATH

Set-Location $appRoot
& "C:\MusicFree\desktop\node_modules\.bin\tauri.cmd" build --no-bundle
if ($LASTEXITCODE -ne 0) { throw "Tauri build failed with exit code $LASTEXITCODE" }

$exe = Join-Path $env:CARGO_TARGET_DIR "release\al-license-desk.exe"
if (-not (Test-Path $exe)) { throw "Built exe not found: $exe" }
Copy-Item $exe (Join-Path $toolRoot "AL License Desk.exe") -Force
"Built: " + (Join-Path $toolRoot "AL License Desk.exe")