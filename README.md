# 1차선 정속충 박살내기

**바로 플레이: https://aijunny0604-alt.github.io/jeongsok-defense/** (휴대폰 세로 화면 추천)

1차로를 막는 정속충을 무기로 부수면 막혔던 교통이 다시 흐르는 랜덤 디펜스 게임입니다.
Three.js로 만들었고, 빌드 과정 없이 브라우저에서 바로 돌아갑니다.

## 다른 PC에서 이어서 작업하기

준비물: [Git](https://git-scm.com), [Node.js 22 이상](https://nodejs.org), GitHub 로그인

```
git clone https://github.com/aijunny0604-alt/jeongsok-defense.git
cd jeongsok-defense
npx serve .
```

화면에 나온 주소를 브라우저로 열면 게임이 켜집니다. 처음 켤 때는 Three.js와 글꼴을 받아야 해서 인터넷이 필요합니다.
작업을 시작할 때는 `git pull`, 끝낼 때는 `git add -A`, `git commit -m "바꾼 내용"`, `git push` 순서로 합니다.

Claude Code로 작업한다면 이 폴더를 열고 "ARCHITECTURE.md 읽고 이어서 작업해줘"라고 하면 됩니다.

## 파일 안내

| 파일 | 하는 일 |
|---|---|
| `game.js` | 교통 흐름, 적, 전투 |
| `arms.js`, `shots.js`, `fx.js` | 무기 20종의 발사·재장전 동작, 날아가는 탄, 불·연기 이펙트 |
| `world.js`, `relief.js` | 3D 화면, 언덕·다리·물이 있는 입체 지형 |
| `maps.js`, `maps/` | 맵 8종 (만드는 법은 [MAP_GUIDE.md](MAP_GUIDE.md)) |
| `boss.js`, `stage.js` | 최종 보스 5명, 맵 클리어와 별 |
| `cards.js`, `vault.js`, `collection.js` | 카드, 금고와 저장, 컬렉션·덱·퀘스트 |
| `pack.js`, `shop.js`, `mini.js`, `chest.js` | 카드깡, 카드샵, 뽑기방, 보물상자 |
| `ui.js`, `cardinfo.js` | 화면 조작, 큰 카드 설명판 |
| `audio.js`, `synth.js` | 소리 |
| `tools/` | 자동 점검 도구 |
| `ios-app/` | 아이폰 앱. 자세한 순서는 그 안의 README |

구조와 규칙은 [ARCHITECTURE.md](ARCHITECTURE.md)에 있습니다.

## 점검

```
npx playwright install chromium
node tools/run.mjs tools/smoke.mjs --size=390x844 --out=preview/smoke
```

## 아이폰 앱

`main`에 올리면 GitHub Actions가 앱을 빌드하고 가짜 아이폰 화면을 찍어 줍니다. Actions 탭의 `iOS`에서 봅니다.
실제 아이폰이나 앱스토어에 올리려면 Apple 개발자 계정이 필요합니다.

## 저장 데이터

카드, 코인, 기록은 각 기기의 브라우저에 저장됩니다. PC를 옮기면 게임 진행은 따라오지 않습니다.
