/* 편집기: 페이지에서 글을 고치고 설명 층을 끌어 옮긴 뒤 JSON 으로 저장한다.
   저장은 tools/serve.mjs 로 연 localhost 에서만 된다(「원페이지 편집.bat」). 파일을 더블클릭해 열면 보기만 된다.
   - 편집(E): 예시 보기로 바꾸고, 글을 눌러 고치고(Enter 확정, Shift+Enter 줄바꿈), 설명 층을 끌어 옮긴다
   - 되돌리기 Ctrl+Z, 다시 Ctrl+Y·Ctrl+Shift+Z, 저장 Ctrl+S
   - 페이지 복제: 지금 버전을 내용째 복사해 새 버전을 만든다. 페이지 삭제: 버전 목록에서 뺀다(내용 파일은 남긴다)
   - 탭을 두 번 누르면 버전 이름을 바꾼다 */
(function(){
if (!OP.view) return;
const served = location.protocol.startsWith('http');
const $ = s => document.querySelector(s);
let editing = false, dirty = false, undo = [], redo = [];
const snap = () => JSON.stringify({ contents: OP.contents, versions: OP.versions, topic: OP.topic, startMode: OP.startMode });
const restore = j => { const d = JSON.parse(j);
  Object.keys(OP.contents).forEach(k=>delete OP.contents[k]); Object.assign(OP.contents, d.contents);
  OP.versions.splice(0, OP.versions.length, ...d.versions); OP.topic = d.topic; OP.startMode = d.startMode; };
const change = fn => { undo.push(snap()); if (undo.length > 200) undo.shift(); redo = []; fn(); dirty = true; ui(); };
const step = (from, to) => { if (!from.length) return; to.push(snap()); restore(from.pop()); dirty = true; OP.view.refresh(OP.view.cur); ui(); };

/* 화면의 글 → 내용 문법(**굵게**, ^^작게^^, \n, [[1:흐름]]) */
const toMark = el => [...el.childNodes].map(n => {
  if (n.nodeType === 3) return n.nodeValue;
  if (n.nodeType !== 1) return '';
  const t = n.tagName;
  if (n.classList.contains('step-no')) return `[[${n.dataset.step}]]`;
  if (t === 'BR') return '\n';
  if (t === 'B' || t === 'STRONG') return `**${toMark(n)}**`;
  if (t === 'SMALL') return `^^${toMark(n)}^^`;
  if (n.classList.contains('tx-hl')) return `==${toMark(n)}==`;
  if (t === 'DIV' || t === 'P') return '\n' + toMark(n);
  return toMark(n);
}).join('').replace(/ /g, ' ').replace(/\*\*\*\*/g, '').replace(/\n+$/, '');
/* 내용 객체의 경로(why.items.2)에 값 쓰기 */
const getAt = (obj, path) => path.split('.').reduce((o, k) => o == null ? o : o[k], obj);
const setAt = (obj, path, val) => { const ks = path.split('.'), last = ks.pop(); const o = getAt(obj, ks.join('.')) ?? obj; o[last] = val; };
const contentOf = el => OP.contents[el.closest('.page').dataset.content];

/* 글 고치기 */
const arm = () => {
  document.body.classList.toggle('op-editing', editing);
  if (!editing) return;
  document.querySelectorAll('.sheet.is-on [data-path]').forEach(el => {
    if (el.closest('.ov') && el.parentElement.classList.contains('ov')) return;   // 설명 층 상자 자체는 끌기용
    el.contentEditable = 'true'; el.spellcheck = false;
  });
};
document.addEventListener('focusout', e => {
  const el = e.target; if (!editing || !el.dataset || !el.dataset.path || el.contentEditable !== 'true') return;
  const c = contentOf(el), val = toMark(el), old = getAt(c, el.dataset.path);
  if (typeof old === 'string' && old !== val) { change(() => setAt(c, el.dataset.path, val)); OP.view.draw(); }
});
document.addEventListener('keydown', e => {
  const el = e.target;
  if (editing && el.isContentEditable && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); el.blur(); }
  if (editing && el.isContentEditable && e.key === 'Escape') { el.innerHTML = OP.rich(getAt(contentOf(el), el.dataset.path)); el.blur(); }
});
document.addEventListener('paste', e => { if (!e.target.isContentEditable) return; e.preventDefault();
  document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });

/* 설명 층 끌어 옮기기: x, y 를 이미지 기준 % 로 고친다 */
document.addEventListener('pointerdown', e => {
  if (!editing) return;
  const it = e.target.closest('.ov > [data-path]'); if (!it || e.target.closest('[contenteditable="true"]')) return;
  e.preventDefault();
  const ov = it.parentElement.getBoundingClientRect(), x0 = parseFloat(it.style.left), y0 = parseFloat(it.style.top), sx = e.clientX, sy = e.clientY;
  let moved = false;
  const move = m => { moved = true;
    it.style.left = (x0 + (m.clientX - sx) / ov.width * 100).toFixed(1) + '%';
    it.style.top = (y0 + (m.clientY - sy) / ov.height * 100).toFixed(1) + '%'; };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    if (!moved) return;
    const c = contentOf(it), o = getAt(c, it.dataset.path);
    change(() => { o.x = +parseFloat(it.style.left).toFixed(1); o.y = +parseFloat(it.style.top).toFixed(1); });
    OP.view.draw(); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
});

/* 버전(페이지) 복제·삭제·이름 바꾸기 */
const uniq = (base, has) => { let i = 1, id; do id = base + (i++ > 1 ? '-' + (i - 1) : ''); while (has(id)); return id; };
const dupPage = () => { const v = OP.view.version();
  change(() => {
    const id = uniq('v' + (OP.versions.length + 1), x => OP.versions.some(y => y.id === x) || OP.contents[x]);
    OP.contents[id] = JSON.parse(JSON.stringify(OP.contents[v.content] || {}));
    OP.versions.splice(OP.view.cur + 1, 0, { ...v, id, name: v.name + ' 복사', content: id });
  });
  OP.view.refresh(OP.view.cur + 1); };
const delPage = () => { if (OP.versions.length < 2) return toast('마지막 페이지는 지울 수 없습니다');
  const v = OP.view.version(); if (!confirm(`「${v.id} ${v.name}」을 버전 목록에서 뺄까요? (내용 파일은 남습니다)`)) return;
  change(() => OP.versions.splice(OP.view.cur, 1)); OP.view.refresh(OP.view.cur); };
$('#tabs').addEventListener('dblclick', e => { const b = e.target.closest('[data-go]'); if (!b) return;
  const v = OP.versions[+b.dataset.go], name = prompt('버전 이름', v.name); if (name && name !== v.name) { change(() => v.name = name); OP.view.refresh(+b.dataset.go); } });

/* 저장 */
const save = async () => {
  if (!served) return toast('저장하려면 「원페이지 편집.bat」 으로 여세요');
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  const body = { topic: OP.topic, startMode: OP.startMode, versions: OP.versions, contents: OP.contents };
  try {
    const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(await r.text());
    dirty = false; ui(); toast('저장했습니다');
  } catch (err) { toast('저장하지 못했습니다: ' + err.message); }
};

/* 다른 곳(에디터, Claude)에서 파일을 고치면 새로고침 */
if (served && window.EventSource) new EventSource('/api/events').onmessage = () => {
  if (dirty) toast('파일이 바뀌었습니다. 저장하지 않은 수정이 있어 새로고침하지 않았습니다'); else location.reload(); };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

/* 플로팅 버튼 */
const bar = document.createElement('div'); bar.className = 'op-edit';
bar.innerHTML = `<button data-a="edit" title="E">편집</button><button data-a="undo" title="Ctrl+Z">되돌리기</button><button data-a="redo" title="Ctrl+Y">다시</button>`
  + `<button data-a="dup">페이지 복제</button><button data-a="del">페이지 삭제</button><button data-a="save" class="op-save" title="Ctrl+S">저장</button>`;
document.body.append(bar); dispatchEvent(new Event('resize'));   // 버튼 자리를 빼고 페이지 크기를 다시 맞춘다
const toastEl = document.createElement('div'); toastEl.className = 'op-toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl);
let tt; const toast = m => { toastEl.textContent = m; toastEl.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('is-on'), 2600); };
const toggleEdit = () => { editing = !editing; sessionStorage.setItem('op-editing', editing ? '1' : '');
  if (editing && OP.view.mode !== 'fill') OP.view.setMode('fill'); arm(); ui(); };
const act = { edit: toggleEdit, undo: () => step(undo, redo), redo: () => step(redo, undo), dup: dupPage, del: delPage, save };
bar.addEventListener('click', e => { const b = e.target.closest('[data-a]'); b && act[b.dataset.a](); });
const ui = () => {
  bar.querySelector('[data-a=edit]').setAttribute('aria-pressed', editing);
  bar.querySelector('[data-a=undo]').disabled = !undo.length; bar.querySelector('[data-a=redo]').disabled = !redo.length;
  const s = bar.querySelector('[data-a=save]'); s.classList.toggle('is-dirty', dirty); s.textContent = dirty ? '저장 ●' : '저장';
  s.title = served ? 'Ctrl+S' : '파일로 열면 저장할 수 없습니다. 「원페이지 편집.bat」 으로 여세요';
};
addEventListener('op:show', arm);
if (sessionStorage.getItem('op-editing')) toggleEdit();   // 새로고침 전에 편집 중이었으면 이어서
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, inText = e.target.isContentEditable;
  if (mod && k === 's') { e.preventDefault(); save(); }
  else if (mod && !inText && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); act.redo(); }
  else if (mod && !inText && k === 'z') { e.preventDefault(); act.undo(); }
  else if (!mod && !e.altKey && !inText && !/INPUT|TEXTAREA/.test(e.target.tagName) && e.code === 'KeyE') toggleEdit();
});
ui();
})();
