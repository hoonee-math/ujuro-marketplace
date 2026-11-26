// 원페이지 HTML 엔진을 과제 폴더에 복사한다.
// 사용: node onepage-new.mjs <대상 폴더> [--update-engine]
//   처음: 엔진·양식 예시·빈 내용·버전 목록·「원페이지 편집.bat」을 모두 복사한다. 이미 있는 파일은 덮어쓰지 않는다.
//   --update-engine: 엔진(core, components, viewer, tools, catalog.html, README.md)만 새 판으로 바꾼다. 양식·내용·버전·index.html 은 건드리지 않는다.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';   // cpSync 는 한글 경로에서 기존 파일을 덮어쓸 때 프로세스가 죽는다(Node 24, Windows)
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', 'skills', 'onepage-html', 'assets');
const [target, flag] = process.argv.slice(2);
if (!target) { console.error('사용: node onepage-new.mjs <대상 폴더> [--update-engine]'); process.exit(1); }
const ENGINE = ['core', 'components', 'viewer', 'tools', 'catalog.html', 'README.md'];
const update = flag === '--update-engine';

const walk = (d, base = '') => readdirSync(path.join(src, base, d)).flatMap((f) => {
  const rel = path.join(base, d, f);
  return statSync(path.join(src, rel)).isDirectory() ? walk(f, path.join(base, d)) : [rel];
});
const all = readdirSync(src).flatMap((f) => statSync(path.join(src, f)).isDirectory() ? walk(f) : [f]);
const copied = [], kept = [];
for (const rel of all) {
  const isEngine = ENGINE.some((e) => rel === e || rel.startsWith(e + path.sep));
  const to = path.join(target, rel);
  if (update ? !isEngine : existsSync(to)) { if (existsSync(to)) kept.push(rel); continue; }
  mkdirSync(path.dirname(to), { recursive: true });
  copyFileSync(path.join(src, rel), to);
  copied.push(rel);
}
console.log(JSON.stringify({ target: path.resolve(target), mode: update ? 'update-engine' : 'new', copied, kept }, null, 1));
