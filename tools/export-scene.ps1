# 从原型 HTML 导出 assets/scene.png（无猫）与 assets/cat.png（品红底抠透明）
# 用法: powershell -ExecutionPolicy Bypass -File tools\export-scene.ps1
$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$src  = 'D:\codehub\opencode skill\喵来了饭\docs\concepts\prototype.html'
$out  = Join-Path $proj 'assets'
New-Item -ItemType Directory -Force $out | Out-Null

$lines = Get-Content $src -Encoding UTF8
# 原型中猫 <g id="catMover"> 占 901..979 行（1-based）
$catText = ($lines[900..978] -join "`n")

# 场景优先用项目内派生源（patch-scene.ps1 生成，可手工微调），没有才回退原型
$sceneSrc = Join-Path $proj 'tools\scene-src.html'
if (Test-Path $sceneSrc) {
  $sceneText = [IO.File]::ReadAllText($sceneSrc, [Text.Encoding]::UTF8)
} else {
  $sceneLines = $lines[0..899] + $lines[979..($lines.Count - 1)]
  $sceneText  = ($sceneLines -join "`n")
}

if ($sceneText -notmatch '<svg class="scene"[\s\S]*?</svg>') { throw '未找到场景 SVG' }
$svg = $Matches[0] -replace 'class="scene"', 'class="scene" width="780" height="1600"'

$tmp = Join-Path $env:TEMP 'meow_export'
New-Item -ItemType Directory -Force $tmp | Out-Null

@(@"
<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;padding:0}svg{display:block}</style>
$svg
"@ | Set-Content (Join-Path $tmp 'scene.html') -Encoding UTF8

@"
<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#FF00FF}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="155 595 120 140" width="600" height="700">$catText</svg>
"@ | Set-Content (Join-Path $tmp 'cat.html') -Encoding UTF8) | Out-Null

$edge = @(
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw '没有找到 Edge，请手动从原型导出两张图放到 assets/' }

$sceneHtml = (Join-Path $tmp 'scene.html').Replace('\', '/')
$catHtml   = (Join-Path $tmp 'cat.html').Replace('\', '/')

$ErrorActionPreference = 'Continue'
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
  --screenshot="$out\scene.png" --window-size=780,1600 "file:///$sceneHtml" 2>&1 | Out-Null
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
  --screenshot="$out\cat_raw.png" --window-size=600,700 "file:///$catHtml" 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
if (-not (Test-Path "$out\scene.png")) { throw '截图失败' }

# 品红抠图
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap "$out\cat_raw.png"
$cat = New-Object System.Drawing.Bitmap($bmp.Width, $bmp.Height,
  [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
for ($y = 0; $y -lt $bmp.Height; $y++) {
  for ($x = 0; $x -lt $bmp.Width; $x++) {
    $c = $bmp.GetPixel($x, $y)
    if ($c.R -gt 170 -and $c.B -gt 170 -and $c.G -lt 130) { $cat.SetPixel($x, $y, [System.Drawing.Color]::Transparent) }
    else { $cat.SetPixel($x, $y, $c) }
  }
}
$cat.Save("$out\cat.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose(); $cat.Dispose()
Remove-Item "$out\cat_raw.png"

# 顺手从场景图裁出冰箱门（开门动画用）：场景坐标 x22-146, y250-548 → 2x
Add-Type -AssemblyName System.Drawing
$scene = [System.Drawing.Bitmap]::FromFile("$out\scene.png")
$rect = New-Object System.Drawing.Rectangle(44, 500, 248, 596)
$door = $scene.Clone($rect, $scene.PixelFormat)
$door.Save("$out\fridge-door.png", [System.Drawing.Imaging.ImageFormat]::Png)
$scene.Dispose(); $door.Dispose()

Write-Host "OK scene.png $((Get-Item "$out\scene.png").Length) bytes, cat.png $((Get-Item "$out\cat.png").Length) bytes"
