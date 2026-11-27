# 手绘 chibi 猫 SVG -> 品红底渲染 -> 抠成透明 cat.png
# 用法: powershell -ExecutionPolicy Bypass -File tools\make-cat.ps1
$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$out = Join-Path $proj 'assets'
$tmp = Join-Path $env:TEMP 'meow_export'
New-Item -ItemType Directory -Force $tmp | Out-Null

$svg = @'
<g stroke="#7A5C48" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
  <!-- 尾巴（身后，翘起） -->
  <path d="M84 96 C112 92 120 66 106 46 C102 40 93 42 97 51 C107 66 101 84 82 88 Z" fill="#F5BE8B"/>
  <path d="M104 60 l-11 4 M108 73 l-12 2" stroke="#E09A55" stroke-width="3" fill="none"/>

  <!-- 身体（胖乎乎） -->
  <path d="M60 74 C38 74 26 88 26 104 C26 122 40 130 60 130 C80 130 94 122 94 104 C94 88 82 74 60 74 Z" fill="#FFF8F0"/>
  <path d="M31 92 C28 102 30 112 37 119 C35 105 37 96 41 90 Z" fill="#F5BE8B" stroke="none"/>
  <path d="M89 92 C92 102 90 112 83 119 C85 105 83 96 79 90 Z" fill="#F5BE8B" stroke="none"/>

  <!-- 头（大圆） -->
  <circle cx="60" cy="48" r="34" fill="#FFF8F0"/>
  <path d="M27 42 C31 22 44 12 60 12 C76 12 89 22 93 42 C80 34 40 34 27 42 Z" fill="#F5BE8B"/>
  <path d="M48 16 l-2 12 M60 14 l0 13 M72 16 l2 12" stroke="#E09A55" stroke-width="3" fill="none"/>

  <!-- 耳朵 -->
  <path d="M31 27 L24 6 L45 16 Z" fill="#F5BE8B"/>
  <path d="M32 23 L29 12 L40 18 Z" fill="#F8CFC4" stroke="none"/>
  <path d="M89 27 L96 6 L75 16 Z" fill="#F5BE8B"/>
  <path d="M88 23 L91 12 L80 18 Z" fill="#F8CFC4" stroke="none"/>

  <!-- 大眼睛 -->
  <circle cx="46" cy="52" r="7" fill="#46362C"/>
  <circle cx="43.5" cy="49.5" r="2.2" fill="#FFFFFF" stroke="none"/>
  <circle cx="48.5" cy="55" r="1" fill="#FFFFFF" stroke="none" opacity=".8"/>
  <circle cx="74" cy="52" r="7" fill="#46362C"/>
  <circle cx="71.5" cy="49.5" r="2.2" fill="#FFFFFF" stroke="none"/>
  <circle cx="76.5" cy="55" r="1" fill="#FFFFFF" stroke="none" opacity=".8"/>

  <!-- 鼻子 + 小嘴 -->
  <path d="M57 62 h6 l-3 4 Z" fill="#F0938A" stroke="none"/>
  <path d="M60 66 q-3 3 -6 0 M60 66 q3 3 6 0" stroke-width="1.6" fill="none"/>

  <!-- 腮红 -->
  <ellipse cx="36" cy="63" rx="4.5" ry="2.5" fill="#F6B3A6" stroke="none" opacity=".7"/>
  <ellipse cx="84" cy="63" rx="4.5" ry="2.5" fill="#F6B3A6" stroke="none" opacity=".7"/>

  <!-- 前爪 -->
  <ellipse cx="46" cy="127" rx="9" ry="6" fill="#FFF8F0"/>
  <ellipse cx="74" cy="127" rx="9" ry="6" fill="#FFF8F0"/>
  <path d="M43 124 v5 M47 124 v5 M71 124 v5 M75 124 v5" stroke-width="1.2" fill="none"/>
</g>
'@

@"
<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#FF00FF}</style>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140" width="600" height="700">$svg</svg>
"@ | Set-Content (Join-Path $tmp 'cat2.html') -Encoding UTF8

$edge = @(
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
$catHtml = (Join-Path $tmp 'cat2.html').Replace('\', '/')

$ErrorActionPreference = 'Continue'
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 `
  --screenshot="$out\cat_raw.png" --window-size=600,700 "file:///$catHtml" 2>&1 | Out-Null
$ErrorActionPreference = 'Stop'
if (-not (Test-Path "$out\cat_raw.png")) { throw '截图失败' }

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
Write-Host "OK cat.png $((Get-Item "$out\cat.png").Length) bytes"
