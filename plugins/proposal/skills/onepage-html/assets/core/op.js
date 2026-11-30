/* OP: 컴포넌트 등록 · 칸(slot) · 배치 · 쪽 그리기. 파일을 더블클릭해 열어도 동작하도록 모듈 없이 쓴다 */
(function(){
const OP = window.OP = { comps:{}, order:[], forms:{}, contents:{}, versions:[], topic:'' };
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const rich = s => esc(String(s)).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\^\^(.+?)\^\^/g,'<small>$1</small>').replace(/==(.+?)==/g,'<span class="tx-hl">$1</span>').replace(/\n/g,'<br>')
  .replace(/\[\[([^\]:]+)(?::([^\]]+))?\]\]/g,(_,n,f)=>OP.step?OP.step(n,f):n);   // [[1:흐름]] = 번호 줄기
OP.esc = esc; OP.rich = rich;

/* 칸 값: 글자열 = 실제 글 / 숫자 n = n줄 / [너비%…] = 줄마다 너비 / false = 칸 없음 / 없음 = 컴포넌트 기본값 */
const widths = v => Array.isArray(v) ? v : Array.from({length:v},(_,i)=> i===v-1 ? (v===1?78:58) : [100,96,98][i%3]);
OP.isText = v => typeof v === 'string' || v instanceof String;
/* 편집용 위치 추적: 예시 보기에서 내용 객체를 감싸, 글마다 JSON 의 어느 위치(예: why.items.2)에서 왔는지 남긴다.
   글은 String 객체로 바뀌어 __path 를 갖는다. 비교할 때는 String(v) 로 푼다 */
OP.track = (v, path) => {
  if (typeof v === 'string') { const s = new String(v); s.__path = path; return s; }
  if (!v || typeof v !== 'object' || v instanceof String) return v;
  return new Proxy(v, { get(t, k) {
    if (k === '__path') return path;
    const x = t[k];
    if (typeof k === 'symbol' || typeof x === 'function') return x;
    return OP.track(x, path === '' ? String(k) : path + '.' + k);
  } });
};
const pathAttr = v => v && v.__path !== undefined ? ` data-path="${esc(v.__path)}"` : '';
OP.pathAttr = pathAttr;
OP.slot = (name, cls, v, dflt=1) => {
  if (v === false) return '';
  if (v === undefined || v === null) v = dflt;
  if (v === false) return '';
  if (OP.isText(v)) return `<div class="slot ${cls}" data-slot="${esc(name)}"${pathAttr(v)}>${rich(v)}</div>`;
  const w = widths(v);
  if (OP.mode === 'guide') return `<div class="slot ${cls}" data-slot="${esc(name)}" data-guide="${esc(name)}" data-role="${esc(OP.role)}" data-lines="${w.length}" data-w="${w.length===1?w[0]:100}">${rich(OP.guideText(name)[0])}</div>`;
  return `<div class="slot ${cls}" data-slot="${esc(name)} · ${w.length}줄" data-empty>${w.map(x=>`<i class="sk" style="--w:${x}%"></i>`).join('')}</div>`;
};
OP.label = v => OP.slot('섹션 라벨','tx-label',v,[44]);
OP.role = '';   // 그리는 중인 카드의 역할(양식의 role). 안내문 라벨에 쓴다

/* 글머리 항목: items = 개수 | [줄 수 또는 글, …] */
OP.list = (items, {n=4, cls='tx-body', keyed=true, tag='li'}={}) => {
  if (items === undefined) items = n;
  if (typeof items === 'number') items = Array(items).fill(1);
  return items.map((it,i)=>{
    const nm = `항목 ${i+1}`;
    if (OP.isText(it)) return `<${tag} class="slot ${cls}" data-slot="${nm}"${pathAttr(it)}>${rich(it)}</${tag}>`;
    if (OP.mode === 'guide') return `<${tag} class="slot ${cls}" data-slot="${nm}" data-guide="${nm}" data-keyed="${keyed?1:0}" data-lines="${it}">${rich(OP.guideText(nm,keyed)[0])}</${tag}>`;
    const key = [21,25,18,23][i%4], d = [60,52,64,56][i%4];
    const first = keyed ? `<span class="sk-line"><i class="sk sk--key" style="--w:${key}%"></i><i class="sk" style="--w:${it>1?100:d}%"></i></span>`
                        : `<i class="sk" style="--w:${it>1?100:d+16}%"></i>`;
    const rest = it>1 ? widths(it).slice(1).map(w=>`<i class="sk" style="--w:${w}%"></i>`).join('') : '';
    return `<${tag} class="slot ${cls}" data-slot="${nm} · ${it}줄" data-empty>${first}${rest}</${tag}>`;
  }).join('');
};
/* 그림: src 는 경로 또는 {src, pos(object-position), overlay(설명 층)} */
OP.pic = (name, src, style='') => { const o = src && typeof src==='object' && !(src instanceof String) ? src : {src}; src = o.src; return src
  ? `<div class="pic" data-pic="${esc(name)}" style="${style}"><img src="${esc(src)}" alt="${esc(name)}"${o.pos||o.fit?` style="${o.pos?`object-position:${esc(o.pos)};`:''}${o.fit?`object-fit:${esc(o.fit)};`:''}"`:''}>${OP.overlay?OP.overlay(o.overlay):''}</div>`
  : `<div class="pic pic--empty" data-pic="${esc(name)}" style="${style}"><span class="pic__size"></span></div>`; };
OP.many = (v,n) => v===undefined ? Array(n).fill({}) : typeof v==='number' ? Array(v).fill({}) : v;

/* 컴포넌트 등록: 이름은 PPTX 그룹 이름(본문_…)과 같다 */
OP.define = (name, group, desc, cls, body, isNew) => { OP.comps[name] = {name,group,desc,cls,body,isNew}; OP.order.push(name); };
OP.card = (name, p={}, style='') => {
  const c = OP.comps[name]; if (!c) throw new Error('없는 컴포넌트: '+name);
  OP.role = p.role || '';
  const sec = st => `<section class="card ${c.cls} ${p.cls||''}" data-name="${name}" style="${st}"><span class="name-tag">${name}${p.role?' — '+esc(p.role):''}</span>${c.body(p)}</section>`;
  /* after: 카드 바로 아래의 작은 주석(출처·기준 등). 카드와 한 덩어리로 배치된다 */
  return p.after ? `<div class="card-wrap" style="${style}">${sec('')}${OP.slot('카드 아래 주석','tx-after',p.after,false)}</div>` : sec(style);
};

/* 배치 크기: 없음 = 가로는 똑같이 나누고 세로는 남는 자리를 가져감 / 숫자 = 비율 / 'auto' = 내용만큼 / '120pt' = 고정
   글만 있는 카드는 'auto' 로 두고, 세로 줄마다 그림·표·지표 카드 하나를 남는 자리를 가져갈 카드로 둔다 */
const flex = (s,inRow) => s===undefined ? `flex:1 1 ${inRow?'0':'auto'}` : typeof s==='number' ? `flex:${s} 1 0` : s==='auto' ? 'flex:0 0 auto' : `flex:0 0 ${s}`;
const lay = (n, fill, inRow) => {
  const kids = n.row || n.col;
  if (kids) return `<div class="lay lay--${n.row?'row':'col'}" style="${flex(n.size,inRow)}">${kids.map(k=>lay(k,fill,!!n.row)).join('')}</div>`;
  const extra = fill && n.id && fill[n.id] || {};
  return OP.card(n.use, {role:n.role, ...(n.p||{}), ...extra}, flex(n.size,inRow));
};
/* 버전 한 장 = 양식(form) + 내용(content). 같은 내용을 여러 양식에 얹어 버전을 만든다 */
/* mode: 'sk' 스켈레톤 / 'guide' 안내문 / 'fill' 내용(예시). true·false 는 fill·sk 로 읽는다 */
OP.renderPage = (ver, mode) => {
  const pg = OP.forms[ver.form]; if (!pg) throw new Error('없는 양식: '+ver.form);
  mode = mode===true ? 'fill' : mode||'sk'; OP.mode = mode; const filled = mode==='fill';
  const f = filled && OP.contents[ver.content] ? OP.track(OP.contents[ver.content], '') : null, h = f&&f.head||{}, ft = f&&f.foot||{};
  return `<article class="page ${ver.loose?'page--loose':''}" data-page="${ver.id}" data-content="${esc(ver.content)}" style="${OP.flowVars?OP.flowVars(f&&f.flows):''}">
<header class="page-head"><div class="page-head__main">${OP.slot('헤더_키커(분류)','tx-kicker',h.kicker,[19])}${OP.slot('헤더_제목','tx-title',h.title,[66])}${OP.slot('헤더_부제','tx-sub',h.sub,[58])}</div>
<div class="page-head__meta"><div><div class="tx-meta-label">과제 유형</div>${OP.slot('헤더_과제유형','tx-meta',h.type,[72])}</div><div><div class="tx-meta-label">핵심 목표</div>${OP.slot('헤더_핵심목표','tx-meta',h.goal,[84])}</div></div></header><div class="page-rule"></div>
<main class="page-main">${lay(pg.main,f,true)}</main>
<footer class="page-foot">${OP.slot('푸터_핵심문구','tx-foot',ft.line,[40])}${OP.slot('푸터_문서정보','tx-doc',ft.doc,[78])}</footer></article>`;
};
OP.form = f => OP.forms[f.id] = f;
OP.content = (id, c) => OP.contents[id] = c;
OP.version = v => OP.versions.push(v);

/* 그림 자리에 실제 크기와 비율을 적는다 (이미지 생성 비율로 쓴다) */
OP.measure = root => root.querySelectorAll('.pic--empty').forEach(el=>{
  const w=el.offsetWidth, h=el.offsetHeight, t=el.querySelector('.pic__size');
  if (t) t.textContent = w<110 ? (w/h).toFixed(2)+' : 1' : `${(w/h).toFixed(2)} : 1  (${Math.round(w*.75)}×${Math.round(h*.75)}pt)`;
  const g = OP.mode==='guide' && OP.picGuide && OP.picGuide(el.dataset.pic);
  if (t && g) t.innerHTML = OP.esc(g) + '<br>' + OP.esc(t.textContent);
});
OP.draw = root => { OP.measure(root); if (OP.mode==='guide' && OP.fitGuide) OP.fitGuide(root); if (OP.fitOverlay) OP.fitOverlay(root); };
/* 점검: 콘솔에서 OP.audit(). 잴 수 있는 것만 찾는다(강조·무게·썰렁함은 화면을 직접 보고 판단)
   over = 넘침, gap = 7pt 넘는 하단 여백, clip = 폭을 넘어 잘린 칸,
   tail = 짧은 꼬리 줄바꿈(두 줄 이상인 단락의 마지막 줄이 4.5글자 폭 이하, 또는 7글자 폭 이하이면서 칸 폭의 35% 이하),
   overlap = 카드 안에서 겹친 덩어리, hidden = 그림이 잘려 보이지 않거나 그림 밖으로 나간 설명 층 */
const TAIL_EM = OP.TAIL_EM = 4.5, TAIL_EM2 = 7, TAIL_RATIO = .35;
OP.isTail = (w, em, box) => w <= TAIL_EM*em || (w <= TAIL_EM2*em && w <= box*TAIL_RATIO);
const lineBoxes = el => {               // <br> 로 나뉜 단락마다 줄 상자의 [왼쪽, 오른쪽]
  const segs=[]; let r=document.createRange(); r.setStart(el,0);
  for (const n of el.childNodes) if (n.nodeName==='BR'){ r.setEndBefore(n); segs.push(r); r=document.createRange(); r.setStartAfter(n); }
  r.setEnd(el,el.childNodes.length); segs.push(r);
  return segs.map(g=>{
    const lines=[];
    for (const b of g.getClientRects()) { if (b.width<.5) continue;
      const m=(b.top+b.bottom)/2, l=lines.find(x=>Math.abs(x.m-m)<b.height*.4);
      if (l){ l.l=Math.min(l.l,b.left); l.r=Math.max(l.r,b.right); } else lines.push({m,l:b.left,r:b.right}); }
    lines.sort((x,y)=>x.m-y.m); lines.text=g.toString().trim(); return lines;
  });
};
OP.lineBoxes = lineBoxes;
OP.tails = (card,k=1) => [...card.querySelectorAll('.slot:not([data-empty])')].filter(e=>!e.querySelector('.slot')).flatMap(e=>{
  const em=parseFloat(getComputedStyle(e).fontSize)*k;
  const box=e.getBoundingClientRect().width;
  return lineBoxes(e).filter(ls=>ls.length>1&&OP.isTail(ls[ls.length-1].r-ls[ls.length-1].l,em,box))
    .map(ls=>{const l=ls[ls.length-1]; return `${e.dataset.slot}: …${ls.text.slice(-Math.max(1,Math.round((l.r-l.l)/em+.3)))}`;});
});
OP.audit = (root=document) => {
  const out=[];
  root.querySelectorAll('.page').forEach(pg=>{
    const k = pg.getBoundingClientRect().width/pg.offsetWidth;
    pg.querySelectorAll('.card').forEach(c=>{
      const cs=getComputedStyle(c), r=c.getBoundingClientRect();
      const inner = r.bottom/k - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
      let bottom=0; c.querySelectorAll('.slot,.pic,.tile,td,th,.bar,.met,.chat,.goals>div,.roles__name').forEach(e=>bottom=Math.max(bottom,e.getBoundingClientRect().bottom/k));
      const inTbl = Math.max(0,...[...c.querySelectorAll('.tblwrap')].map(w=>w.firstElementChild.offsetHeight-w.offsetHeight-1));
      const over = Math.max(bottom-inner, c.scrollHeight-c.clientHeight, inTbl)*.75, gap=(inner-bottom)*.75;
      const clip=[...c.querySelectorAll('.slot')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.dataset.slot);
      const tail=OP.tails(c,k);
      const overlap=[...c.querySelectorAll('.card>*,figure>*')].filter(e=>e.offsetParent&&getComputedStyle(e).position!=='absolute').flatMap(e=>{
        const n=e.nextElementSibling; if(!n||getComputedStyle(n).position==='absolute') return [];
        const a=e.getBoundingClientRect(), b=n.getBoundingClientRect();
        const bottom=Math.max(a.bottom,...[...e.querySelectorAll('.slot,.pic')].map(x=>x.getBoundingClientRect().bottom));   // 넘쳐 나온 내용까지
        return bottom-b.top>1.5*k && b.top>=a.top ? [(e.dataset.slot||e.className||e.tagName)+' / '+(n.dataset.slot||n.className||n.tagName)] : [];
      });
      const hidden=[...c.querySelectorAll('.pic>.ov>:not(svg)')].filter(e=>{   // 그림이 잘려 보이지 않는 설명 층
        const p=e.closest('.pic').getBoundingClientRect(), r=e.getBoundingClientRect();
        return r.left<p.left-2||r.right>p.right+2||r.top<p.top-2||r.bottom>p.bottom+2;
      }).map(e=>(e.textContent||e.className).trim().slice(0,20));
      const boxes=[...c.querySelectorAll('.pic>.ov>:is(.ov-tag,.ov-step,.ov-text,.ov-inset,.ov-sym,.ov-panel)')];   // 설명끼리 가림
      boxes.forEach((e,i)=>boxes.slice(i+1).forEach(f=>{ const a=e.getBoundingClientRect(), b=f.getBoundingClientRect();
        if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)
          overlap.push('설명 층: '+e.textContent.trim().slice(0,12)+' / '+f.textContent.trim().slice(0,12)); }));
      if (over>1||gap>7||clip.length||tail.length||overlap.length||hidden.length) out.push({page:pg.dataset.page,card:c.dataset.name,over:+Math.max(0,over).toFixed(1),gap:+Math.max(0,gap).toFixed(1),clip:clip.join(),tail,overlap,hidden});
    });
  });
  return out;
};
})();
