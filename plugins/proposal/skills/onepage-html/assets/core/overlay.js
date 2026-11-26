/* 설명 층과 번호 줄기.
   - 설명 층: 바탕 이미지 위에 표시 원·선·번호 태그·전후 작은 사진을 얹는다. 좌표는 모두 이미지 기준 %(0~100)
     라서 이미지가 잘리거나 커져도 같은 자리에 붙는다. 명세는 image 스킬의 「설명 층 명세」와 같다.
   - 번호 줄기: 내용의 flows 에 흐름 이름과 색을 정하고, 글에서 [[1:학습]] 처럼 쓰면 그 색의 번호 표가 된다.
     카드 글·설명 층·도식이 같은 번호와 색을 쓰게 해 카드들을 한 줄기로 잇는다. */
(function(){
const OP = window.OP, esc = OP.esc;
OP.FLOWS = { a:'#C8452B', b:'#1F6FD1', c:'#1F7A45' };   // 내용에 flows 가 없을 때의 기본색
const col = f => (f = f && String(f)) ? `var(--flow-${f.replace(/[^\w가-힣-]/g,'')},${OP.FLOWS[f]||'var(--c-label)'})` : 'var(--c-label)';
OP.flowVars = flows => Object.entries(flows||{}).map(([k,v])=>`--flow-${k.replace(/[^\w가-힣-]/g,'')}:${v}`).join(';');
OP.step = (n, flow) => `<i class="step-no" contenteditable="false" data-step="${esc(n)}${flow?':'+esc(flow):''}" style="--c:${col(flow)}">${esc(n)}</i>`;

const pos = (x,y) => `left:${x}%;top:${y}%`;
const item = it => {
  const c = col(it.flow), anchor = it.anchor ? ` ov-at-${it.anchor}` : '', P = OP.pathAttr(it);
  const txt = (v, tag='span') => v === undefined ? '' : `<${tag}${OP.pathAttr(v)}>${OP.rich(v)}</${tag}>`;   // 고칠 수 있는 글
  switch (String(it.t)) {
    case 'ring':  return `<i class="ov-ring"${P} style="${pos(it.x,it.y)};width:${(it.r||5)*2}%;--c:${c}"></i>`;
    case 'dot':   return `<i class="ov-dot"${P} style="${pos(it.x,it.y)};--c:${c}"></i>`;
    case 'tag':   return `<div class="ov-tag${it.dark?' ov-dark':''}${anchor}"${P} style="${pos(it.x,it.y)};${it.w?`width:${it.w}%;`:''}--c:${c}">`
                       + `<b>${it.n!==undefined?OP.step(it.n,it.flow):''}${txt(it.title)}</b>${txt(it.desc)}</div>`;
    case 'step':  return `<div class="ov-step${anchor}"${P} style="${pos(it.x,it.y)};--c:${c}">${it.n!==undefined?OP.step(it.n,it.flow):''}${txt(it.text)}</div>`;
    case 'text':  return `<div class="ov-text${it.dark?' ov-dark':''}${anchor}"${P} style="${pos(it.x,it.y)}">${txt(it.text)}</div>`;
    case 'sym':   return `<i class="ov-sym"${P} style="${pos(it.x,it.y)};--c:${c}">${esc(it.text||'+')}</i>`;
    case 'inset': return `<figure class="ov-inset${anchor}"${P} style="${pos(it.x,it.y)};width:${it.w||25}%">`
                       + `${txt(it.title,'figcaption')}<img src="${esc(it.src)}" alt="${esc(it.title||'')}" style="aspect-ratio:${it.ratio||'4/3'}"></figure>`;
    default: return '';
  }
};
/* 선은 SVG 한 장에 모은다. 이미지 % 좌표를 그대로 쓰고 굵기는 늘어나지 않게 한다 */
const lines = ov => {
  const ls = ov.filter(it=>String(it.t)==='line'); if (!ls.length) return '';
  return `<svg class="ov-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${ls.map(l=>{
    const pts = (l.points || [l.from, l.to]).map(p=>p.join(',')).join(' ');
    return `<polyline points="${pts}" style="--c:${col(l.flow)}" class="${l.dash?'is-dash':''}"/>`;}).join('')}</svg>`;
};
OP.overlay = ov => ov && ov.length ? `<div class="ov" aria-hidden="false">${lines(ov)}${ov.filter(it=>String(it.t)!=='line').map(item).join('')}</div>` : '';

/* 설명 층 상자를 이미지가 실제로 그려진 영역(object-fit:cover 로 잘린 영역)에 맞춘다 */
OP.fitOverlay = root => root.querySelectorAll('.pic > .ov').forEach(ov=>{
  const box = ov.parentElement, img = box.querySelector(':scope > img');
  const fit = () => {
    if (!img.naturalWidth) return;
    const W = box.clientWidth, H = box.clientHeight, k = Math.max(W/img.naturalWidth, H/img.naturalHeight);
    const w = img.naturalWidth*k, h = img.naturalHeight*k;
    const [px,py] = (getComputedStyle(img).objectPosition||'50% 50%').split(' ').map(v=>parseFloat(v)/100);
    Object.assign(ov.style, { width:w+'px', height:h+'px', left:(W-w)*(isNaN(px)?.5:px)+'px', top:(H-h)*(isNaN(py)?.5:py)+'px' });
  };
  if (img.complete) fit(); else img.addEventListener('load', fit, { once:true });
});
})();
