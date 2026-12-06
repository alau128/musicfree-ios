param(
    [ValidateSet("check", "dev", "build", "build-nobundle")]
    [string]$Action = "check"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$vcvars = "D:\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if (-not (Test-Path $vcvars)) { throw "vcvars64.bat not found: $vcvars" }

# Import the MSVC environment (link.exe, LIB, INCLUDE) into this process.
$env:PATH = "C:\Program Files (x86)\Microsoft Visual Studio\Installer;" + $env:PATH
$envLines = cmd /c "`"$vcvars`" >nul && set"
foreach ($line in $envLines) {
    if ($line -match '^([^=]+)=(.*)$') {
        Set-Item -Path ("Env:" + $matches[1]) -Value $matches[2]
    }
}

$env:CARGO_HOME = "D:\Rust\cargo"
$env:RUSTUP_HOME = "D:\Rust\rustup"
$env:CARGO_TARGET_DIR = "D:\ALRecords-Dev\target-104"
$env:RUST_BACKTRACE = "1"
$env:PATH = "D:\Rust\cargo\bin;" + $env:PATH

Set-Location $root

switch ($Action) {
    "check" {
        & "D:\Rust\cargo\bin\cargo.exe" check --manifest-path (Join-Path $root "src-tauri\Cargo.toml")
    }
    "dev" {
        & (Join-Path $root "node_modules\.bin\tauri.cmd") dev
    }
    "build" {
        & (Join-Path $root "prepare-tauri.ps1")
        & (Join-Path $root "node_modules\.bin\tauri.cmd") build
    }
    "build-nobundle" {
        & (Join-Path $root "prepare-tauri.ps1")
        & (Join-Path $root "node_modules\.bin\tauri.cmd") build --no-bundle
        if ($LASTEXITCODE -eq 0) { & (Join-Path $root "assemble-tauri.ps1") }
    }
}