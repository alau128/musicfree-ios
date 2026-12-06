param(
  [string]$Frames = "C:\MusicFree\desktop\tmp-dance",
  [string]$Out = "C:\MusicFree\desktop\docs\pet-dance-1.0.3.gif",
  [int]$Delay = 9
)
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"

$w = 340; $h = 471
$bg = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bg)
$rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
$grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect,
  [System.Drawing.Color]::FromArgb(255, 30, 42, 64),
  [System.Drawing.Color]::FromArgb(255, 14, 19, 30), 140)
$blend = New-Object System.Drawing.Drawing2D.ColorBlend 3
$blend.Colors = @([System.Drawing.Color]::FromArgb(255,26,36,56), [System.Drawing.Color]::FromArgb(255,13,18,28), [System.Drawing.Color]::FromArgb(255,36,26,48))
$blend.Positions = @(0.0, 0.58, 1.0)
$grad.InterpolationColors = $blend
$g.FillRectangle($grad, $rect)

function Add-Glow($g, $cx, $cy, $rx, $ry, $color) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddEllipse($cx - $rx, $cy - $ry, $rx * 2, $ry * 2)
  $pgb = New-Object System.Drawing.Drawing2D.PathGradientBrush $p
  $pgb.CenterColor = $color
  $pgb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
  $g.FillPath($pgb, $p)
  $pgb.Dispose(); $p.Dispose()
}
Add-Glow $g 70 60 230 170 ([System.Drawing.Color]::FromArgb(60, 90, 140, 220))
Add-Glow $g 290 400 210 150 ([System.Drawing.Color]::FromArgb(46, 150, 90, 200))
$g.Dispose()

$files = Get-ChildItem (Join-Path $Frames "*.png") | Sort-Object Name
if (-not $files.Count) { throw "no frames" }
$outFrames = @()
foreach ($f in $files) {
  $src = [System.Drawing.Bitmap]::FromFile($f.FullName)
  $canvas = New-Object System.Drawing.Bitmap $w, $h
  $cg = [System.Drawing.Graphics]::FromImage($canvas)
  $cg.DrawImage($bg, 0, 0)
  $cg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $cg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $cg.DrawImage($src, 0, 0, $w, $h)
  $cg.Dispose(); $src.Dispose()
  $outFrames += $canvas
}

function New-Tag($id, $val) {
  $p = [System.Runtime.Serialization.FormatterServices]::GetUninitializedObject([System.Drawing.Imaging.PropertyItem])
  $p.Id = $id; $p.Type = 4; $p.Len = 4
  $p.Value = [System.BitConverter]::GetBytes([int]$val)
  return $p
}
for ($i = 0; $i -lt $outFrames.Count; $i++) {
  $outFrames[$i].SetPropertyItem((New-Tag 0x5100 $Delay))
  if ($i -eq 0) { $outFrames[$i].SetPropertyItem((New-Tag 0x5101 0)) }
}

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/gif' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::SaveFlag, [long][System.Drawing.Imaging.EncoderValue]::MultiFrame)
$fs = [System.IO.File]::Open($Out, [System.IO.FileMode]::Create)
$outFrames[0].Save($fs, $codec, $ep)
for ($i = 1; $i -lt $outFrames.Count; $i++) {
  $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::SaveFlag, [long][System.Drawing.Imaging.EncoderValue]::FrameDimensionTime)
  $outFrames[0].SaveAdd($outFrames[$i], $ep)
}
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::SaveFlag, [long][System.Drawing.Imaging.EncoderValue]::Flush)
$outFrames[0].SaveAdd($ep)
$fs.Close()
foreach ($f in $outFrames) { $f.Dispose() }
$bg.Dispose()
$check = [System.Drawing.Image]::FromFile($Out)
$dim = New-Object System.Drawing.Imaging.FrameDimension($check.FrameDimensionsList[0])
"GIF: $Out frames=$($check.GetFrameCount($dim)) size=$($check.Width)x$($check.Height) bytes=$((Get-Item $Out).Length)"
$check.Dispose()