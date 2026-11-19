// 버전 관리가 추적하지 않는 이미지의 위치와 프롬프트 기록 위치를 목록 파일로 만든다.
// 사용: 저장소 안에서 node image-index.mjs [목록 파일 이름]   (기본: 이미지-목록.md, 저장소 최상위에 만든다)
// 프롬프트 기록은 이미지와 같은 이름의 .md, 같은 폴더의 README.md, 상위 폴더의 README.md 순으로 찾는다.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

const outName = process.argv[2] || '이미지-목록.md';
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
const isImage = (f) => /\.(png|jpe?g|webp|gif)$/i.test(f);
const skip = (f) => f.split('/').some((p) => p === '_build' || p === 'node_modules');
const files = git('ls-files', '-o').split('\n').filter((f) => f && isImage(f) && !skip(f)).sort((a, b) => a.localeCompare(b, 'ko'));

const cache = new Map();
const text = (p) => { if (!cache.has(p)) cache.set(p, existsSync(p) ? readFileSync(p, 'utf8') : null); return cache.get(p); };
const link = (to) => '<' + to + '>';

function record(f) {
  const dir = path.posix.dirname(f), base = path.posix.basename(f), stem = base.replace(/\.[^.]+$/, '');
  if (existsSync(path.join(root, dir, stem + '.md'))) return { p: `${dir}/${stem}.md`, how: '전용 기록' };
  let d = dir;
  for (let i = 0; i < 2 && d !== '.'; i++, d = path.posix.dirname(d)) {
    const t = text(path.join(root, d, 'README.md'));
    if (t && (t.includes(base) || t.includes(stem))) return { p: `${d}/README.md`, how: '파일명 기재' };
  }
  if (text(path.join(root, dir, 'README.md'))) return { p: `${dir}/README.md`, how: '폴더 기록(파일명 미기재)' };
  return null;
}

const groups = new Map();
for (const f of files) { const d = path.posix.dirname(f); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(f); }

let out = '# 이미지 목록\n\n버전 관리에 넣지 않는 이미지의 현재 위치와 프롬프트 기록 위치다. 경로는 이 파일 기준 상대 경로다.\n\n' +
  '- 이 파일은 스크립트로 만든다. 직접 고치지 않는다.\n' +
  '- 이미지를 만들거나 옮기면 프롬프트 기록을 같은 폴더에 두고 스크립트를 다시 실행한다.\n' +
  `- 이미지 ${files.length}개, 폴더 ${groups.size}곳.\n`;
let missing = 0;
for (const [d, list] of groups) {
  out += `\n## ${d}\n\n| 이미지 | 크기 | 프롬프트 기록 |\n|---|---|---|\n`;
  for (const f of list) {
    const r = record(f); if (!r) missing++;
    const kb = Math.round(statSync(path.join(root, f)).size / 1024);
    out += `| [${path.posix.basename(f)}](${link(f)}) | ${kb.toLocaleString('en')} KB | ${r ? `[${r.p}](${link(r.p)}) — ${r.how}` : '기록 없음'} |\n`;
  }
}
writeFileSync(path.join(root, outName), out, 'utf8');
console.log(`이미지 ${files.length}개, 기록 없음 ${missing}개 → ${outName}`);
