# 生成 tools\scene-src.html：从原型场景 SVG 派生
# 1) 去掉猫（猫单独导出） 2) 删掉备餐台上的粉色厨师机 3) 原位画一台复古电话 4) 墙上加一本挂历
# 之后可手工微调 tools\scene-src.html，再跑 export-scene.ps1 重新出图
$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$src  = 'D:\codehub\opencode skill\喵来了饭\docs\concepts\prototype.html'

$lines = Get-Content $src -Encoding UTF8
# 原型中猫 <g id="catMover"> 占 901..979 行（1-based），与 export-scene.ps1 同一套坐标
$sceneLines = $lines[0..899] + $lines[979..($lines.Count - 1)]
$text = $sceneLines -join "`n"

# --- 删厨师机（5 个部件）---
$mixer = @(
  '<path d="M166 452v-24q0-9 11-9h16q11 0 11 9v24z" fill="#F3B9AE" stroke-width="2"/>',
  '<path d="M166 428q-6-2-6-8h52" fill="none" stroke-width="2"/>',
  '<circle cx="190" cy="424" r="2.8" fill="#8A6A4E" stroke="none"/>',
  '<path d="M172 452h28l-3-14h-22z" fill="#D9DEE0" stroke-width="1.8"/>',
  '<ellipse cx="186" cy="438" rx="14" ry="3.5" fill="#EFF2F2" stroke-width="1.4"/>'
)
foreach ($r in $mixer) {
  if ($text.IndexOf($r) -lt 0) { throw "找不到厨师机部件: $r" }
}

# 电话放在厨师机原位（备餐台 x150-232 台面 y452 上）
$phone = @'
<path d="M158 452 L158 432 Q158 423 167 423 L195 423 Q204 423 204 432 L204 452 Z" fill="#F3B9AE" stroke-width="1.8"/>
      <circle cx="164" cy="419" r="7" fill="#E8A9A0" stroke-width="1.6"/>
      <circle cx="198" cy="419" r="7" fill="#E8A9A0" stroke-width="1.6"/>
      <path d="M164 415 Q181 404 198 415 L198 422 Q181 414 164 422 Z" fill="#E8A9A0" stroke-width="1.6"/>
      <circle cx="181" cy="438" r="9" fill="#FFFDF6" stroke-width="1.6"/>
      <circle cx="177" cy="435" r="1.4" fill="#8A6A4E" stroke="none"/>
      <circle cx="185" cy="435" r="1.4" fill="#8A6A4E" stroke="none"/>
      <circle cx="177" cy="441" r="1.4" fill="#8A6A4E" stroke="none"/>
      <circle cx="185" cy="441" r="1.4" fill="#8A6A4E" stroke="none"/>
      <path d="M158 442 q-9 3 -7 10" fill="none" stroke-width="1.6"/>
'@

$text = $text.Replace($mixer[0], $phone.TrimEnd())
foreach ($r in ($mixer | Select-Object -Skip 1)) { $text = $text.Replace($r, '') }

# --- 墙上加挂历（电话上方，y326-386）---
$calendar = @'
<rect x="156" y="326" width="44" height="60" rx="3" fill="#FFFDF6" stroke-width="1.8"/>
      <rect x="156" y="326" width="44" height="14" rx="3" fill="#E8A9A0" stroke-width="1.6"/>
      <circle cx="165" cy="326" r="2.6" fill="#C98A80" stroke-width="1.2"/>
      <circle cx="191" cy="326" r="2.6" fill="#C98A80" stroke-width="1.2"/>
      <path d="M162 352 h32 M162 360 h24 M162 368 h28" stroke="#C9B391" stroke-width="1.8" fill="none"/>
      <path d="M178 381 c-5-4-8-6-8-9 a4 4 0 0 1 8-2 4 4 0 0 1 8 2 c0 3-3 5-8 9z" fill="#E88F86" stroke-width="1.2"/>
'@

$anchor = '<rect x="0" y="0" width="390" height="560" fill="url(#sun)" stroke="none"/>'
if ($text.IndexOf($anchor) -lt 0) { throw '找不到阳光叠层锚点' }
$text = $text.Replace($anchor, $calendar.TrimEnd() + "`n  " + $anchor)

# --- 写出 scene-src.html（供 export-scene.ps1 提取 <svg>）---
$html = "<!DOCTYPE html>`n<!-- 场景源文件：由 patch-scene.ps1 从原型派生，可手工微调 -->`n$text"
[IO.File]::WriteAllText((Join-Path $proj 'tools\scene-src.html'), $html, (New-Object Text.UTF8Encoding $true))
Write-Host 'OK tools/scene-src.html'
