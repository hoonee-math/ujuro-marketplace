/* 이름 = 원페이지 PPTX 템플릿의 그룹 이름을 따른다. 같은 이름으로 PPTX 와 HTML 을 오갈 수 있다 */
(function(){
const {slot,label,list,pic,many,define} = OP;
const ul = (p,o) => `<ul class="list">${list(p.items,o)}</ul>`;
const note = (n,v,d) => slot(n,'tx-note',v,d);
const img = p => p.src ? {src:p.src, pos:p.pos, fit:p.fit, overlay:p.overlay} : undefined;   // 그림 한 장 + 설명 층

/* ── 강조 ── */
const numBody = p => `${label(p.label)}${slot('큰 숫자','tx-num',p.num,[34])}${slot('지표 설명','tx-body',p.desc,[46])}${note('부연 설명',p.note,2)}`;
define('본문_카드_강조_원본형','강조','다크 바탕 + 큰 숫자','card--navy on-navy',numBody);
define('본문_카드_강조_라이트','강조','흰 바탕 + 큰 숫자','card--line',numBody);
define('본문_카드_강조_문장형','강조','다크 바탕 + 핵심 문장','card--navy on-navy',
  p=>`${label(p.label)}${slot('핵심 문장','tx-head',p.head,2)}${note('보조 설명',p.note,2)}`);
define('본문_카드_강조_좌측바','강조','연한 바탕 + 좌측 강조 바','card--tint card--bar',
  p=>`${label(p.label)}${slot('핵심 문장','tx-head',p.head,2)}${note('보조 설명',p.note,1)}`);
define('본문_카드_강조_숫자칩','강조','숫자 좌, 설명 우, 칩','card--navy on-navy card--split',
  p=>`<div class="split__num">${slot('큰 숫자','tx-num',p.num,[84])}</div><i class="split__rule"></i><div class="stack">${label(p.label)}${slot('지표 설명','tx-body',p.desc,2)}<div class="chip">${slot('상태 칩','ctr',p.chip,[70])}</div></div>`);

/* 실적과 목표를 한 카드에 두되 성격을 나눠 보인다: 위는 확인된 숫자 하나와 출처, 아래는 '목표(안)' 표시를 단 목표 칸(goalTag:false 면 표시 없이 칸만) */
define('본문_카드_강조_실적목표','강조','실적 숫자 하나 + 목표(안) 칸 여러 개','card--navy on-navy',
  p=>`${label(p.label)}<div class="fact">${slot('큰 숫자','tx-num',p.num,[30])}<div class="stack">${slot('지표 설명','tx-body',p.desc,2)}${slot('출처','tx-micro',p.src,[80])}</div></div>`
    +(p.goals===false?'':`<div class="goals">${p.goalTag===false?'':`<span class="goals__tag">${slot('목표 표시','',p.goalTag,[100])}</span>`}${many(p.goals,3).map(g=>`<div>${slot('목표 값','tx-item',g.n,[60])}${slot('목표 항목','tx-micro',g.t,[86])}</div>`).join('')}</div>`),true);

/* 숫자보다 짧은 구분 몇 개로 문제를 앞세우고, 그 아래 한 단락으로 풀어 쓴다(근거 수치는 단락 안에) */
define('본문_카드_강조_구분칩','강조','다크 바탕 + 구분 칩 줄 + 풀어 쓴 설명','card--navy on-navy',
  p=>`${label(p.label)}<div class="chiprows chiprows--navy">${many(p.rows,3).map(r=>`<div><span class="chip-k tone-${OP.esc(r.tone||'amber')}">${slot('구분','',r.k,[80])}</span>${slot('내용','tx-body',r.d,[70])}</div>`).join('')}</div>`
    +(p.desc===false?'':`<div class="rule rule--navy"></div>${slot('풀어 쓴 설명','tx-body',p.desc,3)}`)+(p.src?slot('출처','tx-micro',p.src,[70]):''),true);

define('본문_카드_강조_수치행','강조','다크 바탕 + 항목 ··· 수치 행','card--navy on-navy',
  p=>`${label(p.label)}<div class="statrows">${many(p.rows,2).map(r=>`<div>${slot('수치 항목','tx-body',r.t,[70])}<i class="statrows__dots"></i>${slot('수치','tx-stat',r.n,[60])}</div>`).join('')}</div>${slot('지표 설명','tx-body',p.desc,2)}`,true);

/* ── 요약 ── */
define('본문_카드_요약_원본형','요약','연한 바탕 + 글머리','card--tint',p=>label(p.label)+ul(p));
define('본문_카드_요약_라인불릿','요약','흰 바탕 + 테두리 + 글머리','card--line',p=>label(p.label)+ul(p));
define('본문_카드_요약_번호목록','요약','번호 + 제목 + 설명','card--line',
  p=>`${label(p.label)}<div class="rows">${many(p.rows,3).map((r,i)=>`<div><span class="rows__no">${String(i+1).padStart(2,'0')}</span><div class="rows__val">${slot('항목 제목','tx-item',r.t,[42])}${note('설명',r.d,1)}</div></div>`).join('')}</div>`);
define('본문_카드_요약_항목내용','요약','항목과 내용 여러 행','card--line',
  p=>`${label(p.label)}<div class="rows">${many(p.rows,4).map(r=>`<div>${slot('항목','tx-item rows__key',r.t,[78])}${slot('내용','tx-body rows__val',r.d,1)}</div>`).join('')}</div>`);
define('본문_카드_요약_결론근거','요약','결론 한 문장 + 근거','card--tint',
  p=>`${label(p.label)}${slot('결론','tx-head',p.head,1)}<div class="rule"></div>${ul(p,{n:3,keyed:false})}`);

define('본문_카드_요약_제목설명','요약','굵은 제목 + 설명 줄 여러 개','card--tint',
  p=>`${label(p.label)}<div class="keydesc">${many(p.rows,3).map(r=>`<div>${slot('항목 제목','tx-item',r.t,[52])}${slot('설명','tx-body',r.d,1)}</div>`).join('')}</div>`,true);
define('본문_카드_요약_구분칩','요약','구분 칩 + 한 줄 설명','card--line',
  p=>`${label(p.label)}<div class="chiprows">${many(p.rows,4).map(r=>`<div><span class="chip-k tone-${OP.esc(r.tone||'cool')}">${slot('구분','',r.k,[80])}</span>${slot('내용','tx-body',r.d,1)}</div>`).join('')}</div>`,true);
/* 역할 나누기: 묶음(예: AI / 사람)마다 이름표를 세로로 세우고, 옆에 구분 칩 + 한 줄 설명(줄마다 s 를 주면 작은 둘째 줄, handoff 를 주면 묶음 사이에 아래 화살표와 넘기는 일). 묶음이 남는 높이를 나눠 가진다 */
define('본문_카드_요약_역할분담','요약','묶음 이름표 + 구분 칩 줄 (누가 무엇을 맡는지)','card--line',
  p=>`${label(p.label)}<div class="roles">${many(p.groups,2).map((g,gi)=>(gi&&p.handoff!==undefined?`<div class="roles__hand"><i></i>${slot('넘김','',p.handoff,[50])}</div>`:'')+`<div class="roles__g g-${OP.esc(g.tone||'cool')}"><span class="roles__name tone-${OP.esc(g.tone||'cool')}">${slot('묶음 이름','',g.name,[70])}</span><div class="chiprows">${many(g.rows,3).map(r=>`<div><span class="chip-k tone-${OP.esc(r.tone||g.chip||'cool')}">${slot('구분','',r.k,[80])}</span>${r.s!==undefined?`<div class="roles__txt">${slot('내용','tx-body',r.d,1)}${slot('보조 설명','tx-micro',r.s,[86])}</div>`:slot('내용','tx-body',r.d,1)}</div>`).join('')}</div></div>`).join('')}</div>`,true);
define('본문_카드_요약_가로칸','요약','세로선으로 나눈 가로 칸 (핵심어 + 짧은 설명)','card--line',
  p=>`${label(p.label)}<div class="hcols">${many(p.cols,3).map(c=>`<div>${slot('핵심어','tx-item',c.t,[80])}${slot('보조 설명','tx-micro',c.d,[90])}</div>`).join('')}</div>`,true);

/* ── 이미지 설명 ── */
define('본문_카드_이미지_원본형','이미지','이미지 2 + 글머리 + 타일 2','card--line',
  p=>`${label(p.label)}<div class="pics">${[0,1].map(i=>`<figure>${pic('이미지 '+(i?'우':'좌'),(p.src||[])[i])}${slot('이미지 캡션','tx-cap',(p.caps||[])[i],[56])}</figure>`).join('')}</div><ul class="list">${list(p.items,{n:4,keyed:false})}</ul><div class="tiles">${many(p.tiles,2).map((t,i)=>`<div class="tile">${slot('타일 라벨','tx-tag',t.l,[40])}${slot('핵심어','tx-item',t.t,[76])}${slot('보조 설명','tx-micro',t.d,[94])}</div>`).join('')}</div>`);
define('본문_카드_이미지_번호목록','이미지','사진 2 + 번호 목록(번호 줄기)','card--line',
  p=>`${label(p.label)}<div class="pics pics--fit">${[0,1].map(i=>`<figure>${pic('이미지 '+(i?'우':'좌'),(p.src||[])[i]?{src:p.src[i],fit:'contain'}:undefined)}${slot('이미지 캡션','tx-cap',(p.caps||[])[i],[56])}</figure>`).join('')}</div><div class="numrows">${many(p.rows,3).map((r,i)=>`<div>${OP.step?OP.step(i+1,p.flow):''}<div class="numrows__body">${slot('항목 제목','tx-item',r.t,[42])}${note('설명',r.d,1)}</div></div>`).join('')}</div>`,true);
define('본문_카드_이미지_1장설명','이미지','이미지 1장 + 글머리','card--line',
  p=>`${label(p.label)}${pic('이미지',img(p))}${slot('이미지 캡션','tx-cap',p.cap,false)}<ul class="list">${list(p.items,{n:3})}</ul>`);
define('본문_카드_이미지_좌이미지','이미지','이미지 좌 + 글 우','card--line card--side',
  p=>`${pic('이미지',img(p))}<div class="stack">${label(p.label)}${slot('제목','tx-item',p.head,[64])}${note('설명',p.note,3)}</div>`);
define('본문_카드_이미지_썸네일3','이미지','이미지 3열 + 공통 설명','card--line',
  p=>`${label(p.label)}<div class="pics">${many(p.caps,3).map((c,i)=>`<figure>${pic('이미지 '+(i+1),(p.src||[])[i])}${slot('이미지 캡션','tx-cap',OP.isText(c)?c:undefined,[60])}</figure>`).join('')}</div>${note('설명',p.note,1)}`);
define('본문_카드_이미지_캡션띠','이미지','이미지 + 하단 다크 캡션','card--line card--flush',
  p=>`${pic('이미지',img(p))}<div class="cap-band on-navy">${label(p.label)}${slot('이미지 설명','tx-body',p.note,1)}</div>`);
define('본문_이미지카드','이미지','대표 이미지 (제목 + 그림)','card--line imgcard',
  p=>label(p.label)+pic('본문_이미지카드_이미지',img(p)));
define('본문_이미지카드_설명패널','이미지','대표 이미지 + 오른쪽 설명 패널','card--line imgcard',
  p=>`${label(p.label)}<div class="imgcard__row">${pic('본문_이미지카드_이미지',img(p))}<div class="imgcard__panel on-navy">${many(p.panel,4).map(r=>`<div>${slot('패널 제목','tx-item',r.t,[58])}${slot('패널 설명','tx-note',r.d,2)}</div>`).join('')}</div></div>`,true);

/* ── 대화: 메신저 화면처럼 주고받는 말. side 가 없으면 첫 말부터 사람·AI 를 번갈아 놓는다.
   말에 n(과 flow)을 주면 말풍선 모서리에 번호 줄기 표가 붙는다. 대화 창이 남는 높이를 가져간다 ── */
define('본문_카드_대화_메신저','대화','메신저처럼 주고받는 말풍선','card--line',
  p=>`${label(p.label)}<div class="chat">${many(p.msgs,5).map((m,i)=>{const me=m.side?String(m.side)==='me':i%2===0;
    return `<div class="chat__msg ${me?'is-me':'is-ai'}"><div class="chat__who">${m.n!==undefined&&OP.step?OP.step(m.n,m.flow||p.flow):''}${slot('화자','tx-micro',m.who,[24])}</div><div class="chat__bubble">${slot('말','tx-body',m.t,[92,56])}</div></div>`}).join('')}</div>${note('설명',p.note,false)}`,true);

/* ── 표: 프레임과 표를 한 컴포넌트로 묶는다 (PPTX 는 표를 그룹에 넣을 수 없어 둘로 나뉘어 있었다)
   강조는 열 위치가 아니라 내용이 정한다.
   - 첫 열은 행 제목(th). 강조가 아니라 그 행의 이름이다
   - focus: 강조할 열(머리 칸 이름 또는 번호). 우리 제안 쪽 열 하나에만 쓴다. 내용에 없으면 아무 열도 강조하지 않는다
     (o.focus 는 스켈레톤에서만 보이는 견본 위치)
   - 칸 하나만 강조할 때는 글에 **굵게**
   - 평가 열(o.badge)은 배지. 칸 값을 {v:'동등 이상', tone:'mute'} 로 주면 배지 색이 바뀐다 (기본은 우위 = 초록) */
const table = (p,o) => {
  const cols = p.cols||o.cols, sample = typeof p.rows==='number'||!p.rows;
  const rows = sample ? Array(p.rows||o.rows||4).fill(null) : p.rows, head = p.head||[];
  const focus = p.focus!==undefined ? (typeof p.focus==='number' ? p.focus : head.findIndex(h=>String(h)===String(p.focus))) : sample&&!p.head ? o.focus : -1;
  const cell = (r,c,raw) => {
    const obj = raw&&typeof raw==='object'&&!(raw instanceof String), v = obj ? raw.v : raw;
    const cls=[]; if(c===focus)cls.push('is-focus'); if((o.num||[]).includes(c))cls.push('num');
    if(o.cellCls){const x=o.cellCls(r,c);x&&cls.push(x)}
    let s = slot(c===o.badge?'평가':c?'칸':'행 제목','',v,p.lines&&c>0?p.lines:[c?82:70]);
    if(o.wrap) s=o.wrap(r,c,s);
    if(c===o.badge) s=`<span class="badge ${obj&&raw.tone?'badge--'+raw.tone:''}">${s}</span>`;
    return c ? `<td class="${cls.join(' ')}">${s}</td>` : `<th scope="row" class="${cls.join(' ')}">${s}</th>`;
  };
  const hcls = c => [c===focus?'is-focus':'', (o.num||[]).includes(c)?'num':''].join(' ').trim();
  return `<div class="tblwrap"><table class="tbl ${o.cls||''}"><colgroup>${cols.map(w=>`<col style="width:${w}%">`).join('')}</colgroup><thead><tr>${cols.map((_,c)=>`<th scope="col" class="${hcls(c)}">${slot(c?'머리 칸':'행 머리','',head[c],[58])}</th>`).join('')}</tr></thead><tbody>${rows.map((row,r)=>`<tr class="${o.sum&&r===rows.length-1?'sum':''}">${cols.map((_,c)=>cell(r,c,row?row[c]:undefined)).join('')}</tr>`).join('')}</tbody></table></div>`;
};
const tdef = (nm,desc,o,tail) => define('본문_카드_표프레임_'+nm,'표',desc,'card--line',p=>label(p.label)+table(p,o)+(tail?tail(p):''));
const em = p => slot('요약 문구','tx-em',p.sum,[70]);
tdef('원본형','비교표 + 평가 배지 + 요약 문구',{cols:[18,30,34,18],rows:3,cls:'tbl--keytint',focus:2,badge:3},em);
tdef('2열','항목과 내용 2열',{cols:[32,68],cls:'tbl--keytint'});
tdef('비교','구분, 기존, 신규 (focus 열이 신규)',{cols:[20,40,40],cls:'tbl--tone',focus:2});
tdef('수치','숫자 열 우측 정렬',{cols:[46,27,27],num:[1,2]});
tdef('와이드','2칸 폭 5열 비교표',{cols:[16,21,21,21,21],focus:3});
tdef('컬러_원본형','남색 머리 + 강조 열 + 평가',{cols:[18,30,34,18],cls:'tbl--navyhead',focus:2,badge:3});
tdef('컬러_히트맵','한 색의 농도',{cols:[31,23,23,23],cellCls:(r,c)=>c?'heat'+[[2,4,1],[1,3,4],[3,1,2],[4,2,3]][r%4][c-1]:''});
tdef('컬러_상태','상태 칸 색 구분',{cols:[26,48,26],cellCls:(r,c)=>c===2?['hl','warm','cool','hl'][r%4]:''});
tdef('컬러_합계','합계 행 강조',{cols:[46,27,27],num:[1,2],sum:true});
tdef('컴팩트_배지설명','컴팩트 + 배지 + 설명',{cols:[12,30,37,21],cls:'tbl--navyhead tbl--compact',focus:2,badge:3},em);
tdef('컴팩트_점설명','컴팩트 + 상태 점 + 설명 박스',{cols:[30,44,26],cls:'tbl--compact',wrap:(r,c,s)=>c?s:`<span class="cellrow"><i class="dot ${['','dot--amber','dot--mute',''][r%4]}"></i>${s}</span>`},p=>`<div class="bar">${slot('설명 박스','tx-micro',p.sum,[72])}</div>`);

/* ── 프로세스: 단계 수는 steps 로 바꾼다 ── */
const barOf = (n,v,d,tone) => v===false ? '' : `<div class="bar${tone?' bar--'+OP.esc(tone):''}">${slot(n,'tx-item',v,d)}</div>`;   // tone: navy = 결론 띠(남색, 가운데)
define('본문_카드_프로세스_박스4','프로세스','박스 + 화살표 + 설명 바','card--line',
  p=>`${label(p.label)}<div class="steps">${many(p.steps,4).map(s=>`<div class="step-box ctr">${slot('단계명','tx-item',s.t,[72])}${note('짧은 설명',s.d,p.lines||2)}</div>`).join('')}</div>${barOf('설명',p.sum,[62],p.sumTone)}`);
define('본문_카드_프로세스_쉐브론3','프로세스','쉐브론 + 설명 + 요약 바','card--line',
  p=>`${label(p.label)}<div class="steps steps--chev">${many(p.steps,3).map(s=>`<div class="ctr">${slot('단계명','tx-item',s.t,[64])}</div>`).join('')}</div><div class="steps steps--text">${many(p.steps,3).map(s=>`<div>${note('단계 설명',s.d,p.lines||2)}</div>`).join('')}</div>${barOf('요약 바',p.sum,[56])}`);
define('본문_카드_프로세스_세로4','프로세스','세로 타임라인','card--line',
  p=>`${label(p.label)}<div class="vline">${list(p.items,{n:4,tag:'div'})}</div>`);
define('본문_카드_프로세스_점4','프로세스','가로 타임라인','card--line',
  p=>`${label(p.label)}<div class="hline">${many(p.steps,4).map((s,i)=>`<div class="ctr"><div class="hline__no">${String(i+1).padStart(2,'0')}</div>${slot('단계명','tx-item',s.t,[66])}${note('설명',s.d,p.lines||1)}</div>`).join('')}</div>`);

/* ── 지표: 근거가 되는 실제 수치가 있을 때만 쓴다 ── */
const met = (m,sub) => `<div class="met ${m.hl?'is-hl':''}">${slot('숫자','tx-metric ctr',m.n,[62])}${slot('지표명','tx-item ctr',m.t,[74])}${sub?slot('보조 설명','tx-micro ctr',m.d,[86]):''}</div>`;
const mdef = (nm,desc,cls,mcls,sub,noteCls) => define('본문_지표_컴팩트_'+nm,'지표',desc,cls,
  p=>`${label(p.label)}<div class="mets ${mcls}">${many(p.mets,4).map(m=>met(m,sub)).join('')}</div>${slot('주석',noteCls,p.note,[82])}`);
mdef('원본형','타일 + 주석, 작은 글자','card--line small','',true,'tx-micro');
mdef('중간형','같은 구성, 중간','card--line','',true,'tx-micro');
mdef('가독형','같은 구성, 크게','card--line','mets--lg',true,'tx-item');
mdef('타일4_주석','타일(보조 설명 없음) + 주석','card--line','',false,'tx-item');
define('본문_지표_컴팩트_4열구분','지표','구분선 4열','card--line',
  p=>`${label(p.label)}<div class="mets mets--rule">${many(p.mets,4).map(m=>`<div class="ctr">${slot('숫자','tx-metric ctr',m.n,[58])}${slot('지표명','tx-note ctr',m.t,[76])}</div>`).join('')}</div>`);
define('본문_지표_컴팩트_스트립4','지표','한 줄 스트립','card--navy on-navy',
  p=>`<div class="mets mets--strip">${many(p.mets,4).map(m=>met(m,false)).join('')}</div>`);
})();
