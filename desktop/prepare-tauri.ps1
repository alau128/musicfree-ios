$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$serverSrc = Join-Path $root "server"
$serverDst = Join-Path $root "src-tauri\server"
$nodeSrc = "C:\Program Files\nodejs\node.exe"
$nodeDstDir = Join-Path $root "src-tauri\node"
$iconSrc = Join-Path $root "assets\app.ico"
$iconDst = Join-Path $root "src-tauri\icons\icon.ico"

if (-not (Test-Path $nodeSrc)) { throw "System node.exe not found at $nodeSrc" }
if (-not (Test-Path $serverSrc)) { throw "Server directory not found at $serverSrc" }

Remove-Item -Recurse -Force $serverDst -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $serverDst, $nodeDstDir, (Split-Path -Parent $iconDst) | Out-Null

# Copy the server without runtime data (cookies / audio cache must never be bundled).
Get-ChildItem $serverSrc -Force | Where-Object { $_.Name -ne ".data" } | ForEach-Object {
    Copy-Item $_.FullName -Destination $serverDst -Recurse -Force
}

Copy-Item $nodeSrc (Join-Path $nodeDstDir "node.exe") -Force
Copy-Item $iconSrc $iconDst -Force

$serverSize = (Get-ChildItem $serverDst -Recurse -File | Measure-Object Length -Sum).Sum
$nodeSize = (Get-Item (Join-Path $nodeDstDir "node.exe")).Length
"Prepared Tauri resources:"
"  server: {0:N1} MB" -f ($serverSize / 1MB)
"  node:   {0:N1} MB" -f ($nodeSize / 1MB)
"  icon:   $iconDst"