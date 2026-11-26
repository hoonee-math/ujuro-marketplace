/* 내용. 칸 묶음 이름(양식의 id)이 같으면 어느 양식에나 들어간다. 없는 칸은 스켈레톤·안내문으로 남는다.
   글: **굵게**, ^^작게^^, \n 줄바꿈, [[1:흐름이름]] 번호 줄기(flows 의 색)
   그림: concept:{ label, src:'images/바탕.png', pos:'50% 40%', overlay:[ …설명 층… ] }  — 명세는 image 스킬 참고
   표: focus 로 강조할 열, 평가 칸은 {v:'동등 이상', tone:'mute'} / 지표: hl:true 로 강조할 지표 하나 */
OP.content('main', {
  flows: { },
  head: { },
  foot: { },
});
