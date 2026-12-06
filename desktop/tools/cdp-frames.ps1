param(
  [string]$TargetLike = 'pet-window.html',
  [Parameter(Mandatory = $true)][string]$OutDir,
  [int]$Count = 60,
  [int]$DelayMs = 70
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $OutDir | Out-Null
$pages = Invoke-RestMethod http://127.0.0.1:9222/json
$page = $pages | Where-Object { $_.url -like "*$TargetLike*" } | Select-Object -First 1
if (-not $page) { throw "target not found: $TargetLike" }

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, $ct).Wait(8000) | Out-Null
$buf = New-Object byte[] 1048576

for ($i = 0; $i -lt $Count; $i++) {
  $msg = @{ id = ($i + 1); method = 'Page.captureScreenshot'; params = @{ format = 'png'; fromSurface = $true } } | ConvertTo-Json -Compress -Depth 6
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($msg)
  $ws.SendAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$bytes)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait(4000) | Out-Null
  $outMsg = New-Object System.IO.MemoryStream
  while ($true) {
    $seg = New-Object System.ArraySegment[byte] -ArgumentList @(,$buf)
    $task = $ws.ReceiveAsync($seg, $ct)
    if (-not $task.Wait(8000)) { throw "timeout at frame $i" }
    $res = $task.Result
    if ($res.Count -gt 0) { $outMsg.Write($buf, 0, $res.Count) }
    if ($res.EndOfMessage) { break }
  }
  $json = [System.Text.Encoding]::UTF8.GetString($outMsg.ToArray()) | ConvertFrom-Json
  if ($json.id -ne ($i + 1)) { continue }
  $name = Join-Path $OutDir (("f{0:d2}.png" -f $i))
  [System.IO.File]::WriteAllBytes($name, [Convert]::FromBase64String($json.result.data))
  Start-Sleep -Milliseconds $DelayMs
}
$ws.Dispose()
"captured $Count frames to $OutDir"