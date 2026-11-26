# Word 문서를 COM 으로 열어(이미 열려 있으면 그 창에 붙어) 정해 둔 편집을 차례로 적용하고 저장한다.
# 사용자가 Word 를 직접 고치는 단계에서, 원고(md)를 거치지 않고 문서를 바로 고칠 때 쓴다.
#
# 사용 (Windows PowerShell 5):
#   powershell -NoProfile -ExecutionPolicy Bypass -File docx-live.ps1 -Doc <문서.docx> -Ops <편집.json> [-Mark FF0000|none] [-Log <로그.txt>]
#
# -Ops 는 편집 목록을 담은 JSON 배열 파일(UTF-8)이다. 문단은 앞부분 글자(find, after, tpl)로 찾는다.
#   {"op":"setp","find":"문단 앞부분","text":"문단 전체의 새 글"}        문단 글 전체를 바꾼다. 머리 라벨만 굵던 문단은 라벨 굵기를 유지한다
#   {"op":"rep","find":"바꿀 글","text":"새 글"}                          처음 나오는 한 곳만 바꾼다. text 가 빈 글이면 지운다
#   {"op":"ins","after":"앞 문단","tpl":"서식을 따를 문단","text":"새 문단"} after 문단 다음에 tpl 문단의 서식으로 새 문단을 넣는다
#   {"op":"del","find":"문단 앞부분","nth":0}                              문단을 지운다(nth 는 같은 글로 시작하는 문단 가운데 몇 번째인지)
#   {"op":"move","find":"옮길 문단","after":"앞 문단"}                     문단을 after 문단 다음으로 옮긴다. 달린 메모도 함께 옮겨진다
#   {"op":"link","text":"링크를 걸 글","url":"https://..."}               본문의 글에 하이퍼링크를 건다
#   {"op":"linktext","url":"https://...","text":"새 표시 글"}            이미 있는 링크의 표시 글을 바꾼다
#   {"op":"comment","find":"메모를 달 글","text":"[ㅇㅇ 의견] 메모 내용"}  본문의 글에 메모를 단다. 사용자 피드백을 문서에 기록해 둘 때 쓴다
#   {"op":"finalize","saveas":"<공유본.docx>","auto":["FF0000"]}         다른 이름으로 저장한 뒤 지정한 색 글자를 자동 색으로 바꾼다(이후 편집은 새 파일에 적용)
# 편집마다 "nomark": true 를 주면 표시 색을 칠하지 않는다(그림 설명처럼 원래 색을 유지할 때).
#
# -Mark 는 바뀐 글을 칠할 색(RRGGBB). 기본은 빨강. none 이면 칠하지 않는다.
# 화면에 보이지 않는 Word 에서 연 문서는 저장한 뒤 닫는다. 숨은 Word 가 문서를 잡고 있으면 사용자가 문서를 열 수 없기 때문이다.
# 이 파일은 UTF-8(BOM 포함)로 저장해 두어야 Windows PowerShell 5 에서 한글이 깨지지 않는다.
param(
  [Parameter(Mandatory = $true)][string]$Doc,
  [Parameter(Mandatory = $true)][string]$Ops,
  [string]$Mark = "FF0000",
  [string]$Log = ""
)

function ToBgr([string]$hex) { $h = $hex.TrimStart('#'); return [Convert]::ToInt32($h.Substring(0, 2), 16) + 256 * [Convert]::ToInt32($h.Substring(2, 2), 16) + 65536 * [Convert]::ToInt32($h.Substring(4, 2), 16) }
$AUTO = -16777216
$markColor = if ($Mark -eq "none") { $null } else { ToBgr $Mark }

$d = [Runtime.InteropServices.Marshal]::BindToMoniker($Doc)
$hidden = -not $d.Application.Visible
$list = Get-Content $Ops -Raw -Encoding UTF8 | ConvertFrom-Json
$out = @()

function FindP($s, $n = 0) { $c = 0; foreach ($q in $d.Paragraphs) { if ($q.Range.Text.Trim().StartsWith($s)) { if ($c -eq $n) { return $q }; $c++ } }; return $null }
function Paint($rng, $o) { if ($markColor -ne $null -and -not $o.nomark) { $rng.Font.Color = $markColor } }
function IsMixed($q) {
  $t = $q.Range.Text; $k = $t.IndexOf(":"); if ($k -le 0 -or $k -gt 40) { return $false }
  $lb = $d.Range($q.Range.Start, $q.Range.Start + $k).Font.Bold; $rest = $d.Range($q.Range.Start + $k + 1, $q.Range.End - 1).Font.Bold
  return ($lb -ne 0 -and $rest -eq 0)
}
function LabelFix($rng, $txt, $mixed) { if ($mixed) { $rng.Font.Bold = 0; $k = $txt.IndexOf(":"); if ($k -gt 0) { $d.Range($rng.Start, $rng.Start + $k + 1).Font.Bold = 1 } } }

foreach ($o in $list) {
  try {
    switch ($o.op) {
      "setp" {
        $q = FindP $o.find; if (-not $q) { $out += "못 찾음 setp: " + $o.find; break }
        $mx = IsMixed $q; $st = $q.Range.Start; $d.Range($st, $q.Range.End - 1).Text = $o.text
        $nr = $d.Range($st, $st + $o.text.Length); Paint $nr $o; LabelFix $nr $o.text $mx; $out += "setp: " + $o.find
      }
      "rep" {
        $hit = $false
        foreach ($q in $d.Paragraphs) { $k = $q.Range.Text.IndexOf($o.find); if ($k -ge 0) { $r = $d.Range($q.Range.Start + $k, $q.Range.Start + $k + $o.find.Length); $r.Text = $o.text; if ($o.text) { Paint $r $o }; $hit = $true; break } }
        $out += $(if ($hit) { "rep: " } else { "못 찾음 rep: " }) + $o.find
      }
      "ins" {
        $a = FindP $o.after; $tp = FindP $o.tpl; if (-not $a -or -not $tp) { $out += "못 찾음 ins: " + $o.after + " / " + $o.tpl; break }
        $mx = IsMixed $tp; $len = $tp.Range.End - $tp.Range.Start; $pos = $a.Range.End
        $d.Range($pos, $pos).FormattedText = $tp.Range.FormattedText
        $d.Range($pos, $pos + $len - 1).Text = $o.text
        $nr = $d.Range($pos, $pos + $o.text.Length); Paint $nr $o; LabelFix $nr $o.text $mx; $out += "ins: " + $o.text.Substring(0, [Math]::Min(20, $o.text.Length))
      }
      "del" {
        $n = if ($o.nth) { [int]$o.nth } else { 0 }
        $q = FindP $o.find $n; if ($q) { $q.Range.Delete() | Out-Null; $out += "del: " + $o.find } else { $out += "못 찾음 del: " + $o.find }
      }
      "move" {
        $src = FindP $o.find; $a = FindP $o.after; if (-not $src -or -not $a) { $out += "못 찾음 move: " + $o.find; break }
        $down = $a.Range.Start -gt $src.Range.Start; $pos = $a.Range.End
        $d.Range($pos, $pos).FormattedText = $src.Range.FormattedText
        $old = if ($down) { FindP $o.find 0 } else { FindP $o.find 1 }; $old.Range.Delete() | Out-Null
        $out += "move: " + $o.find + " (메모 " + $d.Comments.Count + "개)"
      }
      "link" {
        $a = $d.Content.Duplicate; $f = $a.Find; $f.ClearFormatting()
        if ($f.Execute($o.text)) { [void]$d.Hyperlinks.Add($a, $o.url); $out += "link: " + $o.text } else { $out += "못 찾음 link: " + $o.text }
      }
      "linktext" {
        $hit = $false; foreach ($h in $d.Hyperlinks) { if ($h.Address -eq $o.url) { $h.TextToDisplay = $o.text; Paint $h.Range $o; $hit = $true; break } }
        $out += $(if ($hit) { "linktext: " } else { "못 찾음 linktext: " }) + $o.url
      }
      "comment" {
        $a = $d.Content.Duplicate; $f = $a.Find; $f.ClearFormatting()
        if ($f.Execute($o.find)) { [void]$d.Comments.Add($a, $o.text); $out += "comment: " + $o.find } else { $out += "못 찾음 comment: " + $o.find }
      }
      "finalize" {
        $d.Save(); $d.SaveAs2($o.saveas, 16); $out += "다른 이름으로 저장: " + $d.FullName
        $cols = if ($o.auto) { $o.auto } else { @($Mark) }
        foreach ($c in $cols) {
          if ($c -eq "none") { continue }
          $fd = $d.Content.Find; $fd.ClearFormatting(); $fd.Replacement.ClearFormatting()
          $fd.Font.Color = (ToBgr $c); $fd.Replacement.Font.Color = $AUTO
          [void]$fd.Execute("", $false, $false, $false, $false, $false, $true, 1, $true, "", 2)
        }
        $out += "자동 색으로 바꾼 색: " + ($cols -join ", ")
      }
      default { $out += "알 수 없는 op: " + $o.op }
    }
  } catch { $out += "오류 " + $o.op + ": " + $_.Exception.Message }
}

$d.Save(); $out += "저장: " + $d.FullName
if ($hidden) {
  $app = $d.Application; $d.Close(); $out += "숨은 Word 에서 연 문서를 닫음"
  try { if ($app.Documents.Count -eq 0) { $app.Quit() } } catch { }  # 마지막 문서를 닫으면 Word 가 먼저 종료되는 경우가 있다
}
if ($Log) { $out | Out-File $Log -Encoding utf8 } else { $out }
