param(
    [Parameter(Mandatory = $true)][string]$Version,
    [Parameter(Mandatory = $true)][string[]]$ChangeLog,
    [string]$SetupPath = "D:\ALRecords-Dev\dist\ALMusic-Setup-$Version.exe",
    [string]$OutPath = "D:\ALRecords-Dev\dist\version.json",
    [string]$RepoId = "again121212/almusic-desktop-builds"
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $SetupPath)) { throw "Setup not found: $SetupPath" }
$item = Get-Item $SetupPath
$hash = (Get-FileHash $item.FullName -Algorithm SHA256).Hash.ToLower()
$manifest = [ordered]@{
    version     = $Version
    changeLog   = @($ChangeLog)
    download    = @("https://modelscope.cn/models/$RepoId/resolve/master/$($item.Name)")
    sha256      = $hash
    sizeBytes   = $item.Length
    publishedAt = (Get-Date -Format "yyyy-MM-dd")
}
$json = $manifest | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($OutPath, $json + "`n", (New-Object System.Text.UTF8Encoding($false)))
"Manifest written: $OutPath"
"  version:  $Version"
"  size:     $($item.Length) bytes"
"  sha256:   $hash"
"  download: $($manifest.download[0])"