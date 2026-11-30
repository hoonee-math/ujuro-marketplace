# 설명 층 명세

이미지 위 설명(표시, 선, 번호, 라벨, 작은 사진)을 이미지에 굽지 않고 따로 적는 형식이다. 바탕 이미지 한 장과 이 명세 하나가 한 쌍이다. 어느 매체에서 그리든 같은 명세를 쓴다.

## 좌표

- 모든 좌표는 **바탕 이미지 기준 %(0~100)** 다. 왼쪽 위가 (0, 0), 오른쪽 아래가 (100, 100).
- 이미지가 자리에 맞춰 잘리거나 커져도 같은 자리에 붙는다. 잘릴 때 남길 위치는 매체 쪽에서 정한다(예: HTML 의 `pos`).
- 크기(`r`, `w`)는 이미지 폭 기준 % 다.

## 항목

```js
[
  { t:'ring',  x:27, y:55, r:6, flow:'학습' },                         // 실물을 가리키는 원
  { t:'line',  points:[[27,55],[22,30],[16,24]], flow:'학습', dash:true }, // 원에서 설명까지 잇는 선
  { t:'tag',   x:3, y:13, n:1, flow:'학습', title:'운전자 시선', desc:'주행 조건별 반응' },
  { t:'tag',   x:57, y:13, n:3, flow:'학습', title:'학습 데이터', desc:'조건별 통합', dark:true },
  { t:'sym',   x:28.5, y:18.5, text:'+', flow:'학습' },
  { t:'step',  x:97, y:34, n:2, flow:'제어', text:'분석', anchor:'tr' },
  { t:'text',  x:81, y:57, text:'제어 전', anchor:'c' },
  { t:'inset', x:97, y:53, w:26, src:'images/결과.png', title:'제어 후', ratio:'16/9', anchor:'tr' },
]
```

| `t` | 뜻 | 값 |
|---|---|---|
| `ring` · `dot` | 실물 표시 | `x, y, r(ring 만), flow` |
| `line` | 선 | `from:[x,y], to:[x,y]` 또는 `points`, `flow, dash, arrow`. 꺾이는 곳을 둥글게 `round`(%), 점들을 지나는 곡선 `curve:true` |
| `tag` | 번호·제목·설명 상자 | `x, y, n, title, desc, flow, dark, w, anchor` |
| `step` | 번호가 붙은 짧은 라벨 | `x, y, n, text, flow, anchor` |
| `text` | 이미지 위 글자 | `x, y, text, dark, anchor` |
| `sym` | 기호(+, →) | `x, y, text, flow` |
| `inset` | 작은 사진(전후 대비 등) | `x, y, w, src, title, ratio, anchor` |
| `chat` | 그림 위 대화 창 | `x, y, w, h, title, msgs:[{t, side:'me'|'ai', n(번호 또는 [번호…]), flow}], flow, anchor`. 사람 말풍선을 왼쪽에 두려면 `me:'left'`, 본문 크기 글자는 `big:true`, 작은 글자는 `small:true`(더 작게 `small:'xs'`), 구분선 `msgs` 에 `{sep:'글'}`, 음성 통화 말풍선 `voice:true`, `h` 를 주면 말풍선을 세로로 고르게 편다 |
| `band` | 줄 맞춤 띠(선 대신 잇기) | `x, y, w, inset, n(번호 또는 [번호…]), title, desc, flow, anchor`. 대화 창 같은 것 뒤에 깔고 `inset` 만큼 가려지게 두면 그 뒤에서 뻗어 나온다. 높이를 말풍선에 맞출 때 `anchor:'l'`, 띠 안 오른쪽에 그림을 얹을 자리는 `pr`(그림 폭 기준 %) |

- `anchor`: 상자의 어느 점을 `x, y` 에 둘지. 없으면 왼쪽 위, `tr` 오른쪽 위, `c` 가운데, `b` 가운데 아래.
- `flow`: 흐름 이름. 색은 문서 쪽에서 흐름마다 한 번 정하고, 카드 글·도식의 번호와 같은 색을 쓴다. 같은 번호·색이 카드와 그림을 한 줄기로 잇는다.
- 글자에는 `**굵게**` 를 쓸 수 있다.

## 매체별 그리기

| 매체 | 방법 |
|---|---|
| 원페이지 HTML | 내용 파일의 `overlay` 에 명세를 그대로 넣는다(onepage-html 스킬). 점검이 잘려 안 보이는 설명(`hidden`)과 설명끼리 가림(`overlap`)을 찾는다 |
| PPTX | 같은 좌표로 도형을 그린다. 좌표(pt) = 그림 프레임 위치 + 이미지에 그려진 크기 × % − 잘린 만큼 |
| 설명 층을 그릴 수 없는 매체 | 원페이지 HTML 에서 그림 카드만 그려 화면으로 뽑아 넣는 것도 한 방법이다. 글자를 고칠 때는 명세를 고쳐 다시 뽑는다 |
