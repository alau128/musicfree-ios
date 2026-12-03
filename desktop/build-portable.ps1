# Build a portable AL Records desktop app from the local Electron runtime.
$root = $PSScriptRoot
$dist = Join-Path $root "dist"
$target = Join-Path $dist "AL Records-win32-x64"
$electronDist = Join-Path $root "node_modules\electron\dist"

if (-not (Test-Path $electronDist)) { throw "Electron runtime missing: $electronDist" }
if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory -Force $target | Out-Null

Copy-Item -Path (Join-Path $electronDist "*") -Destination $target -Recurse -Force
Rename-Item (Join-Path $target "electron.exe") "AL Records.exe"

$app = Join-Path $target "resources\app"
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $root "main.js") $app
Copy-Item (Join-Path $root "package.json") $app
Copy-Item (Join-Path $root "previews") $app -Recurse -Force
Copy-Item (Join-Path $root "server") $app -Recurse -Force
Remove-Item -Recurse -Force (Join-Path $app "server\.data") -ErrorAction SilentlyContinue
Remove-Item (Join-Path $app "server\start-server.cmd") -ErrorAction SilentlyContinue
Remove-Item (Join-Path $app "previews\theme-directions.html"),(Join-Path $app "previews\player-variants.html"),(Join-Path $app "previews\player-variants.png") -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Join-Path $app "server\.data") | Out-Null

$readme = @"
AL Records 第一版（0.1.0）
1. 双击 AL Records.exe 启动。
2. SmartScreen 若提示未知发布者，选择 更多信息 -> 仍要运行。
3. 歌单页 -> 网易云账号，扫码登录后可一键导入歌单；导入歌曲为真实音源，音质在设置里调整（默认自动 = 母带优先）。
4. 设置页可查看/清理音频缓存（上限 512MB）。
5. 内置 18 张演示唱片为模拟播放，导入的网易云曲目才走真实音源。
"@
Set-Content -Path (Join-Path $target "README-第一版.txt") -Value $readme -Encoding UTF8

$zip = Join-Path $dist "AL Records-win32-x64.zip"
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($target, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $true)

"Built: $target"
"Zip:   $zip"