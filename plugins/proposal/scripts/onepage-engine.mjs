// 과제 폴더의 원페이지 엔진이 플러그인 판과 다른지 알려 준다(점검·내보내기 스크립트가 함께 쓴다).
// 과제에서 일부러 고친 엔진일 수도 있으니 막지 않고 알리기만 한다.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ENGINE = ['core', 'components', 'viewer', 'tools', 'catalog.html', 'README.md'];
const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../skills/onepage-html/assets');

const files = (root, rel = '') => {
  const p = path.join(root, rel);
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [rel];
  return readdirSync(p).flatMap((n) => files(root, path.join(rel, n)));
};
// 줄 끝(CRLF/LF) 차이는 같은 것으로 본다
const same = (a, b) => readFileSync(a, 'utf8').replace(/\r\n/g, '\n') === readFileSync(b, 'utf8').replace(/\r\n/g, '\n');

export function engineDiff(dir) {
  const diff = [];
  for (const e of ENGINE) for (const rel of files(ASSETS, e)) {
    const mine = path.join(dir, rel);
    if (!existsSync(mine)) diff.push(rel + ' (없음)');
    else if (!same(path.join(ASSETS, rel), mine)) diff.push(rel);
  }
  return diff;
}

export function warnEngine(dir) {
  const d = engineDiff(dir);
  if (!d.length) return;
  console.error(`참고: 과제 폴더 엔진이 플러그인 판과 다르다(${d.length}개: ${d.slice(0, 5).join(', ')}${d.length > 5 ? ' …' : ''}).`
    + ' 플러그인에서 고친 내용이 결과에 안 보이면 onepage-new.mjs <폴더> --update-engine 으로 갱신해 본다. 과제에서 일부러 고친 엔진이면 그대로 둔다.');
}
