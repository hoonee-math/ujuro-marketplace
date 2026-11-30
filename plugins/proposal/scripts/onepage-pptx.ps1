<#
원페이지 배치 JSON(onepage-export.mjs 결과)을 원페이지 PPTX 템플릿 위에 편집 가능한 도형으로 그린다.
  pwsh -File onepage-pptx.ps1 -Json <v.json> -Template <template.pptx> -Out <out.pptx> [-Png <render.png>] [-Append]
- 템플릿 원본은 건드리지 않는다. -Out 이 없으면 템플릿을 복사해 만들고, 있으면 -Append 일 때 슬라이드를 뒤에 덧붙인다.
- 템플릿 1번 슬라이드의 헤더·푸터 도형(헤더_제목 등)을 복제해 글만 바꾸고, 본문은 JSON 대로 그린다.
- 카드마다 컴포넌트 이름(본문_카드_…)으로 묶는다. 그린 도형 이름은 ai_ 로 시작한다.
- PowerPoint COM 을 쓴다(Windows). 한 번에 하나만 쓰도록 이름 있는 잠금을 잡는다.
#>
param(
  [Parameter(Mandatory)] [string]$Json,
  [Parameter(Mandatory)] [string]$Template,
  [Parameter(Mandatory)] [string]$Out,
  [string]$Png,
  [switch]$Append
)
$ErrorActionPreference = 'Stop'
$data = Get-Content -Raw -Encoding UTF8 $Json | ConvertFrom-Json

function RGBi([string]$hex) { $h = $hex.TrimStart('#'); [int]('0x' + $h.Substring(0,2)) + 256 * [int]('0x' + $h.Substring(2,2)) + 65536 * [int]('0x' + $h.Substring(4,2)) }
$FONT = 'Arial'; $FONT_KO = '맑은 고딕'

# 글 항목(lines → runs)을 TextFrame 에 쓴다. 같은 블록 안의 줄바꿈은 줄바꿈 문자(세로 탭), 블록이 바뀌면 새 문단.
# 문단마다 줄 간격(정확히)·정렬·왼쪽 들여쓰기를 맞추고, 문단 사이 간격은 화면의 기준선 거리에서 구한다
function Write-Runs($tf, $it, [double]$x0) {
  $runs = New-Object System.Collections.ArrayList; $txt = ''
  $paras = New-Object System.Collections.ArrayList     # 문단: 첫 줄·끝 줄 번호
  for ($i = 0; $i -lt $it.lines.Count; $i++) {
    $pi = if ($it.paras) { $it.paras[$i] } else { $null }
    if ($i -gt 0) {
      $prev = if ($it.paras) { $it.paras[$i-1] } else { $null }
      if ($pi -and $prev -and $pi.blk -ne $prev.blk) { $txt += "`r"; [void]$paras.Add(@{ a = $i; z = $i }) } else { $txt += [char]11; $paras[$paras.Count-1].z = $i }
    } else { [void]$paras.Add(@{ a = 0; z = 0 }) }
    foreach ($r in $it.lines[$i]) { [void]$runs.Add(@{ s = $txt.Length; n = $r.s.Length; r = $r }); $txt += $r.s }
  }
  $tr = $tf.TextRange; $tr.Text = $txt
  $tr.Font.Name = $FONT; $tr.Font.NameFarEast = $FONT_KO
  $pf = $tr.ParagraphFormat; $pf.Bullet.Visible = 0; $pf.SpaceBefore = 0; $pf.SpaceAfter = 0
  $pf.LineRuleWithin = 0; $pf.SpaceWithin = [double]$it.lh
  $pf.Alignment = if ($it.align -eq 'c') { 2 } elseif ($it.align -eq 'r') { 3 } else { 1 }
  foreach ($ru in $runs) {
    if ($ru.n -le 0) { continue }
    $ch = $tr.Characters($ru.s + 1, $ru.n); $r = $ru.r
    $ch.Font.Size = [double]$r.sz; $ch.Font.Bold = [int][bool]$r.b; $ch.Font.Italic = [int][bool]$r.i
    $ch.Font.Color.RGB = (RGBi $r.c)
  }
  if (-not $it.paras) { return }
  $tr2 = $tf.Parent.TextFrame2.TextRange
  for ($k = 0; $k -lt $paras.Count; $k++) {
    $pa = $paras[$k]; $p0 = $it.paras[$pa.a]
    $pp = $tr.Paragraphs($k + 1).ParagraphFormat
    $pp.LineRuleWithin = 0; $pp.SpaceWithin = [double]$p0.lh
    $pp.Alignment = if ($p0.align -eq 'c') { 2 } elseif ($p0.align -eq 'r') { 3 } else { 1 }
    if ($k -gt 0) { $gap = [double]$p0.base - [double]$it.paras[$paras[$k-1].z].base - [double]$p0.lh; $pp.LineRuleBefore = 0; $pp.SpaceBefore = [math]::Max(0, $gap) }
    if ($p0.align -eq 'l') { $ind = [math]::Max(0, [double]$p0.x - $x0); $q = $tr2.Paragraphs($k + 1).ParagraphFormat; $q.FirstLineIndent = 0; $q.LeftIndent = $ind }
  }
}

$m = New-Object System.Threading.Mutex($false, 'Local\ai_ppt_lock'); $got = $false
try {
  try { $got = $m.WaitOne([TimeSpan]::FromMinutes(20)) } catch [System.Threading.AbandonedMutexException] { $got = $true }
  if (-not $got) { throw 'PowerPoint 잠금 대기 초과' }
  $fresh = -not (Test-Path $Out)
  if (-not $fresh) {   # 다른 프로그램(PowerPoint, 탐색기 미리 보기 등)에 열려 있으면 덧붙이기가 엇나갈 수 있어 먼저 알린다
    try { $fs = [IO.File]::Open((Resolve-Path $Out).Path, 'Open', 'ReadWrite', 'None'); $fs.Close() }
    catch { throw "$Out 이 다른 프로그램에 열려 있는 것 같다. 닫고 다시 시도하거나 -Out 을 다른 이름으로 해 본다" }
  }
  if ($fresh) { Copy-Item $Template $Out }
  elseif (-not $Append) { throw "$Out 이 이미 있다. 덧붙이려면 -Append" }
  $app = New-Object -ComObject PowerPoint.Application
  $p = $app.Presentations.Open((Resolve-Path $Out).Path, 0, 0, 0)
  $ok = $false
  try {
    # 템플릿 1번 슬라이드를 바탕으로 새 슬라이드: 헤더·푸터만 남기고 본문·참고 도형을 지운다
    $base = $p.Slides.Item(1)
    $sl = $base.Duplicate().Item(1)
    $sl.MoveTo($p.Slides.Count)
    if ($fresh) { while ($p.Slides.Count -gt 1) { $p.Slides.Item(1).Delete() } ; $sl = $p.Slides.Item(1) }
    $kill = @(); foreach ($s in $sl.Shapes) { if ($s.Name -notlike '헤더_*' -and $s.Name -notlike '푸터_*') { $kill += $s.Name } }
    foreach ($n in $kill) { $sl.Shapes.Item($n).Delete() }
    foreach ($prop in $data.head.PSObject.Properties) {
      try { $sh = $sl.Shapes.Item($prop.Name); $sh.TextFrame.TextRange.Text = $prop.Value } catch { Write-Warning "헤더 도형 없음: $($prop.Name)" }
    }
    $sx = $p.PageSetup.SlideWidth / $data.size.w; $sy = $p.PageSetup.SlideHeight / $data.size.h
    $groups = [ordered]@{}; $i = 0
    function Track($shape, $g) { $script:i++; $shape.Name = "ai_$($script:i)"; if ($g) { if (-not $groups.Contains($g)) { $groups[$g] = New-Object System.Collections.ArrayList }; [void]$groups[$g].Add($shape.Name) } }

    foreach ($it in $data.items) {
      switch ($it.t) {
        'box' {
          $w = $it.w * $sx; $h = $it.h * $sy
          if ($it.r -eq 'full' -and [math]::Abs($w - $h) -lt 1) { $sh = $sl.Shapes.AddShape(9, $it.x*$sx, $it.y*$sy, $w, $h) }
          elseif ($it.r -eq 'full' -or [double]$it.r -gt 0) {
            $sh = $sl.Shapes.AddShape(5, $it.x*$sx, $it.y*$sy, $w, $h)
            $rad = if ($it.r -eq 'full') { [math]::Min($w,$h)/2 } else { [double]$it.r }
            $sh.Adjustments.Item(1) = [math]::Min(0.5, $rad / [math]::Min($w,$h))
          } else { $sh = $sl.Shapes.AddShape(1, $it.x*$sx, $it.y*$sy, $w, $h) }
          if ($it.fill) { $sh.Fill.Visible = -1; $sh.Fill.Solid(); $sh.Fill.ForeColor.RGB = (RGBi $it.fill.hex); $sh.Fill.Transparency = [math]::Round(1 - [double]$it.fill.a, 2) } else { $sh.Fill.Visible = 0 }
          if ($it.stroke) { $sh.Line.Visible = -1; $sh.Line.ForeColor.RGB = (RGBi $it.stroke.hex); $sh.Line.Weight = [double]$it.sw; if ($it.dash) { $sh.Line.DashStyle = 4 } elseif ($it.dot) { $sh.Line.DashStyle = 3 } } else { $sh.Line.Visible = 0 }
          $sh.Shadow.Visible = 0
          $tf = $sh.TextFrame
          if ($it.text) {
            # 상자 안에 글: 한 줄이면 위아래 가운데, 여러 줄이면 화면의 첫 줄 위치에 맞춰 위에서부터
            $t = $it.text; $tf.WordWrap = 0; $tf.AutoSize = 0
            if ($t.align -eq 'l') { $tf.MarginLeft = [math]::Max(0, ($t.x - $it.x)) * $sx; $tf.MarginRight = 0 }
            else { $tf.MarginLeft = [math]::Max(0, [double]$t.pad.l - 3) * $sx; $tf.MarginRight = [math]::Max(0, [double]$t.pad.r - 3) * $sx; $tf.WordWrap = -1 }   # 글꼴 폭 차이로 줄이 넘어가지 않게 여유 3pt
            if ($t.lines.Count -le 1) { $tf.VerticalAnchor = 3; $tf.MarginTop = 0; $tf.MarginBottom = 0 }
            else { $tf.VerticalAnchor = 1; $tf.MarginTop = [math]::Max(0, ($t.y - $it.y)) * $sy; $tf.MarginBottom = 0 }
            Write-Runs $tf $t ([double]$t.x)
            if ($t.ls -and [double]$t.ls -ne 0) { $sh.TextFrame2.TextRange.Font.Spacing = [double]$t.ls }
          } else { $tf.TextRange.Text = '' }
          Track $sh $it.group
        }
        'line' {
          $sh = $sl.Shapes.AddLine($it.x1*$sx, $it.y1*$sy, $it.x2*$sx, $it.y2*$sy)
          $sh.Line.ForeColor.RGB = (RGBi $it.stroke.hex); $sh.Line.Weight = [double]$it.sw; if ($it.dash) { $sh.Line.DashStyle = 4 } elseif ($it.dot) { $sh.Line.DashStyle = 3 }   # 4 = 점선(대시), 3 = 둥근 점
          Track $sh $it.group
        }
        'tri' {
          # 이등변 삼각형(위를 향함)을 돌려 방향을 맞춘다. 밑변 = 방향과 직각인 길이
          $cx = ($it.x + $it.w/2) * $sx; $cy = ($it.y + $it.h/2) * $sy
          if ($it.dir -eq 'right') { $bw = $it.h * $sy; $bh = $it.w * $sx; $rot = 90 } else { $bw = $it.w * $sx; $bh = $it.h * $sy; $rot = 180 }
          $sh = $sl.Shapes.AddShape(7, $cx - $bw/2, $cy - $bh/2, $bw, $bh)
          $sh.Rotation = $rot; $sh.Fill.ForeColor.RGB = (RGBi $it.fill.hex); $sh.Line.Visible = 0; $sh.Shadow.Visible = 0
          Track $sh $it.group
        }
        'img' {
          $x = $it.x*$sx; $y = $it.y*$sy; $w = $it.w*$sx; $h = $it.h*$sy
          $sh = $sl.Shapes.AddPicture(($it.path -replace '/', '\'), 0, -1, $x, $y, $w, $h)   # COM 은 \ 경로만 받는다
          if ($it.crop) {
            $c = $it.crop; $W = $w / (1 - $c.l - $c.r); $H = $h / (1 - $c.t - $c.b)
            $cr = $sh.PictureFormat.Crop
            $cr.PictureWidth = $W; $cr.PictureHeight = $H
            $cr.PictureOffsetX = ($W/2 - $c.l*$W) - $w/2; $cr.PictureOffsetY = ($H/2 - $c.t*$H) - $h/2
            $cr.ShapeLeft = $x; $cr.ShapeTop = $y; $cr.ShapeWidth = $w; $cr.ShapeHeight = $h
          }
          Track $sh $it.group
        }
        'text' {
          $isCenter = $it.align -eq 'c'; $isRight = $it.align -eq 'r'
          $bx = if ($isCenter -or $isRight) { $it.bx } else { $it.x }
          $bw = if ($isCenter -or $isRight) { $it.bw } else { $it.w }
          $lh = [double]$it.lh
          $hh = [math]::Max(1, $lh * $it.lines.Count)
          # 가운데·오른쪽 정렬은 줄바꿈을 켜야 상자 기준으로 정렬된다(끄면 왼쪽 끝 기준). 줄은 이미 나눠 두었으니 폭에 여유만 준다
          if ($isCenter -or $isRight) { $sh = $sl.Shapes.AddTextbox(1, ($bx - 4)*$sx, $it.y*$sy, ($bw + 8)*$sx, $hh*$sy) }
          else { $sh = $sl.Shapes.AddTextbox(1, $bx*$sx, $it.y*$sy, ($bw + 4)*$sx, $hh*$sy) }
          $tf = $sh.TextFrame; $tf.WordWrap = [int]($isCenter -or $isRight) * -1; $tf.AutoSize = 0
          $tf.MarginLeft = 0; $tf.MarginRight = 0; $tf.MarginTop = 0; $tf.MarginBottom = 0
          $tf.VerticalAnchor = 1
          Write-Runs $tf $it ([double]$it.x)
          if ($it.ls -and [double]$it.ls -ne 0) { $sh.TextFrame2.TextRange.Font.Spacing = [double]$it.ls }   # 자간
          if ($isCenter -or $isRight) { } else { $sh.Width = ($it.w + 6) * $sx }
          Track $sh $it.group
        }
      }
    }
    # 카드마다 컴포넌트 이름으로 묶는다
    foreach ($g in $groups.Keys) {
      $names = [string[]]$groups[$g]
      if ($names.Count -gt 1) { $grp = $sl.Shapes.Range($names).Group(); $grp.Name = $g }
      elseif ($names.Count -eq 1) { $sl.Shapes.Item($names[0]).Name = $g }
    }
    if ($Png) { $sl.Export($Png, 'PNG', 2339, 1654) }
    $ok = $true
    Write-Output ("slide {0} / {1} shapes, groups: {2}" -f $sl.SlideIndex, $sl.Shapes.Count, ($groups.Keys -join ', '))
  } finally { if ($ok) { $p.Save() }; $p.Close() }
} finally { if ($got) { $m.ReleaseMutex() }; $m.Dispose() }
