param(
    [string]$OutDir = "D:\AL Music"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = "D:\ALRecords-Dev\target-104\release\al-records.exe"
$server = Join-Path $root "src-tauri\server"
$node = Join-Path $root "src-tauri\node"

if (-not (Test-Path $exe)) { throw "Release exe not found: $exe" }
if (-not (Test-Path $server)) { throw "Prepared server not found. Run prepare-tauri.ps1." }
if (-not (Test-Path (Join-Path $node "node.exe"))) { throw "Bundled node.exe not found." }

New-Item -ItemType Directory -Force $OutDir | Out-Null
Copy-Item $exe (Join-Path $OutDir "AL Music.exe") -Force
New-Item -ItemType Directory -Force (Join-Path $OutDir "server"), (Join-Path $OutDir "node") | Out-Null
Get-ChildItem $server -Force | ForEach-Object { Copy-Item $_.FullName -Destination (Join-Path $OutDir "server") -Recurse -Force }
Copy-Item (Join-Path $node "node.exe") (Join-Path $OutDir "node\node.exe") -Force

# Some Tauri builds resolve resources under .\resources; keep a fallback layout only if needed.
$size = (Get-ChildItem $OutDir -Recurse -File | Measure-Object Length -Sum).Sum
"Assembled: $OutDir"
"Total: {0:N1} MB" -f ($size / 1MB)
Get-ChildItem $OutDir | Select-Object Name, Length | Format-Table -AutoSize