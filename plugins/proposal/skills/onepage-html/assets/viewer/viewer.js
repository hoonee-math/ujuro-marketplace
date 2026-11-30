(function(){
const q = new URLSearchParams(location.search);
if (q.has('export')) {              // scripts/onepage-pptx.mjs 가 쓰는 배치 내보내기 모드
  const v = OP.versions.find(x=>x.id===q.get('export')) || OP.versions[0];
  document.body.className = 'check'; document.body.innerHTML = OP.renderPage(v, 'fill'); OP.draw(document.body);
  const done = () => { OP.draw(document.body); const pre=document.createElement('pre'); pre.id='op-export'; pre.hidden=true; pre.textContent=JSON.stringify(OP.exportLayout(document.querySelector('.page'))); document.body.append(pre); };
  const imgs=[...document.images].filter(i=>!i.complete); if (!imgs.length) done(); else { let k=imgs.length; const one=()=>{ if(--k===0) done(); }; imgs.forEach(i=>{ i.addEventListener('load',one,{once:true}); i.addEventListener('error',one,{once:true}); }); }
  return;
}
if (q.has('check')) {               // scripts/onepage-check.mjs 가 쓰는 점검 모드
  const v = OP.versions.find(x=>x.id===q.get('check')) || OP.versions[0];
  document.body.className = 'check'; document.body.innerHTML = OP.renderPage(v, q.get('mode')||'sk'); OP.draw(document.body);
  const done = () => { const pre=document.createElement('pre'); pre.id='op-check'; pre.hidden=true; pre.textContent=JSON.stringify(OP.audit()); document.body.append(pre); };
  const imgs=[...document.images].filter(i=>!i.complete); if (!imgs.length) done(); else { let k=imgs.length; const one=()=>{ if(--k===0){ OP.draw(document.body); done(); } }; imgs.forEach(i=>{ i.addEventListener('load',one,{once:true}); i.addEventListener('error',one,{once:true}); }); }
  return;
}
const $ = s => document.querySelector(s), book=$('.book'), stage=$('.stage'), V=OP.versions;
const MODES=['sk','guide','fill'];
let cur=0, mode=sessionStorage.getItem('op-mode')||OP.startMode||(OP.startFilled?'fill':'sk');   // 새로고침해도 보던 보기를 유지한다
const title = () => { document.title = OP.topic + ' 원페이지'; $('#topic').textContent = OP.topic; };
const tabs = () => $('#tabs').innerHTML = V.map((v,i)=>`<button data-go="${i}" title="${OP.esc((OP.forms[v.form]||{}).desc||'')}">${OP.esc(v.id)} ${OP.esc(v.name)}</button>`).join('');
const draw = () => { book.innerHTML = V.map(v=>`<div class="sheet">${OP.renderPage(v,mode)}</div>`).join(''); OP.draw(book); show(); };
const fit = () => { const k=Math.min((stage.clientWidth-(document.querySelector('.op-edit')?220:28))/book.offsetWidth,(stage.clientHeight-28)/book.offsetHeight);
  book.style.transform=`scale(${k}) translate(-50%,-50%)`; };
const idx = () => V.findIndex(v=>'#'+v.id===decodeURIComponent(location.hash));
const show = () => {
  book.querySelectorAll('.sheet').forEach((d,i)=>d.classList.toggle('is-on',i===cur));
  document.querySelectorAll('[data-go]').forEach(b=>b.setAttribute('aria-current',+b.dataset.go===cur));
  $('#prev').disabled=cur===0; $('#next').disabled=cur===V.length-1;
  document.querySelectorAll('[data-mode]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.mode===mode); if(b.dataset.mode==='fill')b.disabled=!OP.contents[V[cur].content];});
  history.replaceState(null,'','#'+V[cur].id);
  dispatchEvent(new CustomEvent('op:show'));
};
const go = to => { if(to<0||to>=V.length||to===cur) return; cur=to; show(); };
const setMode=m=>{ if(m==='fill'&&!OP.contents[V[cur].content])m='sk'; mode=m; sessionStorage.setItem('op-mode',m); draw(); };
const cycle=()=>setMode(MODES[(MODES.indexOf(mode)+1)%MODES.length]);
const names=()=>$('#names').setAttribute('aria-pressed',document.body.classList.toggle('show-names'));
const printOne = all => { document.body.classList.toggle('print-all', !!all); print(); };
/* 편집기(viewer/editor.js)가 쓰는 연결점 */
OP.view = { get cur(){return cur}, get mode(){return mode}, version:()=>V[cur], go, setMode, draw,
  refresh:(to)=>{ tabs(); title(); if(to!==undefined) cur=Math.max(0,Math.min(to,V.length-1)); draw(); } };
title(); tabs(); cur=Math.max(0,idx()); draw(); fit();
addEventListener('resize',fit);
addEventListener('hashchange',()=>go(idx()));
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-go]');b&&go(+b.dataset.go)});
['#prev','.edge--prev'].forEach(s=>$(s).onclick=()=>go(cur-1));
['#next','.edge--next'].forEach(s=>$(s).onclick=()=>go(cur+1));
$('#names').onclick=names; document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
$('#print').onclick=()=>printOne(false); $('#printAll').onclick=()=>printOne(true);
addEventListener('keydown',e=>{ if(e.ctrlKey||e.metaKey||e.altKey)return;
  const t=document.activeElement; if(t&&(t.isContentEditable||/INPUT|TEXTAREA/.test(t.tagName)))return;   // 글을 고치는 중에는 단축키를 쓰지 않는다
  if(['ArrowRight','PageDown'].includes(e.key)){e.preventDefault();go(cur+1)}
  else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(cur-1)}
  else if(e.key==='Home')go(0); else if(e.key==='End')go(V.length-1);
  else if(e.code==='KeyN')names(); else if(e.code==='KeyT')cycle(); });
})();
