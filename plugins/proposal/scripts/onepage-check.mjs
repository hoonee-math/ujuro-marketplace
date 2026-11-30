// 원페이지 HTML 을 Chrome 헤드리스로 열어 버전·보기마다 점검 결과(OP.audit)와 화면 PNG 를 만든다.
// 사용: node onepage-check.mjs <원페이지 폴더> [--out 폴더] [--versions v1,v2] [--modes sk,guide,fill] [--no-shot]
//   Chrome 위치는 CHROME_PATH 환경 변수로 바꿀 수 있다. 다른 설치는 필요 없다.
//   결과: 표준 출력에 JSON({version, mode, findings, png}[]), --out 폴더(기본: 원페이지 폴더/_check)에 PNG.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { warnEngine } from './onepage-engine.mjs';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1]?.startsWith('--') !== true);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
if (!dir) { console.error('사용: node onepage-check.mjs <원페이지 폴더> [--out 폴더] [--versions v1,v2] [--modes sk,guide,fill] [--no-shot]'); process.exit(1); }

const candidates = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const chrome = candidates.find((p) => p && existsSync(p));
if (!chrome) { console.error('Chrome 을 찾지 못했다. CHROME_PATH 에 실행 파일 경로를 넣는다.'); process.exit(1); }

const index = path.resolve(dir, 'index.html');
warnEngine(path.resolve(dir));
const serve = path.resolve(dir, 'tools', 'serve.mjs');   // JSON 원본으로 묶음을 먼저 다시 만든다
if (existsSync(serve)) execFileSync(process.execPath, [serve, '--build'], { stdio: 'ignore' });
const ids = opt('versions') ? opt('versions').split(',')
  : existsSync(path.resolve(dir, 'versions.json')) ? JSON.parse(readFileSync(path.resolve(dir, 'versions.json'), 'utf8')).versions.map((v) => v.id)
  : [...readFileSync(path.resolve(dir, 'versions.js'), 'utf8').matchAll(/OP\.version\(\s*\{\s*"?id"?\s*:\s*['"]([^'"]+)/g)].map((m) => m[1]);
const modes = opt('modes', 'sk,guide,fill').split(',');
const out = path.resolve(opt('out', path.join(dir, '_check')));
const shot = !args.includes('--no-shot');
if (shot) mkdirSync(out, { recursive: true });

const profile = mkdtempSync(path.join(os.tmpdir(), 'onepage-check-'));
const base = [`--user-data-dir=${profile}`, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
  '--virtual-time-budget=4000', '--window-size=1123,794'];
const run = (extra, url) => execFileSync(chrome, [...base, ...extra, url], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });

const results = [];
try {
  for (const id of ids) for (const mode of modes) {
    const url = `${pathToFileURL(index).href}?check=${encodeURIComponent(id)}&mode=${mode}`;
    const dom = run(['--dump-dom'], url);
    const m = dom.match(/<pre id="op-check"[^>]*>([\s\S]*?)<\/pre>/);
    const findings = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null;
    let png = null;
    if (shot) { png = path.join(out, `${id}_${mode}.png`); run([`--screenshot=${png}`, '--force-device-scale-factor=2'], url); }
    results.push({ version: id, mode, findings, png });
  }
} finally { rmSync(profile, { recursive: true, force: true }); }
console.log(JSON.stringify(results, null, 1));
if (results.some((r) => r.findings === null)) { console.error('점검 결과를 읽지 못한 화면이 있다(스크립트 오류일 수 있다). 브라우저로 열어 콘솔을 확인한다.'); process.exitCode = 2; }
