# 맵 만들기 안내 (입체 지형)

맵 하나 = `maps/<key>.js` 한 파일, 등록 호출 한 번. 다른 파일은 건드리지 않는다.

```js
'use strict';
addMap(() => {
  const { PI, C3, pineB, leafB, rockB, car, quads, boatB } = MapKit; // 공용 소품
  return { key: 'bridge', name, desc, twist, tone: [색3], good: '클리어 문장', hp, ease, bhp, relief: true, way, ... };
});
```

- `index.html` 의 `maps.js` 뒤에 `<script src="maps/<key>.js">` 를 둔다. **적은 차례 = 여는 차례**(앞 맵을 깨야 열린다). 지금 차례는 san, sea, bridge, city, canyon, snow, spiral, home.
- 목표 구간·최종 보스·첫 클리어 코인·별 시간은 `stage.js` 의 `PLAN` 에 한 줄로 적는다: `bridge: [13, [0, 1], 450, 60]`. 보스 자리에 목록을 주면 차례로 나온다(마지막 보스만 제 힘, 앞은 0.6배. 마지막을 부숴야 클리어). `PLAN` 에 없는 맵은 맵 파일의 `stage` 를 쓴다.
- 난이도는 맵 파일의 `hp`(차 체력), `ease`(교통 흐름이 줄어드는 빠르기), `bhp`(최종 보스 체력). 재는 법은 10번의 `clr.sh`.
- 읽는 차례: `relief.js` → `world.js` → `maps.js` → `maps/*.js` → `game.js` → … → `stage.js`. 등록할 때는 `CELLS`, `World` 를 쓰지 말고 함수(`height`, `paint`, `props`) 안에서 쓴다.
- iOS 묶음(`build-web.mjs`)은 하위 폴더를 그대로 복사한다. 따옴표 안에 `'x.png'` 같은 파일 이름을 쓰면 그 파일을 찾다가 멈추니 주의.

## 1. 좌표와 높이

| 것 | 단위 |
|---|---|
| 월드 `x, y, z` | 맵 파일은 전부 이것. +x 오른쪽, **+z 화면 앞(아래)**, y 위 |
| 논리 좌표 | 게임 쪽. 월드 × 10. `CELLS[i].x/.y/.h`, `pos(s, off)` |
| 길 거리 `w` | 월드. `s = w * 10`. 0 = 전투 시작(way 첫 점), 끝 = 터널(`K.PORTAL`) |
| 길 단면 | 가운데에서 ±5.9 아스팔트, ±6.8 다리 상판. **- 쪽 = 1차로·콘크리트 벽, + 쪽 = 3차로·가드레일** |

`relief: true`(또는 way 에 높이, `bridges`, `prof` 가 있으면)면 **입체 맵**: 모든 높이가 절대 월드 y 다. 없으면 예전 방식(`hz(z)`)이고 결과가 예전과 똑같다. 입체 맵에는 `hz` 가 필요 없다. `lift` 는 예전 방식 전용.

게임 코드가 높이를 얻는 법(맵 제작자는 몰라도 된다):

| 함수 | 뜻 |
|---|---|
| `gz(x, y)` / `HZ(x, z)` | 기준면(월드 y). 입체 맵은 0. **땅 높이가 아니다** |
| `lz(x, y)` | 그 자리 맨 위 면(길·상판·받침대·땅·물)의 기준면 위 높이(논리) |
| `fz(x, y, z)` / `wet(x, y)` | 높이 z 에서 떨어지는 것이 닿을 바닥 / 그 바닥이 물인가 |
| `pos(s, off)` | `{ x, y, a, h 길 높이(논리), sl 기울기, b 다리 위 1 }` |
| `cz(i)` | 무기 자리 i 의 높이(논리) |

기준면을 평평하게 둔 까닭: 미사일과 파편의 z 를 땅에서 재면 벼랑을 지날 때 함께 뚝 떨어진다.

## 2. 카메라 한계

- 고정 시점, 남쪽 위에서 **47.5도**로 내려다본다. 화각 34, 거리는 길과 무기 자리가 다 들어오게 자동. 390x844 에서 가로 폭 50(x -25~25), 세로 z -50~45 가 알맞다. 옆으로 넓히면 모두 작아진다.
- 앞(+z)에 있는 것이 높이 h 만큼 솟으면 **뒤로 0.9h 를 가린다**. 길 바로 앞(+z 쪽)은 낮게, 뒤(-z 쪽)는 높게.
- 높이 차이는 **남쪽을 보는 벼랑**에서 가장 잘 보인다. 한눈에 보이려면 6 이상, 다리는 12~16.
- 다리는 **옆으로(x 방향) 건널 때** 옆면·기둥·물이 보인다. 세로로 가면 상판만 보인다. 대각선도 좋다.
- 위 170px 와 아래 170px 는 단추 자리. 터널과 첫 진입부만 둔다.
- 길 기울기 0.32 이하(그 이상이면 `Relief.check()` 가 알려 준다).

## 3. 길

```js
way: [[-19, 46, 0, 12], [-19, 24, 11, 14], [21, 18, 12], [21, -15, 12, 15], [-19, -58, 0, 15]], // [x, z, 모서리 반지름, 높이 y]
smooth: 5,  // 높이 곡선을 다듬는 너비(월드)
```
- 높이를 빼면 앞뒤 값 사이를 잇는다. 반지름 9.3 이상, 나란한 길 사이 간격은 가운데끼리 16 이상.
- `path(L, A)` 로 그린 길은 `prof: [[w 또는 [x, z], y], ...]` 로 높이를 준다.
- 길이 자기 위를 지날 때 높이 차이가 3.4 이상이면 위쪽이 저절로 `beam` 다리가 된다. **6 이상** 벌려야 트럭과 보스가 지나간다. 모양은 `over: { type, col }`.

## 4. 땅

```js
height(x, z, q, K) { return K.hill(자연 지형 y, q, 9.5, 4, 11, 17); }  // 마지막 K.hill 은 터널 위 언덕
fill: 1.2, cut: 1.7,   // 길 둘레 비탈: 돋운 쪽, 깎은 쪽 기울기(1 = 45도)
walls: true,           // 또는 [{ from, to, side: -1 | 1, col: [색, 색], cap }]  콘크리트 옹벽
paint(P, K) { const a = P('#8fd06a'); return (C, x, y, z, f, st, q) => C.copy(a); },   // f 얼룩 0~1, st 가파름 0~1
strata: { cols: ['#d9774a', '#c25f3c', '#e89a62'], h: 1.5, from: .3, wave: 1 },  // 가파른 면은 지층 무늬(최대 6색)
```
- **자연 지형만 그리면 된다.** 길 둘레(6.8 안)는 엔진이 길 높이로 맞추고 `fill`·`cut` 비탈로 이어 준다. 다리 구간은 맞추지 않아 땅이 그대로 꺼진다. 무기 자리 둘레 3 도 저절로 평평해진다.
- `q`: `{ d, h, w }` 가장 가까운 길까지 거리·그 길 높이·길 거리. `gd, gy` 는 다리를 뺀 길. `side` 1 이면 3차로 쪽, `b` 다리면 1.
- `height`·`paint` 의 K 에는 계산 도우미만 쓴다: `fbm(x, y, 겹)`, `noise`, `hash`, `near`, `hill`, `PORTAL` 과 아래 것. `K.height`, `K.R` 은 `props` 에서만.

| 도우미 | 예 |
|---|---|
| `K.seg(x, z, [[x, z], ...])` → `{ d, t }` | 강·골짜기 가운데 줄까지 거리와 진행 비율 |
| `K.gorge(d, 반너비, 턱)` 0~1 | `lerp(위, -8, K.gorge(K.seg(x, z, chan).d, 14, 3))` |
| `K.terrace(y, 층, 턱너비)` | `q.h - .5 + K.terrace(K.fbm(x * .05, z * .05) * 14, 3)` 계단 지형 |
| `K.mesa(x, z, cx, cz, rx, rz, 턱)` 0~1 | `lerp(m, 16, K.mesa(x, z, -20, 4, 6, 8, 2))` 탁자 바위 |

## 5. 다리

```js
bridges: [{ type: 'cable', from: [-11, 23], to: [16, 18], h: 14, towers: [.2, .8], col: { tower: '#3f7fd0' } }]
```
`from`/`to`: 길 거리 w 또는 `[x, z]`(가장 가까운 길 위 점). 차례대로 적는다.

| type | 모양 | 옵션 |
|---|---|---|
| `cable` | 주탑과 비스듬한 줄 | `h` 주탑 높이(15), `towers` 위치 비율, `step` 줄 간격, `hang: true` 현수교, `gap` 기둥도 세우기, `shadow: false` 줄 그림자 끄기(차로에 줄무늬가 질 때) |
| `arch` | 밑에서 받치는 아치 | `n` 아치 수, `rise`, `over: true` 길 위로 솟은 아치 |
| `truss` | 아래 트러스 | `over: true` 옆 트러스, `gap` 기둥 간격(26) |
| `beam` | 기둥만 | `gap` 13 |

색 `col`: `deck, edge, girder, pier, foot, tower, cable, arch, truss`. 맵 전체는 `bridgeCol`. `glow: '색'` 이면 옆에 불빛 띠(밤 맵은 저절로). 아래쪽 아치·트러스는 위에서 잘 안 보인다. 눈에 띄려면 `cable`, `hang`, `over`.
다리 위에서 부서진 차는 대부분 난간 밖으로 떨어지고, 물이면 물기둥, 땅이면 폭발한다. 차는 가까운 난간 쪽으로 넘어간다. 그쪽이 상판 뒤라 안 보이면 다리에 `fall: 'front'`(보는 쪽) 또는 `1`(3차로 쪽), `-1`(1차로 쪽).

## 6. 물

```js
water: { y: 0, deep: '#1673b8', mid: '#2b9fd6', shallow: '#74d8ea', foam: '#fff', wave: 1, reach: 1.5 },
```
물 높이는 맵에 하나. 땅이 y 보다 낮은 곳이 물이 된다. 거품은 땅과 기둥을 보고 저절로 생기고, 다리 그림자도 물에 진다. 바닥은 물보다 5 이상 깊게.

`props` 에서 쓰는 것:

| | |
|---|---|
| `K.stream([[x, y, z, 너비], ...], { col, deep, foam, speed })` | 높은 곳의 강·급류. 땅보다 .1 위에 놓는다 |
| `K.fall(x, z, 너비, 위 y, 아래 y, 방향, o)` | 폭포와 물보라. 방향 0 = 앞(+z), `PI / 2` = +x |
| `K.crags({ n, cols, box: [x0, x1, z0, z1], min, s, ok: (x, y, z) => true })` | 가파른 곳에 각진 바위. `ok` 로 폭포 같은 곳을 뺀다 |
| `boatB('sail' 또는 'fish', 색)` | 배 `Build`. `K.solo(b)` 로 만들어 `K.root.add` |

## 7. 무기 자리

```js
cells: { x0, x1, z0, z1, min: 9.2, max: 16, gap: 5.6, n: 28, dy: 10, over: true, ok: (x, z, q) => true, q: o => 작을수록 먼저, ord: o => 여는 차례 },
cells: { list: [[x, z], [x, z, y], [x, z, y, { pier: true }], ...] },   // 직접 놓기
open: [12, 20],   // 단계별 열린 수
```
- 자동: 가려진 자리, 물, 길보다 `dy` 넘게 높거나 낮은 땅은 뺀다. 다리 옆은 상판 높이의 기둥 받침대가 된다(`over: false` 면 기둥 받침대는 안 놓고 다리 옆 마른땅만 쓴다).
- 직접: y 를 빼면 땅 위. y 를 주면 땅과 4 넘게 벌어질 때 기둥, 아니면 흙을 돋운다. `pier` 로 정할 수 있다. `{ hang: true }` 는 기둥 없이 상판 옆에 팔로 매단다(색은 `pad: { arm, brace, walk }`). 상판과 높이가 비슷하면 발판이 저절로 놓인다.
- 받침대는 반지름 2.6. 길 가운데에서 8.8 이상, 서로 5.3 이상 뗀다. **사거리는 평면 거리**다.

## 8. props(K)

예전 도우미 그대로: `K.inst(b, [[x, y, z, 크기, 회전, 색, [sx, sy, sz]]], { ink, cast, mat })`, `K.scatter`, `K.free(x, z, 반지름, 높이)`, `K.room(x, z)` 뒤쪽 길을 안 가리는 최대 높이(입체 맵은 높이 차이까지 센다), `K.gap`, `K.lamps`, `K.pools`, `K.weather`, `K.mesh(b)`, `K.solo(b)`, `K.sign`, `K.tex`, `K.anim(t => ...)`, `K.R()` 고정 난수.
`K.height(x, z)` 는 다듬은 뒤의 진짜 땅, `K.top(x, z)` 는 길·상판까지 센 맨 위.

## 9. 함정

- 같은 소품은 반드시 `K.inst`, 안 움직이는 것은 `Build` 하나에 모아 `K.mesh`. 그리기 횟수는 빈 화면 150, 전투 560 을 넘기지 않는다.
- 만든 도형·그림을 `K.root` 밑에 두면 맵을 바꿀 때 저절로 지워진다. `K.root` 밖에 붙이거나, 안 붙인 도형을 만들고 버리지 않으면 샌다.
- 새 `onBeforeCompile` 에는 반드시 `customProgramCacheKey`.
- `height` 는 약 13만 번 불린다. `fbm` 은 2~3번까지, 안에서 배열·도형을 만들지 않는다. 난수(`K.R`, `Math.random`)를 쓰면 땅이 깨진다.
- 땅 계산은 맵마다 한 번만 하고 기억한다. 콘솔에서 고칠 때는 새로고침한다.
- 주탑·`over` 아치·나무는 가림 점검에 들어가지 않는다. 화면으로 확인한다.
- 싸움터 그물 간격은 약 .5(휴대폰 .7). 그보다 얇은 턱은 뭉갠다.
- 높이표는 x -62~61, z -112~71 만 안다.
- 위쪽 도로 밑으로 1차로가 지나가도 된다. `Relief.under(w)` 가 가려지는 구간을 재고, 그 구간의 정속충과 보스는 상판 위에 빨간 빗금으로 비쳐 보이며 그 자리를 눌러도 맞는다.
- 주탑의 가로보는 위에만 있다. 낮은 가로보가 필요하면 다리에 `cross: [.5, .97]`(높이 비율). 낮으면 보스를 가린다.
- 다리 흔들림(sway)은 없다. 배와 물결로 움직임을 준다.

## 10. 점검 (저장소 맨 위에서)

```
                    node tools/run.mjs tools/map/check.mjs --dir=. --size=390x844 --out=...     # 모든 맵의 가려진 자리·도로
MAPK=city SKIP=3    node tools/run.mjs tools/map/spots.mjs --dir=. --size=390x844 --out=...     # 빈 자리 찾기(가림·단추·사거리)
MAPK=bridge FLEE=1  node tools/run.mjs tools/map/pair.mjs  --dir=. --size=390x844 --out=...     # 보스 둘, 놓침, 이어하기
                    node tools/run.mjs tools/map/picker.mjs --dir=. --size=390x844 --out=...    # 고르는 화면, 예전 저장
bash tools/map/clr.sh 이름 "bridge:0 city:2:1.2/.8/.9" 5; bash tools/map/tally.sh 이름                 # 난이도(맵:OWN[:hp/ease/bhp])
MAPK=bridge STG=0,2 node tools/run.mjs tools/map/map.mjs   --dir=. --size=390x844 --out=preview/이름   # 사진 + Relief.check(). EMPTY=1 이면 무기 없이
MAPK=bridge         node tools/run.mjs tools/map/pick.mjs  --dir=. --size=390x844 --out=...   # 모든 자리 누르기·끌기
MAPK=bridge I=2 W=40 FALL=1 node tools/run.mjs tools/map/boss.mjs --dir=. --out=...            # 길 거리 W 에 보스 I, 추락
MAPK=bridge         node tools/run.mjs tools/map/combo.mjs --dir=. --out=...                  # 그리기 횟수
MAPK=bridge         node tools/run.mjs tools/stage.mjs       --dir=. --out=...                  # 끝까지
                    node tools/run.mjs tools/map/leak.mjs  --dir=. --out=...                  # 25번 교체
                    node tools/run.mjs tools/map/types.mjs --dir=. --out=...                  # 다리 종류·폭포 견본
                    MAPS=bridge ALL=1 node tools/run.mjs tools/map/tap.mjs  --dir=. --size=360x640 --out=... # 카드 고르고 모든 자리 누르기
                    MAPS=bridge node tools/run.mjs tools/map/hits.mjs --dir=. --limit=280 --out=...   # 무기 20종이 모든 자리에서 맞히는지
```
`Relief.check()` 의 `hiddenCells`, `hiddenRoad`, `steep`, `close` 는 모두 비어야 한다. `spans` 로 다리 구간이 뜻대로 잡혔는지 본다.

더 있는 점검(모두 `--dir=. `, `MAPK` 로 맵 고르기):
- `t/see.mjs` 진짜 그물로 잰 자리 가림(20%는 대개 난간 끝), 단추 밑, 너무 가까운 자리
- `t/find.mjs` 새 자리 찾기: `DROP=버릴 번호들 GAP=화면 간격`
- `t/plate.mjs` 단추 없는 맵만, `t/calm.mjs` 첫 구간 화면(`BOSS=1` 보스까지), `t/under.mjs` 고가 밑 보스가 보이고 눌리는지
