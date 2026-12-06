param(
  [string]$TargetLike = 'pet-window.html',
  [Parameter(Mandatory = $true)][string]$Out
)

$ErrorActionPreference = "Stop"
$pages = Invoke-RestMethod http://127.0.0.1:9222/json
$page = $pages | Where-Object { $_.url -like "*$TargetLike*" } | Select-Object -First 1
if (-not $page) { throw "target not found: $TargetLike" }

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, $ct).Wait(8000) | Out-Null

$msg = @{ id = 1; method = 'Page.captureScreenshot'; params = @{ format = 'png'; fromSurface = $true } } | ConvertTo-Json -Compress -Depth 8
$bytes = [System.Text.Encoding]::UTF8.GetBytes($msg)
$ws.SendAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$bytes)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait(5000) | Out-Null

$buf = New-Object byte[] 1048576
$outMsg = New-Object System.IO.MemoryStream
while ($true) {
  $seg = New-Object System.ArraySegment[byte] -ArgumentList @(,$buf)
  $task = $ws.ReceiveAsync($seg, $ct)
  if (-not $task.Wait(15000)) { throw "timeout waiting for screenshot" }
  $res = $task.Result
  if ($res.Count -gt 0) { $outMsg.Write($buf, 0, $res.Count) }
  if ($res.EndOfMessage) { break }
}
$ws.Dispose()
$json = [System.Text.Encoding]::UTF8.GetString($outMsg.ToArray()) | ConvertFrom-Json
if (-not $json.result.data) { throw "no screenshot data: $($json | ConvertTo-Json -Depth 5 -Compress)" }
[System.IO.File]::WriteAllBytes($Out, [Convert]::FromBase64String($json.result.data))
"wrote $Out"