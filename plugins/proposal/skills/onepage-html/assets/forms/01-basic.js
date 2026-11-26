/* 양식 01 — 기본형: 좁은 왼쪽 칼럼 + 큰 대표 그림 + 아래 비교표·지표·효과. 배치 예시일 뿐 이야기 순서를 정하지 않는다 */
OP.form({ id:'01', name:'기본형', desc:'좁은 왼쪽 칼럼, 큰 대표 그림, 아래 비교표와 지표',
main:{row:[
  {size:'232pt',col:[
    {id:'problem',size:'auto',use:'본문_카드_강조_원본형',role:'문제'},
    {id:'why',size:'auto',use:'본문_카드_요약_원본형',role:'배경',p:{items:[2,1,2,1,1]}},
    {id:'device',use:'본문_카드_이미지_원본형',role:'주요 구성',p:{items:[1,1,1,1]}}]},
  {col:[
    {id:'concept',use:'본문_이미지카드',role:'전체 서비스 개념'},
    {size:'auto',row:[
      {id:'compare',size:'272pt',use:'본문_카드_표프레임_컴팩트_배지설명',role:'기존 대비 개선',p:{rows:5}},
      {col:[
        {id:'metric',use:'본문_지표_컴팩트_원본형',role:'성능'},
        {id:'impact',size:'auto',use:'본문_카드_요약_라인불릿',role:'기대효과',p:{cls:'small',items:3}}]}]}]}]}});
