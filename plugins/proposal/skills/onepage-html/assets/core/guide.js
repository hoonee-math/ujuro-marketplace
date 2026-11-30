/* 안내문 보기: 스켈레톤 대신 칸마다 "무엇을 어떻게 쓰는지"를 글로 채운다.
   칸 이름으로 문구 후보를 고르고(짧은 것 → 긴 것), 화면에 그린 뒤 그 칸의 줄 수를 넘지 않고
   짧은 꼬리 줄바꿈이 생기지 않는 가장 긴 후보를 남긴다(OP.fitGuide). */
(function(){
const OP = window.OP;
/* 여러 줄 칸에 쓰는 문장. 앞에서부터 이어 붙여 칸을 채운다 */
const BODY = ['카드 제목을 뒷받침하는 설명을 작성합니다',
  '내용이 길어질 경우에는 이와 같이 두 줄을 꽉 채워 작성합니다',
  '한두 글자만 다음 줄로 넘어가면 문구를 다듬거나 사실에 기반한 설명을 보강합니다',
  '같은 말을 반복해 자리를 채우지 않습니다'];
const acc = (list, sep='. ') => list.map((_,i)=>list.slice(0,i+1).join(sep));
const body = first => acc([first||BODY[0], ...BODY.slice(1)]);
const G = {
  '헤더_키커(분류)': ['과제 분야 · 문서 성격'],
  '헤더_제목': ['제안서의 주제를 설명하는 제목', '제안서의 주제를 한 줄로 설명할 수 있는 제목을 작성합니다'],
  '헤더_부제': ['English Name  |  핵심 특징을 보충하는 부제', 'English Name  |  제목에 담지 못한 핵심 특징을 한 줄로 보충하는 부제'],
  '헤더_과제유형': ['과제 유형', '과제 유형 (예: 장비 제작 + SW 개발)'],
  '헤더_핵심목표': ['이 과제로 입증할 핵심 목표'],
  '푸터_핵심문구': ['제안 전체를 한 문장으로 맺는 핵심 문구'],
  '푸터_문서정보': ['과제명 · 1-page Summary · 2026.00'],
  '섹션 라벨': ['카드 제목'],
  '큰 숫자': ['0.00^^건^^'],
  '숫자': ['00%'],
  '지표 설명': ['숫자가 뜻하는 지표 이름'],
  '지표명': ['지표 이름'],
  '보조 설명': ['측정 조건', ...body('숫자나 문장을 보충하는 설명을 작성합니다')],
  '핵심 문장': acc(['이 카드에서 가장 하고 싶은 말을 한 문장으로 작성합니다', BODY[1]]),
  '결론': ['결론을 한 문장으로 작성합니다'],
  '부연 설명': body('숫자의 출처·대상·조건을 함께 작성합니다'),
  '설명': ['설명을 작성합니다', ...body('항목 제목을 보충하는 설명을 작성합니다')],
  '짧은 설명': ['짧은 설명', '단계에서 하는 일을 짧게 작성합니다', ...body('단계에서 하는 일을 작성합니다')],
  '단계 설명': ['단계에서 하는 일', ...body('단계에서 하는 일을 작성합니다')],
  '단계명': ['단계 이름'],
  '항목': ['항목 이름'],
  '항목 제목': ['항목 제목을 짧게 작성합니다'],
  '내용': ['내용을 작성합니다', '항목의 내용을 작성합니다', ...body('항목의 내용을 작성합니다')],
  '패널 제목': ['기능 이름과 핵심 수치'],
  '패널 설명': ['기능을 짧게 설명합니다', ...body('기능을 짧게 설명합니다')],
  '이미지 설명': body('이미지가 보여 주는 내용을 설명합니다'),
  '이미지 캡션': ['[이미지 이름]'],
  '타일 라벨': ['구분'],
  '핵심어': ['핵심어 한 줄'],
  '상태 칩': ['상태'],
  '주석': ['수치의 출처·조건을 작성합니다'],
  '요약 문구': ['표 전체를 요약하는 문구를 작성합니다'],
  '설명 박스': ['표를 읽는 방법이나 결론을 작성합니다'],
  '머리 칸': ['열 이름'],
  '수치 항목': ['수치가 뜻하는 항목'],
  '수치': ['00.0%'],
  '구분': ['구분'],
  '카드 아래 주석': ['※ 수치의 출처·기준'],
  '묶음 이름': ['주체'],
  '풀어 쓴 설명': body('위의 구분을 근거 수치와 함께 풀어 씁니다'),
  '출처': ['숫자의 출처·기간을 작성합니다'],
  '목표 표시': ['목표(안)'],
  '목표 값': ['목표 값'],
  '목표 항목': ['목표 항목'],
  '화자': ['말한 사람'],
  '말': ['실제로 주고받을 말을 작성합니다', '실제로 주고받을 말을 한두 문장으로 작성합니다', '실제로 주고받을 말을 한두 문장으로 작성합니다. 길어지면 말풍선을 나눕니다'],
  '행 머리': ['구분'],
  '행 제목': ['구분'],
  '평가': ['우위'],
  '칸': ['비교 내용', '비교 내용을 짧게 작성합니다', '비교 내용이 길어질 경우에는 두 줄을 꽉 채워 작성합니다'],
  '항목+key': ['**항목** — 설명을 작성합니다', '**항목** — 핵심어 뒤에 설명을 이어 작성합니다', '**항목** — 내용이 길어질 경우에는 이와 같이 두 줄을 꽉 채워 작성합니다', '**항목** — 내용이 길어질 경우에는 이와 같이 두 줄을 꽉 채워 작성하고, 한두 글자만 다음 줄로 넘기지 않습니다'],
  '항목-': ['설명을 작성합니다', '항목의 설명을 작성합니다', ...body('항목의 설명을 작성합니다')],
};
const UNITS = ['00%','0건','00초','0개','00회'];
/* 그림 자리 안내 */
const PIC = {
  '본문_이미지카드_이미지': '대표 이미지 — 장비 배치·데이터 흐름·결과까지 시스템 개념 전체를 한 장에',
  '이미지 좌': '제품·현장 사진', '이미지 우': '제품·현장 사진', '이미지': '보조 이미지',
};
OP.guideText = (name, keyed) => {
  const base = name.replace(/ · .*$/,'');
  if (/^항목 \d+$/.test(base)) return keyed===false ? G['항목-'] : G['항목+key'].map(a=>a.replace('**항목**',`**${base}**`));
  return G[base] || ['내용을 작성합니다', ...body()];
};
OP.picGuide = name => PIC[name] || PIC[name.replace(/ · .*$/,'')] || '';

/* 그린 뒤 칸마다 줄 수에 맞는 가장 긴 후보를 고른다 */
OP.fitGuide = root => root.querySelectorAll('[data-guide]').forEach(el=>{
  if (el.dataset.guide==='숫자') {           // 지표 숫자는 카드 안 순서대로 단위를 바꿔 보인다
    const i=[...el.closest('.card').querySelectorAll('[data-guide="숫자"]')].indexOf(el);
    el.innerHTML = OP.rich(UNITS[i%UNITS.length]); return;
  }
  if (el.dataset.guide==='섹션 라벨' && el.dataset.role) { el.innerHTML = OP.rich(el.dataset.role); return; }
  const alts = [...OP.guideText(el.dataset.guide, el.dataset.keyed==='0' ? false : undefined)].sort((x,y)=>x.length-y.length);
  const n = +el.dataset.lines || 1, w = +el.dataset.w || 100, em = parseFloat(getComputedStyle(el).fontSize);
  const ok = () => {
    const segs = OP.lineBoxes(el), lines = segs.reduce((a,s)=>a+s.length,0);
    if (lines > n || el.scrollWidth > el.clientWidth + 1) return false;   // 줄 수를 넘거나 잘리면 짧은 문구로
    for (const sg of segs) if (sg.length>1 && OP.isTail(sg[sg.length-1].r-sg[sg.length-1].l, em, el.getBoundingClientRect().width)) return false;
    const last = segs[segs.length-1];
    if (n===1 && w<90) { const l=last[0]; if (l && l.r-l.l > el.clientWidth*(w/100)*1.25) return false; }
    return true;
  };
  for (let i=alts.length-1;i>=0;i--){ el.innerHTML = OP.rich(alts[i]); if (ok()) return; }
  el.innerHTML = OP.rich(alts[0]);
});
})();
