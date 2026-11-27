# 把素材图处理成 780x1600 场景图：去白边 -> 裁 390:800 -> 缩放 -> scene.png（另出一张网格标注图定位用）
# 用法: powershell -ExecutionPolicy Bypass -File tools\make-scene.ps1 [源图路径]
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$proj = Split-Path $PSScriptRoot -Parent
$srcPath = if ($args.Count -gt 0) { $args[0] } else { 'D:\codehub\sucai\冰箱风格.jpg' }
$out = Join-Path $proj 'assets'

$src = [System.Drawing.Bitmap]::FromFile($srcPath)

# 1) 自动去白边：找非近白像素的包围盒
$minX = $src.Width; $minY = $src.Height; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $src.Height; $y += 2) {
  for ($x = 0; $x -lt $src.Width; $x += 2) {
    $c = $src.GetPixel($x, $y)
    if ($c.R -lt 242 -or $c.G -lt 242 -or $c.B -lt 242) {
      if ($x -lt $minX) { $minX = $x }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}
$cx = $maxX - $minX + 1; $cy = $maxY - $minY + 1
Write-Host "内容区: x$minX..$maxX y$minY..$maxY ($cx x $cy)"

# 2) 裁到 390:800 (0.4875)，以内容区为中心取窗
$ratio = 390 / 800.0
if ($cx / [double]$cy -gt $ratio) {
  $cw = [int][Math]::Round($cy * $ratio); $ch = $cy
  $offX = [int](($cx - $cw) / 2); $offY = 0
} else {
  $cw = $cx; $ch = [int][Math]::Round($cx / $ratio)
  $offX = 0; $offY = [int](($cy - $ch) / 2)
}
$cropRect = New-Object System.Drawing.Rectangle(($minX + $offX), ($minY + $offY), $cw, $ch)
$cropped = $src.Clone($cropRect, $src.PixelFormat)

# 3) 放大到 780x1600
$scaled = New-Object System.Drawing.Bitmap(780, 1600)
$g = [System.Drawing.Graphics]::FromImage($scaled)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($cropped, 0, 0, 780, 1600)
$g.Dispose()
$scaled.Save("$out\scene.png", [System.Drawing.Imaging.ImageFormat]::Png)

# 4) 网格标注图（每 10% 一条线 + 刻度文字）
$grid = ($scaled.Clone() -as [System.Drawing.Bitmap])
$g2 = [System.Drawing.Graphics]::FromImage($grid)
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 60, 40, 120), 2)
$font = New-Object System.Drawing.Font('Arial', 22, [System.Drawing.FontStyle]::Bold)
$brush = [System.Drawing.Brushes]::DarkBlue
for ($i = 1; $i -lt 10; $i++) {
  $gx = [int](78 * $i); $gy = [int](160 * $i)
  $g2.DrawLine($pen, $gx, 0, $gx, 1600)
  $g2.DrawLine($pen, 0, $gy, 780, $gy)
  $g2.DrawString("$i", $font, $brush, ($gx + 3), 3)
  $g2.DrawString("$i", $font, $brush, 3, ($gy + 3))
}
$g2.Dispose()
$grid.Save("$out\scene_grid.png", [System.Drawing.Imaging.ImageFormat]::Png)

$src.Dispose(); $cropped.Dispose(); $scaled.Dispose(); $grid.Dispose()
Write-Host "OK scene.png + scene_grid.png"
