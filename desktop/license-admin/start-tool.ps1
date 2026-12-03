$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$node = "C:\Program Files\nodejs\node.exe"
if (-not (Test-Path $node)) {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $node = $cmd.Source }
}
if (-not $node -or -not (Test-Path $node)) {
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show("未找到 Node.js，无法启动激活码工具。", "AL Records") | Out-Null
    exit 1
}

$healthy = $false
try {
    $h = Invoke-RestMethod "http://127.0.0.1:41300/api/health" -TimeoutSec 1
    $healthy = [bool]$h.ok
} catch {}

if (-not $healthy) {
    Start-Process -WindowStyle Hidden -FilePath $node -ArgumentList "tool-server.js" -WorkingDirectory $root
    for ($i = 0; $i -lt 16 -and -not $healthy; $i++) {
        Start-Sleep -Milliseconds 250
        try {
            $h = Invoke-RestMethod "http://127.0.0.1:41300/api/health" -TimeoutSec 1
            $healthy = [bool]$h.ok
        } catch {}
    }
}

$url = "http://127.0.0.1:41300"
$desk = Join-Path $root "AL License Desk.exe"
$electron = "C:\MusicFree\desktop\node_modules\electron\dist\electron.exe"
$electronApp = Join-Path $root "electron-app"
$existing = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match '激活码生成器' } | Select-Object -First 1
if ($existing) {
    $shell = New-Object -ComObject WScript.Shell
    [void]$shell.AppActivate($existing.Id)
} elseif (Test-Path $electron) {
    $profile = Join-Path $root "electron-profile"
    Start-Process -FilePath $electron -ArgumentList $electronApp, "--no-sandbox", ("--user-data-dir=" + $profile) -WorkingDirectory $root
} elseif (Test-Path $desk) {
    Start-Process -FilePath $desk -WorkingDirectory $root
} else {
    $edge = Join-Path ${env:ProgramFiles(x86)} "Microsoft\Edge\Application\msedge.exe"
    if (Test-Path $edge) {
        Start-Process -FilePath $edge -ArgumentList "--app=$url", "--window-size=920,860"
    } else {
        Start-Process $url
    }
}