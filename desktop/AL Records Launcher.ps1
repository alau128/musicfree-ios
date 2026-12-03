$base = "C:\MusicFree\desktop\portable"
$node = "C:\Program Files\nodejs\node.exe"
$exe = Join-Path $base "electron.exe"
$app = Join-Path $base "app"
$profile = Join-Path $base "userdata"

$healthy = $false
try {
    $h = Invoke-RestMethod "http://127.0.0.1:41234/api/health" -TimeoutSec 1
    $healthy = [bool]$h.ok
} catch {}

if (-not $healthy) {
    Start-Process -WindowStyle Hidden -FilePath $node -ArgumentList "server.js" -WorkingDirectory (Join-Path $app "server")
    for ($i = 0; $i -lt 12 -and -not $healthy; $i++) {
        Start-Sleep -Milliseconds 300
        try {
            $h = Invoke-RestMethod "http://127.0.0.1:41234/api/health" -TimeoutSec 1
            $healthy = [bool]$h.ok
        } catch {}
    }
}

$existing = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq "AL Records" } | Select-Object -First 1
if ($existing) {
    $shell = New-Object -ComObject WScript.Shell
    [void]$shell.AppActivate($existing.Id)
} else {
    # --no-sandbox MUST be on the command line: appending it from main.js is
    # too late on this machine and Electron aborts with 0x80000003.
    Start-Process -FilePath $exe -ArgumentList $app, ("--user-data-dir=" + $profile), "--no-sandbox" -WorkingDirectory $base
}