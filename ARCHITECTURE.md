# 1차선 정속충 박살내기: 구조와 작업 규칙

빌드 도구 없는 웹게임(Three.js r147 전역 `THREE`, 일반 script 태그). `index.html`을 정적 서버로 열면 돌아간다.

| 파일 | 하는 일 |
|---|---|
| `index.html` | 화면 뼈대와 기본 CSS |
| `synth.js`, `audio.js` | 켤 때 효과음 표본을 뒤에서(Worker) 합성하고 `Snd` 로 낸다. 소리 자리는 `Snd.at(x, y)` (init, mute, click, deny, coin, flip, slap, foil, rip, charge, summon(t), cast(t), reel(i), hit, boom(k), siren, clear, evolve, merge, skid, over ...) |
| `world.js` | 도로·지형·카메라 `World`, 툰 재질 |
| `relief.js` | 입체 지형 `Relief`: 언덕·벼랑·다리·물 높이표. `REL`이 있으면 입체 맵 |
| `cards.js` | 카드 그림을 캔버스로 그린다 `Cards.front(id, holo)`, `back()`, `pack(hot)`, `sigil()` → `{cv,url}` |
| `models.js` | `TIERS`(등급 5개), `UNITS`(무기 20종), `Models.group(id, f)` 3D 무기 묶음, `Models.shots[id]` 썸네일 |
| `fx.js` | 전투 이펙트 `Fx`(불·연기·불똥·땅에 스미는 빛·꼬리). 옛 이름 `Parts`, `part()`도 여기로 온다. **납작한 도형 이펙트는 쓰지 않는다** |
| `arms.js` | 무기 20종의 관절 동작 `Arms`: 쏘기 `fire`(총구 위치를 돌려준다), 꽂힌 탄 떠나기 `launch`, 재장전 |
| `shots.js` | 유도탄이 아닌 탄 `Shots`: `UNITS`의 `go` 값 disc(부메랑), star(폭죽), ball(쇠공), tire(타이어) |
| `game.js` | 전투 전체. 상태 `G`, 난이도 `BAL` |
| `vault.js` | 영구 저장. 보관함·덱·금고 코인·합성·판매·임무 `Vault`, 마감 `FIN`, 부대 `SQUAD`, 앱 연결 `Native` |
| `stage3d.js` | 전투 밖 3D 화면이 함께 쓰는 무대 `Stage3D.open(host, opts)`, 이징 `Ease` |
| `ui.js` / `hud.css` | 전투 화면 조작, 손패, 무기 관리창, 첫 화면, 저장, 실행 |
| `card3d.js` / `card3d.css` | 입체 카드 `Card3D.make(c)`, 카드 크게 보기 `Big.show(c)` |
| `pack.js` / `pack.css` | 카드팩 개봉 `Pack.buy()`, `Pack.show(cards, {hot, done, mode})` |
| `mini.js` / `mini.css` | 뽑기방(인형뽑기, 세차장) `Mini.open()` |
| `maps.js` / `maps.css` | 맵 등록 `addMap`, 공용 소품 `MapKit`, 맵 교체·고르는 화면 `Maps` |
| `maps/<key>.js` | 맵 8종. 하나가 한 파일이고 읽는 차례가 여는 차례. 만드는 법은 `MAP_GUIDE.md` |
| `cardinfo.js` / `cardinfo.css` | 고른 카드의 큰 설명판 `CardInfo`, 카드 능력치 `CardStat` |
| `fxmeta.js` | 전투 밖 화면 이펙트 `FM` |
| `boss.js` / `boss.css` | 최종 보스 5명 `BOSSES`, `Boss.spawn(i, 세기, 표시)`. 끝나면 `onBossDead(i)`, 놓치면 `onBossFled(i)` |
| `stage.js` / `stage.css` | 맵 진행 `Stage`: 맵별 목표 구간·보스·첫 클리어 코인(`PLAN`), 별, 다음 맵 열기. 보스 자리에 목록을 주면 차례로 나온다 |
| `grow.js` / `grow.css` | 육성 `Grow`: 무기 숙련도, 내 레벨·특기, 계급장, 칭호, 정체 단계, 보스 드롭, 육성 화면 |
| 난이도 | 배치·강화 판단으로 갈린다: 명당 +80%/+60%, 부대 15/35/65%. 맵 배율은 `stage.js` PLAN, 정체 단계는 `Grow.hard`. 같은 맵에서 거듭 지면 `Grow.help`가 체력을 깎아 준다. 고치면 막놓기/머리씀 두 봇으로 다시 잰다 |
| 카드 받기 | 전투 중 카드팩과 깜짝 카드는 `Deal`(cardinfo.js)이 화면 이동 없이 보여 준다. 뽑기방 `mini.js`는 숨겨 두었다(들어가는 단추 없음) |
| 사거리 종류 | `REACH`·`reachTag`(models.js): 근접/중거리/원거리/맵 전체 |
| `silo.js` | 내 발사대 `Silo`: 판이 끝나도 남는 내 장비. 강화 넷(위력·장전·크기·연발), 모습 5단계, 탄 모양 `SHAPES`. 세기는 전체 화력의 몇 %로 묶여 있다(다 키워도 20% 남짓) |
| `skins.js` | 유도탄 이펙트(겉모습만). 상점에서 금고 코인으로 산다. 꼬리 색은 fx.js RV/RF, 탄두는 models.js `msl`+번호 |
| 무기 성향·부대 특성 | `ROLE`(models.js) 잘 잡는 상대, `SQT`(vault.js) 부대 3·5종 특성, 효과는 game.js `squadHit`·`hurt` |
| 특기 | `Perk`(flow.js): 5구간마다·러시 뒤. 화면을 덮지 않고 `Pick` 띠로, 고를 때까지 정비 시간이 멈춘다 |
| `board.js` | 배치도 `Board`: 무기 옮기기와 화력 변화 미리 보기. 화력 셈 `Board.sum`을 융합 고르기도 쓴다 |
| 정비 시간 | 구간은 겹치지 않는다. 치운 뒤 `PREP`초 쉰다(손대는 중에는 멈춤), `#prep` 띠 |
| 게임 흐름 | 사용자가 원하는 느낌: 공격 모습을 보면서 차근차근. 싸우는 중 고르기 창·재촉 금지. 기본 속도 0.88, 자동 공격이 기본 |
| 카메라 | 흔들림(`trauma`)은 큰 한 방에만 짧게, 쌓이지 않게(사용자가 어지럽다고 했다). 저절로 떠다니는 카메라 없음. 맞을 때 줌을 넣지 않는다. 줌(`focus`)은 보스 등장·변신·격파에만. 자동 이동은 `glide` 용수철로 부드럽게 |
| `game.js`의 `hole()`·`Cast` | 싱크홀 마법. 톡 = 자동, 끌기 = 조준. 철구·폭격 단추는 뺐다 |
| `action.js` | 손맛 `Act`: 무기 필살기(`u.sp`), 급소 과녁(`G.weak`: 과녁을 누르면 공짜 유도 미사일이 꽂혀 밀치기·흐름 회복), 유도 미사일 단추(`#amo`: 도로를 눌러서는 쏘지 않는다), 연쇄 게이지, 구간 진행 띠, 속도 단추 |
| `post.js` | 화면 마감 `Post`: 아주 약한 색 보정과 초점. 눈부시게 하지 않는다. 느린 기기에서는 꺼진다 |
| `music.js` | 배경음악 4곡(mp3). `audio.js` 의 `Tune` 이 상황에 맞춰 튼다 |
| `intro.js` | 처음 시작할 때 나오는 10초 오프닝 `Intro.play(f)` |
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

- 높이: 도로 위는 `pos(s, off).h`, 무기 자리는 `cz(i)`, 그 자리 맨 위 면은 `lz(x, y)`, 높이 z에서 떨어져 닿을 바닥은 `fz(x, y, z)`. `Fx`와 `Models.put`의 z는 기준면부터 잰 높이라 이 값을 더해야 하고, `part()`·`beam()`은 저절로 더한다. 무기 자리에 그릴 때는 `uM`·`uG`·`uL`을 쓴다.
-  맵마다 `LEN`, `CELLS`, `STAGE`가 다르다.
- 맵 난이도 측정: `MAPK=city OWN=2 node tools/run.mjs tools/clear.mjs` (OWN은 종류마다 가진 카드 등급 수).

## 타격감과 카드 선택
- 타격감은 긴장→이완 두 박자다. 맞으면 `jolt`가 차를 누르고 밀고 `halt`가 잠깐 멈춘 뒤 `spring`이 튕겨 가라앉힌다. 죽을 때는 `FX.crush`(눌림) 다음에 폭발·잔해가 나온다. 모두 그리기 전용이라 판정·위치는 바뀌지 않는다.
- 카드는 소환·강화·교체·팔기 말고도 도로에 던질 수 있다(`toss`, 부대별 `TOSS`: 폭탄·감전·밀치기).
- 명당 `spotOf(i)`: 맵마다 정해진 자리의 피해·연사·사거리 보너스. `stat(u)`에 반영된다. `place()`는 명당을 맨 나중에 채운다.

## 전투의 흐름 (flow.js)
- `Pick`: 도로 위 3택 띠. 게임을 멈추지 않는다. 나무·은 상자, 융합 결과, 러시 보상을 여기서 고른다. 황금 상자와 맵 클리어 때만 `Chest.open`의 큰 연출을 쓴다. 전투 중에 새 창을 띄우지 말고 이 띠를 쓴다.
- `Rush`: 4구간마다(보스 구간 제외). 전조 → 물결 3번 → 돌파 → 회복과 능력 선택. 러시 동안 직접 쏘는 유도탄이 2배로 세고 빨리 장전된다.
- 융합은 자동이 아니다. 후보 2개 중에 고르며, 무시하면 합쳐지지 않는다.
- `Goal`: 계급(`CLASS`, 내 레벨로 오른다), 다음 목표, 되찾은 시간·아낀 기름 누적. 계급마다 피해 +3%, 시작 코인 +12.
- 균형 기준: 카드팩만 사기와 강화만 하기의 승률이 비슷해야 한다(`cost`, `upCost`).

## 육성 (grow.js)
- 두고두고 키우는 게임이다. 무기 20종 x 30레벨, 특기 110점, 끝없는 정체 단계. 곡선(`need`, `needP`)을 함부로 완만하게 하지 않는다.
- 경험치는 구간을 뚫을 때마다 바로 들어온다(`Grow.wave` → `pay`). 져도 남는다. 같은 구간은 `G.gw` 로 한 번만 준다.
- 적 체력 = `BAL` x `MAP.hp` x `Grow.hard()`(맵별 `PLAN` 다섯째 값) x `Grow.hp()`(단계마다 1.3배). 비율 피해가 있어서 체력을 두 배로 올려도 난이도는 조금만 오른다.
- 목표 곡선: 첫 맵은 쉽게, 3~8번째 맵에서 한두 번씩 지고, 조금 키우면 다음 판에 깬다.
- 칭호 버프는 단 칭호 하나만 걸린다.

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

## 2026-12-26 덧붙임
- `Pouch`(cardinfo.js): 전투 중 비닐팩. PackKit 모양을 Stage3D로 그린다. 3D 무대가 바쁘면 납작한 `.fp`로 대신한다.
- `Board`(board.js): 보기 단추(특성·화력·사거리), 상황판, 추천 옮기기(`best`). 끌기는 판(.pc)이 손가락을 붙잡는다.
- `DeckP`(ui.js): 남은 덱 보기. `G.pile`의 앞이 다음에 올 카드.
- 소환: `Hand.from`이 `G.sf`(손패 카드의 화면 자리)를 남기면 `put`이 `World.lift`로 출발점을 잡아 한 번에 날아간다. 꽂히는 시점은 `u.smK`.
- 유도탄 연기 색은 내 발사대(`m.my`)에만 입힌다.
- 맵 음악: `tunes/맵.js`(a 바탕, b 가락)를 `Tune.fetchMap`이 그 맵에서만 불러온다. 만드는 코드는 `tools/music`. 정비 시간에는 저음 통과로 먹먹해진다.
- 귓가 소리(vinyl·tear·slide·riffle·pop·tok)와 맵 자연 소리(n맵이름)는 synth.js 에서 만든다. 자연 소리는 정비 시간에 커진다(audio.js `nature`).
- 밸런스 기준: 사람처럼 하는 봇이 4~8맵에서 최저 흐름 20~65. 러시는 두 차로로 짧고 빽빽하게, 마지막 보스가 가장 긴 고비. 팩 값은 산 횟수 제곱으로 오른다. 지면 맵 체력이 13%씩(최대 50%) 줄어든다.
- 언어: 기본 영어(LANE HOG SMASH), 첫 화면·멈춤 메뉴에서 한국어. 새 글은 반드시 `KE('한국어', 'English')`로 적는다. 숫자가 붙는 구간은 `waveN(n)`. index.html 은 영어로 적고 같은 파일의 `Lang.page({영어: 한국어})`에 짝을 넣는다. 영어에서만 필요한 모양은 `html[lang=en]`.
