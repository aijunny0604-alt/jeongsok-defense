# 1차선 정속충 박살내기 티저

- `video/jeongsok-teaser.mp4` 완성본 (2분 54초, 1080×1920), `bgm.mp3` 음악만, `jeongsok-teaser-cover.jpg` 표지
- `make/` 다시 만들 때 쓰는 제작 파일. 게임 버전은 main 6687de7 기준
- 게임 사이트에 올라가지 않도록 main 과 분리한 가지다. main 에 합치지 않는다

## 다시 만드는 법
경로는 `/home/claude/tz2` 에 `make/` 내용을, `/home/claude/jeongsok-defense` 에 게임 main 을 둔 상태로 적혀 있다. `h.py` 는 `/home/claude/js/t` 에 둔다.
필요한 것: python playwright(크로미움), ffmpeg, ImageMagick, fluidsynth + FluidR3_GM.sf2, mido, pedalboard, soundfile, scipy

1. `python3 film_cine.py seg 0,1,2,...` : 3D 인트로, 보스, 맵, 무기 클로즈업, 진화, 타이틀 → `tNN.mp4` (장면은 `cine.js` 의 TB)
2. `python3 film.py BCDHPQRTWXYZ` : 실제 플레이와 카드깡·도감·합성·강화 → `segX.mp4` (장면은 `film.py` 의 S, `sysc.py` 의 SY)
3. `python3 bgm.py && python3 mix_bgm.py` : 음악
4. `python3 join.py` : 순서대로 이어 붙이고 효과음과 음악을 섞는다

장면 하나만 고치려면 그 파일만 지우고 다시 찍은 뒤 4번만 한다. 이미 있는 파일은 건너뛴다. 전체 촬영은 그래픽카드 없이 1시간 남짓 걸린다.
화면 흔들림 세기는 `live.js` 의 `c.tr*=.36`, `cine.js` 의 `CAM.sh??.05`.
