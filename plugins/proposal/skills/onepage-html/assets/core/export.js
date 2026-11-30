/* 화면 배치 내보내기: 그려진 한 장(.page)을 PowerPoint 가 다시 그릴 수 있는 도형 목록(pt 단위)으로 바꾼다.
   scripts/onepage-export.mjs 가 ?export=<버전> 으로 열어 #op-export 의 JSON 을 읽고, onepage-pptx.ps1 이 그린다.
   - box  : 바탕색·테두리·둥근 모서리가 있는 상자(카드, 칩, 말풍선, 띠, 번호 원 등)
   - text : 글 한 덩어리. 화면에서 줄이 바뀐 자리를 그대로 담는다(lines → runs)
   - img  : 그림. object-fit:cover 로 잘린 부분은 crop(비율)로
   - tri  : CSS 테두리로 그린 작은 삼각형(단계 화살표, 넘김 표시)
   - line : 점선 구분선 등
   카드(section.card)마다 group 에 컴포넌트 이름(data-name)을 단다. 헤더·푸터 글은 head 로 따로 넘긴다(템플릿 자리에 넣는다). */
(function(){
const OP = window.OP;
const rgba = s => {
  s = String(s);
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(x=>parseFloat(x)); return {r:p[0], g:p[1], b:p[2], a:p.length>3?p[3]:1}; }
  const c = s.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);   // color-mix() 결과
  if (c) return {r:+c[1]*255, g:+c[2]*255, b:+c[3]*255, a: c[4]!==undefined ? +c[4] : 1};
  return null;
};
const hex = c => '#'+[c.r,c.g,c.b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const color = s => { const c = rgba(s); return c && c.a > 0.02 ? {hex:hex(c), a:+c.a.toFixed(2)} : null; };
const visible = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.02; };
const BOXY = cs => color(cs.backgroundColor) || ['Top','Right','Bottom','Left'].some(s => parseFloat(cs['border'+s+'Width']) > 0 && color(cs['border'+s+'Color']));

OP.exportLayout = (page) => {
  const P = page.getBoundingClientRect(), k = 841.89 / P.width;           // px → pt (A4 가로 폭)
  const R = r => ({x:+((r.left-P.left)*k).toFixed(2), y:+((r.top-P.top)*k).toFixed(2), w:+(r.width*k).toFixed(2), h:+(r.height*k).toFixed(2)});
  const pt = v => +(parseFloat(v)*k).toFixed(2);
  const out = [], used = new WeakSet();
  let group = null;

  const boxOf = (el, cs) => {
    const r = el.getBoundingClientRect(); if (r.width < .5 || r.height < .5) return;
    const sides = ['Top','Right','Bottom','Left'].map(s => ({w:parseFloat(cs['border'+s+'Width'])||0, c:color(cs['border'+s+'Color']), st:cs['border'+s+'Style']}));
    const same = sides.every(s => s.w === sides[0].w && (s.c&&s.c.hex) === (sides[0].c&&sides[0].c.hex) && s.st === sides[0].st);
    const fill = color(cs.backgroundColor), rad = Math.max(...['TopLeft','TopRight','BottomRight','BottomLeft'].map(c => parseFloat(cs['border'+c+'Radius']) || 0));   // 말풍선처럼 한 모서리만 뾰족해도 둥근 상자로
    const full = cs.borderRadius && /50%/.test(cs.borderRadius) || rad >= Math.min(r.width, r.height)/2 - .5;
    const b = {t:'box', ...R(r), group, fill, r: full ? 'full' : pt(rad)};
    if (same && sides[0].w > 0 && sides[0].c && sides[0].st !== 'none') Object.assign(b, {stroke:sides[0].c, sw:pt(sides[0].w), dash: sides[0].st === 'dashed', dot: sides[0].st === 'dotted'});
    const drawn = !!(fill || b.stroke); if (drawn) out.push(b);
    if (!same) sides.forEach((s,i) => { if (!(s.w > 0 && s.c && s.st !== 'none')) return;            // 한쪽만 있는 테두리는 선으로
      const q = R(r), L = {t:'line', group, stroke:s.c, sw:pt(s.w), dash:s.st==='dashed', dot:s.st==='dotted'};
      if (i===0) Object.assign(L,{x1:q.x,y1:q.y,x2:q.x+q.w,y2:q.y}); if (i===2) Object.assign(L,{x1:q.x,y1:q.y+q.h,x2:q.x+q.w,y2:q.y+q.h});
      if (i===3) Object.assign(L,{x1:q.x,y1:q.y,x2:q.x,y2:q.y+q.h}); if (i===1) Object.assign(L,{x1:q.x+q.w,y1:q.y,x2:q.x+q.w,y2:q.y+q.h});
      out.push(L); });
    return drawn ? b : null;
  };

  // 글 한 덩어리: 글자마다 위치를 재서 화면의 줄바꿈을 그대로 옮긴다.
  // deep 이면 상자 없는 블록(제목·설명 줄 등)까지 내려가 문단으로 나눈다(줄마다 blk·lh·base·align)
  const textOf = (el, deep) => {
    const lines = []; let line = null, blkN = 0;
    const blockInfo = (b) => { const c = getComputedStyle(b);
      return {id: ++blkN, lh: c.lineHeight === 'normal' ? parseFloat(c.fontSize)*1.2 : parseFloat(c.lineHeight),
        align: c.textAlign === 'center' ? 'c' : (c.textAlign === 'right' || c.textAlign === 'end') ? 'r' : 'l'}; };
    const walk = (n, inh, blk) => {
      if (n.nodeType === 3) { used.add(n);
        const s = n.textContent; if (!s) return;
        const rg = document.createRange();
        for (let i=0; i<s.length; i++) {
          rg.setStart(n, i); rg.setEnd(n, i+1); const rr = rg.getClientRects()[0]; if (!rr) continue;
          const mid = (rr.top + rr.bottom) / 2;                              // 글자 가운데가 지금 줄 아래로 내려가면 새 줄(크기가 다른 글자는 같은 줄)
          if (!line || mid > line.bottom || line.blk.id !== blk.id && mid > line.top) { line = {runs:[], top:rr.top, bottom:rr.bottom, left:rr.left, right:rr.right, blk, msz:0}; lines.push(line); }
          line.right = Math.max(line.right, rr.right); line.left = Math.min(line.left, rr.left); line.top = Math.min(line.top, rr.top); line.bottom = Math.max(line.bottom, rr.bottom);
          if (s[i].trim()) line.msz = Math.max(line.msz, inh.px);
          const last = line.runs[line.runs.length-1];
          if (last && last.c === inh.c && last.b === inh.b && last.sz === inh.sz && last.i === inh.i) last.s += s[i];
          else line.runs.push({s:s[i], c:inh.c, b:inh.b, sz:inh.sz, i:inh.i});
        }
        return;
      }
      if (n.nodeType !== 1 || !visible(n)) return;
      const cs = getComputedStyle(n);
      const isBlock = /^(flex|block|grid|list-item|table)$/.test(cs.display) || /^inline-(flex|block|grid)$/.test(cs.display);
      if (n !== el && (cs.position === 'absolute' || BOXY(cs) || isBlock && !deep)) return;   // 따로 그리는 것
      if (n.tagName === 'BR') { line = null; return; }
      const me = {c: color(cs.color)?.hex || '#000000', b: +cs.fontWeight >= 600, sz: pt(cs.fontSize), px: parseFloat(cs.fontSize), i: cs.fontStyle === 'italic'};
      const nb = (n === el || isBlock && deep) ? blockInfo(n) : blk;
      n.childNodes.forEach(c => walk(c, me, nb));
    };
    walk(el, null, null);
    const keep = lines.filter(l => l.runs.some(r => r.s.trim()));
    if (!keep.length) return;
    const L = keep.map(l => ({runs: l.runs.map(r => ({...r})), x:+((l.left-P.left)*k).toFixed(2), w:+((l.right-l.left)*k).toFixed(2),
      blk: l.blk.id, lh: pt(l.blk.lh), align: l.blk.align, base: +((l.bottom - .212*(l.msz||0) - P.top)*k).toFixed(2), top: +((l.top-P.top)*k).toFixed(2)}));
    L.forEach(l => { l.runs[0].s = l.runs[0].s.replace(/^\s+/,''); const z=l.runs[l.runs.length-1]; z.s = z.s.replace(/\s+$/,''); });
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const pl = parseFloat(cs.paddingLeft)||0, pr = parseFloat(cs.paddingRight)||0;
    const x0 = Math.min(...L.map(l=>l.x)), x1 = Math.max(...L.map(l=>l.x+l.w));
    return ({t:'text', group, x:+x0.toFixed(2), y:Math.min(...L.map(l=>l.top)), w:+(x1-x0).toFixed(2),
      bx: R(r).x + pl*k, bw: (r.width-pl-pr)*k, align: L[0].align, lh: L[0].lh,
      ls: cs.letterSpacing === 'normal' ? 0 : pt(cs.letterSpacing),
      paras: L.map(l => ({blk:l.blk, lh:l.lh, align:l.align, base:l.base, x:l.x})), lines: L.map(l => l.runs)});
  };
  // 상자가 글을 통째로 품는가: 안에 따로 그릴 것(상자·그림·절대 위치)이 없고, 글 블록들이 위아래로만 쌓여 있으면 그렇다
  const ownsText = (el) => {
    if (!el.innerText || !el.innerText.trim()) return false;
    if (el.matches('section.card')) return false;                      // 카드는 바탕 상자와 글을 따로 둔다
    const blocks = [], sep = [];
    const scan = (n) => { for (const d of n.children) { if (!visible(d)) continue; const c = getComputedStyle(d);
      if (d.tagName === 'BR') continue;
      if (d.tagName === 'IMG' || d.tagName === 'svg' || d.tagName === 'I' && !d.textContent.trim()) return false;
      if (c.position === 'absolute' || BOXY(c) || d.matches('.ov-chat__sep,.roles__hand')) { sep.push(d); continue; }   // 점선 구분 글·넘김 표시도 따로       // 번호 원 같은 작은 상자는 따로 그리고, 글에서는 뺀다
      if (!/^inline$/.test(c.display) && d.textContent.trim()) blocks.push(d.getBoundingClientRect());
      if (scan(d) === false) return false; } };
    if (scan(el) === false) return false;
    if (!(el.innerText || '').trim() || [...el.querySelectorAll('*')].every(d => sep.some(x => x.contains(d))) && ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
    for (let i=0;i<blocks.length;i++) for (let j=i+1;j<blocks.length;j++) { const a=blocks[i], b=blocks[j];
      const yo = Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top), xo = Math.min(a.right,b.right) - Math.max(a.left,b.left);
      if (yo > 2 && xo < 1) return false; }                            // 나란히 놓인 블록(가로 배치)은 나눠 그린다
    return {sep};
  };

  const tri = (x, y, w, h, dir, c) => out.push({t:'tri', group, x, y, w, h, dir, fill:c});

  const visit = (el) => {
    if (!visible(el)) return;
    const cs = getComputedStyle(el);
    const prev = group;
    if (el.matches('section.card')) group = el.dataset.name;
    if (el.tagName === 'IMG') {
      const r = el.getBoundingClientRect(), b = R(r), nw = el.naturalWidth, nh = el.naturalHeight;
      let crop = null;
      if (cs.objectFit === 'cover' && nw && nh) {                         // 잘린 비율(왼·위·오른·아래)
        const s = Math.max(r.width/nw, r.height/nh), dw = nw*s, dh = nh*s;
        const [px,py] = (cs.objectPosition||'50% 50%').split(' ').map(v=>parseFloat(v)/100);
        const ox = (dw - r.width) * (isNaN(px)?.5:px), oy = (dh - r.height) * (isNaN(py)?.5:py);
        crop = {l: ox/dw, t: oy/dh, r: (dw - r.width - ox)/dw, b: (dh - r.height - oy)/dh};
      }
      out.push({t:'img', group, ...b, src: el.src, crop});
      group = prev; return;
    }
    if (el.tagName === 'svg') { group = prev; return; }                   // 선 SVG 는 지금 쓰지 않는다
    const box = (el.clientWidth === 0 && el.clientHeight === 0 && el.tagName === 'I') ? null : boxOf(el, cs);   // 테두리로 그린 삼각형(크기 0)은 상자로 그리지 않는다
    // CSS 로 그린 삼각형·구분선
    if (el.matches('.roles__hand>i')) { const b = R(el.getBoundingClientRect()); tri(b.x, b.y, pt(10), pt(6), 'down', color(cs.borderTopColor)); }
    if (el.matches('.step-box+.step-box')) { const b = R(el.getBoundingClientRect()); tri(b.x - pt(8), b.y + b.h/2 - pt(3), pt(4.5), pt(6), 'right', {hex:'#8b97ad', a:1}); }
    if (el.matches('.ov-chat__sep')) { const b = R(el.getBoundingClientRect()), tx = el.firstElementChild || el;
      const rg = document.createRange(); rg.selectNodeContents(el); const tr = R(rg.getBoundingClientRect());
      const c = {hex:'#d0d7e8', a:1}, y = b.y + b.h/2;
      out.push({t:'line', group, x1:b.x, y1:y, x2:tr.x - pt(4), y2:y, stroke:c, sw:pt(.75), dash:true});
      out.push({t:'line', group, x1:tr.x + tr.w + pt(4), y1:y, x2:b.x + b.w, y2:y, stroke:c, sw:pt(.75), dash:true}); }
    // 상자가 글을 통째로 품으면 글을 상자 안에 넣는다(번호 원·칩·머리말·띠 등). 아니면 글은 따로 한 덩어리로
    if (box && !box.stroke && !box.text) {                               // 그림이 통째로 덮는 바탕 상자는 그리지 않는다
      const r0 = el.getBoundingClientRect();
      const cover = [...el.children].some(c => c.tagName === 'IMG' && visible(c) && (r => r.left <= r0.left+1 && r.top <= r0.top+1 && r.right >= r0.right-1 && r.bottom >= r0.bottom-1)(c.getBoundingClientRect()));
      if (cover) out.splice(out.indexOf(box), 1);
    }
    const own = box && ownsText(el);
    if (own) { const t = textOf(el, true);
      if (t) { const p = s => parseFloat(cs[s])*k; box.text = {...t, pad:{l:p('paddingLeft'), r:p('paddingRight'), t:p('paddingTop'), b:p('paddingBottom')}}; }
      own.sep.forEach(visit); group = prev; return; }
    if ([...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() && !used.has(n))) { const t = textOf(el, false); if (t) out.push(t); }
    [...el.children].forEach(visit);
    group = prev;
  };
  const main = page.querySelector('.page-main') || page;
  visit(main);
  const head = {};
  page.querySelectorAll('[data-slot]').forEach(el => { if (el.closest('.page-head,.page-foot')) head[el.dataset.slot.replace(/ · .*$/,'')] = el.innerText.trim(); });
  return {size:{w:841.89, h:595.28}, head, items: out};
};
})();
