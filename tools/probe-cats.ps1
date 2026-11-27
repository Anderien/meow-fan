$ErrorActionPreference = 'Stop'
$proj = Split-Path $PSScriptRoot -Parent
$sheetPath = Join-Path $PSScriptRoot 'ref\cats-new.png'
Add-Type -AssemblyName System.Drawing
$cs = Get-Content (Join-Path $PSScriptRoot 'make-cats2.ps1') -Raw
# 只借用其中的 C#：截取 here-string 部分
$i1 = $cs.IndexOf("`$cs = @'")
$i2 = $cs.IndexOf("`n'@")
$code = $cs.Substring($i1 + 8, $i2 - $i1 - 8)
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

# 通过反射调用私有静态成员太绕，这里直接重跑一次 Run 之前的步骤不可行；
# 改用最简单的方式：重新实现 ComputeMask 的等效检查不可行。
# 直接调 [CatFactory2] 没有导出中间产物 —— 所以这个探针改为：
# 用反射调用 CatFactory2 的私有静态字段/方法不可行。
# 改为：跑一遍完整 Run 到一个临时目录，然后检查输出。
$temp = Join-Path $env:TEMP 'catprobe'
New-Item -ItemType Directory -Force $temp | Out-Null
[CatFactory2]::Run($sheetPath, $temp)
Get-ChildItem $temp | Select-Object Name,Length | Format-Table -AutoSize
