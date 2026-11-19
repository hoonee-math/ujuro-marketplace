// 제안서 원고(Markdown) → Word(.docx) 변환.
// 사용: node md2docx.mjs <입력.md> <출력.docx> [--modules <docx 패키지를 설치한 폴더>] [--base <이전 원고.md>] [--mark-color <RRGGBB>]
//   --base 를 주면 이전 원고와 달라진 곳을 색 글자(기본 파랑)로 표시한다. 무엇이 바뀌었는지 보여 줄 때 쓴다.
//   이전 원고에 비슷한 줄이 있으면 달라진 낱말만, 없으면(새로 쓴 줄) 줄 전체를 표시한다
// 지원: # 제목, ## 항목, 문단, **굵게**, - 글머리, | 표 |, 제목 아래 부제·( ) 메모 줄
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const mi = args.indexOf('--modules');
const modules = mi >= 0 ? args.splice(mi, 2)[1] : process.cwd();
const opt = (name) => { const k = args.indexOf(name); return k >= 0 ? args.splice(k, 2)[1] : null; };
const basePath = opt('--base');
const MARK = opt('--mark-color') || '0070C0';
const [src, out] = args;
if (!src || !out) { console.error('usage: node md2docx.mjs in.md out.docx [--modules dir]'); process.exit(1); }

let docx;
try {
  docx = createRequire(path.join(path.resolve(modules), 'noop.js'))('docx');
} catch {
  console.error(`docx 패키지를 찾지 못했습니다. 먼저 설치하세요: npm install docx --prefix "${path.resolve(modules)}"`);
  process.exit(1);
}
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, BorderStyle, ShadingType, LevelFormat,
} = docx;

const lines = fs.readFileSync(src, 'utf8').replace(/\r/g, '').split('\n');

// 이전 원고와 비교할 때는 줄머리 기호와 장 번호를 떼고 본다 (장 번호만 밀린 제목은 바뀐 것으로 치지 않는다)
const norm = (t) => t.trim().replace(/^#+\s+/, '').replace(/^-\s+/, '').replace(/^\d+\.\s+/, '').trim();
const words = (t) => t.split(/\s+/).filter(Boolean);
const baseSet = new Set();
const baseUnits = []; // 이전 원고의 줄과 표 칸을 낱말 배열로
if (basePath) {
  for (const bl of fs.readFileSync(basePath, 'utf8').replace(/\r/g, '').split('\n')) {
    const units = bl.startsWith('|') ? bl.slice(1, -1).split('|') : [bl];
    for (const u of units) {
      const n = norm(u);
      if (n && !baseSet.has(n)) { baseSet.add(n); baseUnits.push(words(n)); }
    }
  }
}
const ON = '', OFF = ''; // 달라진 곳의 시작과 끝. runs() 가 색으로 바꾼다
const SIMILAR = 0.5; // 이전 줄과 낱말이 이만큼 겹치면 고친 줄로 보고 달라진 낱말만 표시한다

// a 의 낱말마다 b 와의 최장 공통 부분열에 드는지
function common(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let x = a.length - 1; x >= 0; x--) {
    for (let y = b.length - 1; y >= 0; y--) {
      dp[x][y] = a[x] === b[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
    }
  }
  const kept = new Array(a.length).fill(false);
  let x = 0, y = 0;
  while (x < a.length && y < b.length) {
    if (a[x] === b[y]) { kept[x] = true; x++; y++; } else if (dp[x + 1][y] >= dp[x][y + 1]) x++; else y++;
  }
  return { kept, len: dp[0][0] };
}

function diffMark(text) {
  if (!basePath) return text;
  const n = norm(text);
  if (!n || baseSet.has(n)) return text;
  const a = words(n);
  let best = null, bestRatio = 0;
  for (const b of baseUnits) {
    const c = common(a, b);
    const ratio = (2 * c.len) / (a.length + b.length);
    if (ratio > bestRatio) { bestRatio = ratio; best = c; }
  }
  if (!best || bestRatio < SIMILAR) return ON + text + OFF;
  const head = text.slice(0, text.lastIndexOf(n));
  let outText = head, wi = 0, open = false;
  for (const piece of n.split(/(\s+)/)) {
    if (!piece) continue;
    if (/^\s+$/.test(piece)) { outText += piece; continue; }
    const changed = !best.kept[wi++];
    if (changed && !open) { outText += ON; open = true; }
    if (!changed && open) { outText = outText.replace(/(\s*)$/, OFF + '$1'); open = false; }
    outText += piece;
  }
  return open ? outText + OFF : outText;
}

const FONT = '맑은 고딕';
const NAVY = '1F3864';
const PAGE_W = 11906, PAGE_H = 16838, MARGIN = 1021; // A4, 여백 1.8cm
const CONTENT_W = PAGE_W - MARGIN * 2;

function runs(text, base = {}) {
  const res = [];
  let bold = false, marked = false;
  for (const seg of text.split(/(\*\*||)/)) {
    if (seg === '**') bold = !bold;
    else if (seg === ON) marked = true;
    else if (seg === OFF) marked = false;
    else if (seg) res.push(new TextRun({ ...base, text: seg, ...(bold ? { bold: true } : {}), ...(marked ? { color: MARK } : {}) }));
  }
  return res;
}

const border = { style: BorderStyle.SINGLE, size: 4, color: 'A6A6A6' };
const borders = { top: border, bottom: border, left: border, right: border };

function table(rows) {
  const n = rows[0].length;
  const first = Math.round(CONTENT_W * (n > 3 ? 0.15 : 0.16));
  const rest = Math.floor((CONTENT_W - first) / (n - 1));
  const widths = [first, ...Array(n - 1).fill(rest)];
  widths[n - 1] = CONTENT_W - first - rest * (n - 2);
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((cells, ri) => new TableRow({
      tableHeader: ri === 0,
      children: cells.map((c, ci) => new TableCell({
        borders,
        width: { size: widths[ci], type: WidthType.DXA },
        margins: { top: 60, bottom: 60, left: 100, right: 100 },
        shading: ri === 0 ? { fill: 'DCE6F2', type: ShadingType.CLEAR, color: 'auto' } : undefined,
        children: [new Paragraph({
          alignment: ri === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
          children: runs(diffMark(c), { bold: ri === 0 || ci === 0, size: 19 }),
        })],
      })),
    })),
  });
}

const children = [];
let i = 0, seenH2 = false, small = false;
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  if (l.startsWith('# ')) {
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 60 },
      children: runs(diffMark(l.slice(2)), { bold: true, size: 32, color: NAVY }),
    }));
  } else if (l.startsWith('## ')) {
    seenH2 = true; small = /참고 자료|출처/.test(l);
    children.push(new Paragraph({
      spacing: { before: 130, after: 60 }, keepNext: true,
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 2 } },
      children: runs(diffMark(l.slice(3)), { bold: true, size: 24, color: NAVY }),
    }));
  } else if (l.startsWith('|')) {
    const rows = [];
    while (i < lines.length && lines[i].startsWith('|')) {
      if (!/^\|[\s:|-]+\|$/.test(lines[i])) rows.push(lines[i].slice(1, -1).split('|').map((c) => c.trim()));
      i++;
    }
    children.push(table(rows), new Paragraph({ spacing: { after: 0, line: 120 }, children: [new TextRun({ text: '', size: 6 })] }));
    continue;
  } else if (l.startsWith('- ')) {
    children.push(new Paragraph({
      numbering: { reference: 'bul', level: 0 }, spacing: { after: small ? 0 : 10, line: small ? 230 : 262 },
      children: runs(diffMark(l.slice(2)), small ? { size: 16, color: '595959' } : {}),
    }));
  } else if (!seenH2) { // 제목 아래 부제·메모
    const memo = l.startsWith('(');
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: memo ? 120 : 40 },
      children: runs(diffMark(l), { size: memo ? 17 : 22, color: memo ? '7F7F7F' : '404040' }),
    }));
  } else {
    children.push(new Paragraph({
      alignment: AlignmentType.JUSTIFIED, spacing: { after: 50, line: 276 },
      keepNext: /^\*\*[^*]+\*\*$/.test(l.trim()),
      children: runs(diffMark(l)),
    }));
  }
  i++;
}

const doc = new Document({
  styles: { default: { document: { run: { font: { ascii: FONT, eastAsia: FONT, hAnsi: FONT }, size: 19 } } } },
  numbering: { config: [{ reference: 'bul', levels: [{
    level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 420, hanging: 220 } } },
  }] }] },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
    children,
  }],
});
fs.writeFileSync(out, await Packer.toBuffer(doc));
console.log('saved', out);
