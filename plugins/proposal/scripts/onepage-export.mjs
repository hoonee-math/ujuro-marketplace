// 원페이지 HTML 의 버전 하나를 Chrome 헤드리스로 그려, PowerPoint 가 다시 그릴 도형 목록(JSON, pt 단위)을 뽑는다.
//   node onepage-export.mjs <원페이지 폴더> --version <id> [--out <파일.json>] [--pdf [파일.pdf]] [--png [파일.png]]
// 뽑은 JSON 은 onepage-pptx.ps1 이 템플릿 위에 그린다. --pdf·--png 를 주면 같은 버전의 한 장을 PDF·PNG 로도 뽑는다
// (경로를 생략하면 _export/<id>.pdf·png). Chrome 위치는 CHROME_PATH 로 바꿀 수 있다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { warnEngine } from './onepage-engine.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
// 값이 생략될 수 있는 옵션: --pdf, --pdf 파일.pdf
const optFile = (k, def) => { const i = args.indexOf('--' + k); if (i < 0) return null; const v = args[i + 1]; return v && /[.](pdf|png)$/i.test(v) ? path.resolve(v) : def; };
// 위치 인자(원페이지 폴더) = 옵션 값이 아닌 첫 인자. --pdf·--png 뒤 값은 .pdf·.png 로 끝날 때만 그 옵션의 값으로 본다
const isValue = (a, i) => { const p = args[i - 1]; if (!p || !p.startsWith('--')) return false; return ['--pdf', '--png'].includes(p) ? /[.](pdf|png)$/i.test(a) : true; };
const dir = path.resolve(args.find((a, i) => !a.startsWith('--') && !isValue(a, i)) || '.');
const ver = opt('version');
if (!ver) { console.error('--version <id> 가 필요하다'); process.exit(1); }
const out = path.resolve(opt('out', path.join(dir, '_export', `${ver}.json`)));

const candidates = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
const chrome = candidates.find((p) => p && existsSync(p));
if (!chrome) { console.error('Chrome 을 찾지 못했다. CHROME_PATH 에 실행 파일 경로를 넣는다.'); process.exit(1); }

const serve = path.resolve(dir, 'tools', 'serve.mjs');
if (existsSync(serve)) execFileSync(process.execPath, [serve, '--build'], { stdio: 'ignore' });
const index = path.resolve(dir, 'index.html');
warnEngine(dir);
if (!readFileSync(index, 'utf8').includes('core/export.js')) { console.error('index.html 에 <script src="core/export.js"></script> 가 없다(overlay.js 뒤에 한 줄 넣는다)'); process.exit(1); }

const profile = mkdtempSync(path.join(os.tmpdir(), 'onepage-export-'));
try {
  const dom = execFileSync(chrome, [`--user-data-dir=${profile}`, '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files', '--virtual-time-budget=6000', '--window-size=1123,794', '--dump-dom',
    `${pathToFileURL(index).href}?export=${encodeURIComponent(ver)}`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const m = dom.match(/<pre id="op-export"[^>]*>([\s\S]*?)<\/pre>/);
  if (!m) { console.error('배치를 읽지 못했다(브라우저 콘솔을 확인한다)'); process.exit(2); }
  const json = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const data = JSON.parse(json);
  // 그림 주소(file:///…)를 디스크 경로로
  for (const it of data.items) if (it.t === 'img' && it.src.startsWith('file:')) it.path = decodeURIComponent(new URL(it.src).pathname).replace(/^\/([A-Za-z]:)/, '$1');
  const { mkdirSync } = await import('node:fs'); mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data, null, 1), 'utf8');
  // 같은 버전을 PDF·PNG 로(점검 화면과 같은 보기)
  const page = `${pathToFileURL(index).href}?check=${encodeURIComponent(ver)}&mode=fill`;
  const base = [`--user-data-dir=${profile}`, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--virtual-time-budget=6000'];
  const pdf = optFile('pdf', path.join(path.dirname(out), `${ver}.pdf`)), png = optFile('png', path.join(path.dirname(out), `${ver}.png`));
  if (pdf) execFileSync(chrome, [...base, '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, page], { stdio: 'ignore' });
  if (png) execFileSync(chrome, [...base, '--window-size=1123,794', '--force-device-scale-factor=2', `--screenshot=${png}`, page], { stdio: 'ignore' });
  const n = {}; data.items.forEach((x) => { n[x.t] = (n[x.t] || 0) + 1; });
  console.log(JSON.stringify({ out, pdf, png, items: n, head: Object.keys(data.head) }));
} finally { rmSync(profile, { recursive: true, force: true }); }
