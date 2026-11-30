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
    case 'img':   return `<img class="ov-img${anchor}"${P} src="${esc(it.src)}" alt="${esc(it.alt||'')}" style="${pos(it.x,it.y)};width:${it.w||10}%">`;
    case 'tag':   return `<div class="ov-tag${it.dark?' ov-dark':''}${it.w?' ov-wrap':''}${it.look?' ov-'+esc(it.look):''}${anchor}"${P} style="${pos(it.x,it.y)};${it.w?`width:${it.w}%;`:''}--c:${c}">`
                       + `<b>${it.n!==undefined?OP.step(it.n,it.flow):''}${txt(it.title)}</b>${txt(it.desc)}</div>`;
    case 'step':  return `<div class="ov-step${anchor}"${P} style="${pos(it.x,it.y)};--c:${c}">${it.n!==undefined?OP.step(it.n,it.flow):''}${txt(it.text)}</div>`;
    case 'text':  return `<div class="ov-text${it.dark?' ov-dark':''}${anchor}"${P} style="${pos(it.x,it.y)}">${txt(it.text)}</div>`;
    case 'sym':   return `<i class="ov-sym"${P} style="${pos(it.x,it.y)};--c:${c}">${esc(it.text||'+')}</i>`;
    case 'frame': return `<i class="ov-frame"${P} style="${pos(it.x,it.y)};width:${it.w||20}%;height:${it.h||20}%;--c:${c}"></i>`;
    case 'panel': return `<div class="ov-panel"${P} style="${pos(it.x,it.y)};width:${it.w||30}%;--c:${c};--tilt:${+it.tilt||0}deg"><div class="ov-panel__in">`
                       + `${it.title!==undefined?`<b class="ov-panel__t">${it.n!==undefined?OP.step(it.n,it.flow):''}${txt(it.title)}</b>`:''}`
                       + (it.rows||[]).map(r=>`<div class="ov-panel__r">${txt(r.k)}${r.badge?`<em>${txt(r.v)}</em>`:txt(r.v)}</div>`).join('') + `</div></div>`;
    case 'band':  return `<div class="ov-band${it.inset?'':' ov-band--free'}${anchor}"${P} style="${pos(it.x,it.y)};width:${it.w||40}%;${it.inset?`padding-left:${it.inset}%;`:''}${it.pr?`padding-right:${it.pr}%;`:''}--c:${c}">`
                       + `<b>${it.n!==undefined?[].concat(it.n).map(n=>OP.step(n,it.flow)).join(''):''}${txt(it.title)}</b>${it.desc!==undefined?txt(it.desc):''}</div>`;
    case 'chat':  return `<div class="ov-chat${String(it.me)==='left'?' ov-chat--me-left':''}${it.big?' ov-chat--big':''}${it.small?(String(it.small)==='xs'?' ov-chat--xs':' ov-chat--small'):''}${it.h?' ov-chat--fill':''}${anchor}"${P} style="${pos(it.x,it.y)};width:${it.w||28}%;${it.h?`height:${it.h}%;`:''}--c:${c}">`
                       + (it.title!==undefined?`<b class="ov-chat__t">${txt(it.title)}</b>`:'')
                       + (it.msgs||[]).map(m=>{ if (m.sep!==undefined) return `<div class="ov-chat__sep">${txt(m.sep)}</div>`; const ns=[].concat(m.n===undefined?[]:m.n);
                           return `<div class="ov-chat__m ${String(m.side)==='me'?'is-me':'is-ai'}${m.voice?' is-voice':''}">${ns.map(n=>OP.step(n,m.flow||it.flow)).join('')}${txt(m.t)}</div>`; }).join('')
                       + `</div>`;
    case 'inset': return `<figure class="ov-inset${anchor}"${P} style="${pos(it.x,it.y)};width:${it.w||25}%">`
                       + `${txt(it.title,'figcaption')}<img src="${esc(it.src)}" alt="${esc(it.title||'')}" style="aspect-ratio:${it.ratio||'4/3'}"></figure>`;
    default: return '';
  }
};
/* 선의 길: 기본은 꺾은선. round 는 꺾이는 곳을 그만큼(%) 둥글게, curve 는 점들을 지나는 부드러운 곡선 */
const pathD = (p, l) => {
  if (l.curve && p.length > 2) {
    let d = `M${p[0]}`;
    for (let i=0;i<p.length-1;i++){ const p0=p[i-1]||p[i], p1=p[i], p2=p[i+1], p3=p[i+2]||p2;
      d += ` C${p1[0]+(p2[0]-p0[0])/6},${p1[1]+(p2[1]-p0[1])/6} ${p2[0]-(p3[0]-p1[0])/6},${p2[1]-(p3[1]-p1[1])/6} ${p2}`; }
    return d;
  }
  const r = +l.round || 0;
  if (!r || p.length < 3) return 'M' + p.join(' L');
  const unit = (x,y) => { const L=Math.hypot(x,y)||1; return [x/L,y/L,L]; };
  let d = `M${p[0]}`;
  for (let i=1;i<p.length-1;i++){ const a=p[i-1], b=p[i], c=p[i+1];
    const [ux,uy,la]=unit(b[0]-a[0],b[1]-a[1]), [vx,vy,lc]=unit(c[0]-b[0],c[1]-b[1]), k=Math.min(r,la/2,lc/2);
    d += ` L${b[0]-ux*k},${b[1]-uy*k} Q${b} ${b[0]+vx*k},${b[1]+vy*k}`; }
  return d + ` L${p[p.length-1]}`;
};
/* 선은 SVG 한 장에 모은다. 이미지 % 좌표를 그대로 쓰고 굵기는 늘어나지 않게 한다 */
const lines = ov => {
  const ls = ov.filter(it=>String(it.t)==='line'); if (!ls.length) return '';
  return `<svg class="ov-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${ls.map(l=>
    `<path d="${pathD(l.points || [l.from, l.to], l)}" style="--c:${col(l.flow)}" class="${l.dash?'is-dash':''}"/>`).join('')}</svg>`
    + ls.filter(l=>l.arrow).map(l=>{ const p=(l.points||[l.from,l.to]), a=p[p.length-2], b=p[p.length-1];   // 화살촉: 방향은 그린 뒤 맞춘다
      return `<i class="ov-head" data-d="${b[0]-a[0]},${b[1]-a[1]}" style="left:${b[0]}%;top:${b[1]}%;--c:${col(l.flow)}"></i>`; }).join('');
};
OP.overlay = ov => ov && ov.length ? `<div class="ov" aria-hidden="false">${lines(ov)}${ov.filter(it=>String(it.t)!=='line').map(item).join('')}</div>` : '';

/* 설명 층 상자를 이미지가 실제로 그려진 영역(object-fit:cover 로 잘린 영역)에 맞춘다 */
OP.fitOverlay = root => root.querySelectorAll('.pic > .ov').forEach(ov=>{
  const box = ov.parentElement, img = box.querySelector(':scope > img');
  const fit = () => {
    if (!img.naturalWidth) return;
    const W = box.clientWidth, H = box.clientHeight, k = Math.max(W/img.naturalWidth, H/img.naturalHeight);
    const [px,py] = (getComputedStyle(img).objectPosition||'50% 50%').split(' ').map(v=>parseFloat(v)/100);
    const fitC = getComputedStyle(img).objectFit === 'contain', kk = fitC ? Math.min(W/img.naturalWidth, H/img.naturalHeight) : k;
    const ww = img.naturalWidth*kk, hh = img.naturalHeight*kk;
    Object.assign(ov.style, { width:ww+'px', height:hh+'px', left:(W-ww)*(isNaN(px)?.5:px)+'px', top:(H-hh)*(isNaN(py)?.5:py)+'px' });
    ov.querySelectorAll('.ov-head').forEach(hd=>{ const [dx,dy]=hd.dataset.d.split(',').map(Number); hd.style.transform=`translate(-100%,-50%) rotate(${Math.atan2(dy*hh,dx*ww)}rad)`; hd.style.transformOrigin='100% 50%'; });
  };
  if (img.complete) fit(); else img.addEventListener('load', fit, { once:true });
});
})();
