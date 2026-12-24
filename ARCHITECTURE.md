# 1차선 정속충 박살내기: 구조와 작업 규칙

빌드 도구 없는 웹게임(Three.js r147 전역 `THREE`, 일반 script 태그). `index.html`을 정적 서버로 열면 돌아간다.

| 파일 | 하는 일 |
|---|---|
| `index.html` | 화면 뼈대와 기본 CSS |
| `audio.js` | `Snd` 합성음 (init, mute, click, deny, coin, flip, slap, foil, rip, charge, summon(t), cast(t), reel(i), hit, boom(k), siren, clear, evolve, merge, skid, over ...) |
| `world.js` | 도로·지형·카메라 `World`, 툰 재질 |
| `cards.js` | 카드 그림을 캔버스로 그린다 `Cards.front(id, holo)`, `back()`, `pack(hot)`, `sigil()` → `{cv,url}` |
| `models.js` | `TIERS`(등급 5개), `UNITS`(무기 20종), `Models.group(id, f)` 3D 무기 묶음, `Models.shots[id]` 썸네일 |
| `game.js` | 전투 전체. 상태 `G`, 난이도 `BAL` |
| `vault.js` | 영구 저장. 보관함·덱·금고 코인·합성·판매·임무 `Vault`, 마감 `FIN`, 부대 `SQUAD`, 앱 연결 `Native` |
| `stage3d.js` | 전투 밖 3D 화면이 함께 쓰는 무대 `Stage3D.open(host, opts)`, 이징 `Ease` |
| `ui.js` / `hud.css` | 전투 화면 조작, 손패, 무기 관리창, 첫 화면, 저장, 실행 |
| `card3d.js` / `card3d.css` | 입체 카드 `Card3D.make(c)`, 카드 크게 보기 `Big.show(c)` |
| `pack.js` / `pack.css` | 카드팩 개봉 `Pack.buy()`, `Pack.show(cards, {hot, done, mode})` |
| `mini.js` / `mini.css` | 뽑기방(인형뽑기, 세차장) `Mini.open()` |
| `maps.js` / `maps.css` | 맵 5종 `MAPS`, 맵 교체·고르는 화면 `Maps` |
| `boss.js` / `boss.css` | 최종 보스 5명 `BOSSES`, `Boss.spawn(i, 세기)`. 끝나면 `onBossDead(i)`, 놓치면 `onBossFled(i)` |
| `stage.js` / `stage.css` | 맵 진행 `Stage`: 맵별 목표 구간·보스·첫 클리어 코인(`PLAN`), 별, 다음 맵 열기 |
| `loot.js`, `chest.js` / `chest.css` | 보물상자 내용과 여는 화면 |
| `shop.js` / `shop.css` | 카드샵 `Shop.open()` |
| `collection.js` / `collection.css` | 컬렉션·덱·합성·판매·상점 `Collection.open(tab)` |

## 용어와 데이터
- 카드 `{ id, holo }`. holo 0 기본, 1 홀로그램, 2 황금. 보관 열쇠 `ck(c)` ↔ `unck(k)`, 이름 `finName(c)`.
- 등급 `U[id].t` 0 일반, 1 희귀, 2 유니크, 3 레전드리, 4 신화.
- **코인**(G.gold)은 한 판 안에서만 쓴다. **금고 코인**(Vault.coin)은 영구이고 판이 끝나면 들어온다.
- 카드팩·뽑기·합성으로 얻은 카드는 모두 `collect(c)`/`Vault.add(c)`로 영구 보관된다. 덱의 카드는 판마다 다시 쓰며 없어지지 않는다(처음 3장은 손패, 나머지는 구간을 뚫을 때마다 1장씩).
- `G.mode`: play, pause, pack, mini, perk, over, win(맵 클리어. 뒤에서 차가 계속 달린다), chest, big, meta(전투 밖 화면). play가 아니면 전투가 멈춘다. 첫 화면은 `G.demo === true`(뒤에서 시연 전투가 돈다).
- 화면 전환은 `modal('요소id')`, 닫기는 `modal('')`. `.modal`만 한 번에 하나 보인다.

- 도로 위에 그리는 것은 `pos(s, off).h`(고가 높이)를 더해야 한다. 맵마다 `LEN`, `CELLS`, `STAGE`가 다르다.
- 맵 난이도 측정: `MAPK=city OWN=2 node tools/run.mjs tools/clear.mjs` (OWN은 종류마다 가진 카드 등급 수).

## 지킬 것
- 슬롯머신·룰렛·복권과 그 말투(잭팟, 당첨)는 넣지 않는다. 현금 결제도 넣지 않는다.
- 한국어, 짧은 문장. **법규·벌금·과태료·범칙금 문구 금지**. 이모지 금지(글꼴에 따라 깨진다). 그림은 CSS·SVG·캔버스·3D로 만든다.
- 외부 파일·이미지·새 라이브러리 금지(three.js와 구글 글꼴만). `alert/confirm/prompt` 금지.
- 엄지로 하는 세로 모바일(360x640, 390x844)이 기준. 844x390 가로와 데스크톱도 깨지지 않아야 한다. 누르는 곳은 44px 이상. 하단은 `env(safe-area-inset-bottom)`.
- 전역 `reduce`가 true면 흔들림·번쩍임을 줄인다. 1초에 3번 넘게 화면 전체를 번쩍이지 않는다.
- 여러 번 빠르게 누르기, 연출 도중 닫기, 화면 회전에도 멈추거나 보상이 두 번 들어오면 안 된다.
- `Stage3D.open`은 이전 무대를 닫는다. 화면을 떠날 때 반드시 `s.close()`. 자기가 만든 geometry/material/texture는 `dispose`(단 `Models.*`·`Card3D` 공용 자원은 제외).
- 3D 무대 실패(WebGL 없음) 시에도 보상은 받을 수 있어야 한다.

## 점검
`node tools/run.mjs 시나리오.mjs --dir=<폴더> --size=390x844 --out=<폴더>` (예: `tools/smoke.mjs`). 스크린샷을 직접 눈으로 확인한다.
