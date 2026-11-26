// 원페이지 편집 서버. 이 폴더를 localhost 로 열고, 페이지에서 고친 내용을 JSON 으로 저장한다.
// 사용: node tools/serve.mjs [--port 4870] [--no-open]   (「원페이지 편집.bat」 이 이것을 실행한다)
//       node tools/serve.mjs --build                     (서버 없이 JSON → JS 묶음만 다시 만든다)
// 원본은 versions.json 과 contents/*.json 이다. versions.js 와 contents/_all.js 는 파일을 더블클릭해 열 때를
// 위해 이 스크립트가 만든다. JSON 을 다른 곳에서 고치면 묶음을 다시 만들고 열려 있는 페이지를 새로고침한다.
import http from 'node:http';
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ID = /^[\w가-힣.-]+$/;
const js = (v) => JSON.stringify(v, null, 2);

function build() {
  const vf = path.join(root, 'versions.json');
  if (existsSync(vf)) {
    const v = JSON.parse(readFileSync(vf, 'utf8'));
    writeFileSync(path.join(root, 'versions.js'),
      `/* versions.json 에서 만든 파일이다. 고치지 말고 versions.json 을 고친다 */\nOP.topic = ${JSON.stringify(v.topic || '')};\nOP.startMode = ${JSON.stringify(v.startMode || 'guide')};\n`
      + (v.versions || []).map((x) => `OP.version(${JSON.stringify(x)});`).join('\n') + '\n');
  }
  const cd = path.join(root, 'contents');
  const files = existsSync(cd) ? readdirSync(cd).filter((f) => f.endsWith('.json')).sort() : [];
  writeFileSync(path.join(cd, '_all.js'), '/* contents/*.json 에서 만든 파일이다. 고치지 말고 JSON 을 고친다 */\n'
    + files.map((f) => `OP.content(${JSON.stringify(f.slice(0, -5))}, ${readFileSync(path.join(cd, f), 'utf8').trim()});`).join('\n') + '\n');
  return files.length;
}

if (args.includes('--build')) { console.log(`묶음을 만들었다 (내용 ${build()}개)`); process.exit(0); }
build();

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const clients = new Set();
let quietUntil = 0;
const send = (res, code, body, type = 'text/plain; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api/save') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 20e6) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(body);
        for (const v of d.versions || []) if (!ID.test(v.id) || !ID.test(v.content)) throw new Error('버전·내용 이름에 쓸 수 없는 글자: ' + v.id);
        quietUntil = Date.now() + 1500;
        for (const [id, c] of Object.entries(d.contents || {})) {
          if (!ID.test(id)) throw new Error('내용 이름에 쓸 수 없는 글자: ' + id);
          writeFileSync(path.join(root, 'contents', id + '.json'), js(c) + '\n');
        }
        writeFileSync(path.join(root, 'versions.json'), js({ topic: d.topic, startMode: d.startMode, versions: d.versions }) + '\n');
        build();
        send(res, 200, '{"ok":true}', 'application/json');
        console.log(new Date().toLocaleTimeString(), '저장', Object.keys(d.contents || {}).join(', '));
      } catch (e) { send(res, 400, String(e.message || e)); }
    });
    return;
  }
  if (url.pathname === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': ok\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  const file = path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!(file === root || file.startsWith(root + path.sep)) || !existsSync(file) || statSync(file).isDirectory()) return send(res, 404, 'not found');
  send(res, 200, readFileSync(file), TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
});

/* 다른 곳에서 고친 파일을 알린다. 서버가 방금 저장한 파일과 만든 묶음은 무시한다 */
let timer;
watch(root, { recursive: true }, (ev, name) => {
  if (!name || /(^|[\\/])(_check|node_modules|\.git)([\\/]|$)/.test(name) || /(_all\.js|versions\.js)$/.test(name) || Date.now() < quietUntil) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (/\.json$/.test(name)) { quietUntil = Date.now() + 800; try { build(); } catch (e) { console.error('JSON 오류:', name, e.message); return; } }
    for (const c of clients) c.write('data: reload\n\n');
    console.log(new Date().toLocaleTimeString(), '바뀜', name);
  }, 150);
});

const listen = (port) => server.once('error', (e) => e.code === 'EADDRINUSE' ? listen(port + 1) : (console.error(e), process.exit(1)))
  .listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log(`원페이지 편집: ${url}  (끝내려면 이 창을 닫는다)`);
    if (!args.includes('--no-open')) exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`);
  });
listen(+opt('port', 4870));
