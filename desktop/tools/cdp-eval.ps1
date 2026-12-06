param(
  [Parameter(Mandatory = $true)][string]$Expression,
  [string]$TargetLike = 'record-store.html'
)

$ErrorActionPreference = "Stop"
$pages = Invoke-RestMethod http://127.0.0.1:9222/json
$page = $pages | Where-Object { $_.url -like "*$TargetLike*" } | Select-Object -First 1
if (-not $page) { throw "target not found: $TargetLike" }

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, $ct).Wait(8000) | Out-Null
if ($ws.State -ne [System.Net.WebSockets.WebSocketState]::Open) { throw "websocket not open" }

$msg = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $Expression; awaitPromise = $true; returnByValue = $true } } | ConvertTo-Json -Compress -Depth 8
$bytes = [System.Text.Encoding]::UTF8.GetBytes($msg)
$ws.SendAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$bytes)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait(5000) | Out-Null

$buf = New-Object byte[] 131072
$outMsg = New-Object System.IO.MemoryStream
$cts = New-Object System.Threading.CancellationTokenSource 10000
try {
  while ($true) {
    $seg = New-Object System.ArraySegment[byte] -ArgumentList @(,$buf)
    $task = $ws.ReceiveAsync($seg, $cts.Token)
    if (-not $task.Wait(10000)) { break }
    $res = $task.Result
    if ($res.Count -gt 0) { $outMsg.Write($buf, 0, $res.Count) }
    if ($res.EndOfMessage) { break }
  }
} catch { }
$text = [System.Text.Encoding]::UTF8.GetString($outMsg.ToArray())
$ws.Dispose()
$text