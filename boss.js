/* =====================================================================
   맵 보스 5종과 낡은 차 2종. game.js가 부르는 곳: Boss.spawn / drive / hit / tap / down / fled / tick / draw / hud
   규칙은 하나씩만: 방패는 두드려 깬다 / 노래는 두드려 끊는다 / 멈추면 2배로 때린다 / 형제는 같이 잡는다
   ===================================================================== */
Object.assign(BAD, {
  brake: { kind: 'oldsedan', n: '급정거 빌런', d: '잘 가다가 이유 없이 멈춘다', col: '#a3b39d', hp: 1.6, v: 60, w: 4, k: 8, say: ['어? 여기 아닌가', '잠깐만요 전화 좀', '방금 뭐 지나갔나?', '내비가 멈추래요', '창문 좀 닫고요'] },
  drift: { kind: 'oldhatch', n: '깜빡이 실종', d: '깜빡이 없이 1·2차로를 번갈아 막는다', col: '#d1bd5c', hp: 1.3, v: 55, w: 8, k: 6, say: ['깜빡이? 고장 났지', '들어가면 비켜 주겠지', '마음으로 켰어요', '어느 차로로 갈까'] }
}); BAD.bus.w = 5;
const BOSSES = [
  { key: 'guard', kind: 'guard', col: '#8fb8cf', name: '규정속도 수호자', line: '80이면 충분해. 다들 왜 그래?', hp: 25, v: 31, sh: .05, open: 7, ph: [.5], die: 1.5,
    say: ['뒤에서 빵빵거려도 80', '1차로도 80이 좋아', '나 때문에 막힌다고? 설마'], ow: ['때려도 80으로 간다', '속도는 못 바꿔', '방패 이거 내가 만든 건데'], up: '방패 더 단단히 묶었다!', bye: '80... 지켰는데...' },
  { key: 'disco', kind: 'disco', col: '#8a4fc0', name: '1차로 노래방 버스', line: '한 곡만 더 부르고 비켜 줄게', hp: 24, v: 31, cd: 9, ph: [.5], die: 1.7,
    say: ['박수! 짝짝짝!', '흔들흔들~ 차로도 흔들~', '다음 곡 예약했어'], ow: ['앙코르 나왔다!', '마이크 건드리지 마', '박자 틀렸잖아'], up: '2절 간다! 더 신나게!', bye: '간주... 점프...' },
  { key: 'hazard', kind: 'hazard', col: '#a5544c', name: '비상등 만능주의자', line: '비상등 켰잖아. 그럼 된 거지', hp: 20, v: 34, cd: 5, ph: [.5], die: 1.6, heal: .0022,
    say: ['잠깐이면 돼, 잠깐', '비상등은 무적이야', '알아서들 돌아가'], ow: ['비상등 안 보여?', '거 참 급하시네', '전화 중이라니까'], up: '비상등 두 배로 켠다!', bye: '비상등... 켰는데...' },
  { key: 'bro', kind: 'bro', col: '#4f86c0', name: '추월쇼 형제', line: '거의 다 추월했어. 30분째', hp: 8.5, v: 32, ph: [], die: 1.6,
    say: ['형, 나 추월 중이야', '아우야, 나도 추월 중이다', '5분이면 끝나', '속도 맞춰! 나란히!'], ow: ['비켜 줄 데가 없어', '우리 원래 나란히 가', '형 앞이 안 보여'], up: '', bye: '추월... 다음에 하자...' },
  { key: 'king', kind: 'dm1', col: '#ded6b8', name: '정속대마왕', line: '1차로는 내 거실이다', hp: 10.5, v: 32, sh: .032, open: 8, cd: 4, ph: [.72, .38], die: 2.6,
    say: ['내가 달리면 그게 기준이야', '추월? 그런 건 없다', '뒤차는 배경이지'], ow: ['감히 상향등을?', '양보는 해 본 적이 없다', '이 정도로는 안 비켜'], up: '', bye: '1차로가... 비었다...?' }
];
const Boss = (() => {
  const $e = (t, id, h = '') => { const e = document.createElement(t); e.id = id; e.innerHTML = h; e.hidden = true; document.body.append(e); return e; }, bar = $e('div', 'bossBar', '<div><b></b><i></i></div><section></section>'), card = $e('div', 'bossCard', '<div><small></small><b></b><p></p></div>'), dom = {}, set = (k, v, f) => { if (dom[k] !== v) { dom[k] = v; f(v); } };
  const xy = (p, f, r) => { const a = Math.cos(p.a), b = Math.sin(p.a); return { x: p.x + a * f - b * r, y: p.y + b * f + a * r }; }, here = c => pos(c.s, c.off), talk = (B, t, d = 2.2, c) => { B.say = { t: Array.isArray(t) ? pick(t) : t, d, c: c || B.c }; B.sayT = rnd(5, 8); }, live = B => B.parts.filter(c => !c.dead && !c.ko);
  const ring = (p, R, c, w = 9, d = .45) => FX.ring.push({ x: p.x, y: p.y, r: 10, R, t: 0, d, w, c });

  try { document.fonts.load('20px "Black Han Sans"', [...new Set('나도추월중1차로는내땅톡번' + JSON.stringify(BOSSES) + boss_words())].join('')); } catch (e) { /* 글꼴 없이 진행 */ }
  function boss_words() { return '팅쩌적와장창삑사리말끊기급정거쫓아냈다응급수리한대기절개통더둠칫흔들덩실꾸벅하암지루해형제여잠깐만초면고친아야알았어볼일봤출발왜들화났'; }
  /* ---------- 등장 ---------- */
  function spawn(i, mult = 1, tag = null) { // tag: 보스가 둘인 맵에서 { t: 등장 카드 윗줄, n: 체력바 이름 뒤 1/2 }
    const D = BOSSES[i]; if (!D) return null; if (G.boss) { (G.bossQ = G.bossQ || []).push([i, mult, tag]); return null; } // 한 번에 하나만. 밀린 보스는 차례를 기다린다
    const B = G.boss = { i, D, tag, st: 'enter', t: 0, ph: 0, parts: [], sayT: 4, cd: D.cd || 0, sh: 0, open: 0, inv: 0, stun: 0, lag: {}, now: 0 }, s = Math.min(IN, IN + entry(0) - SIZE[D.kind][0] / 2 - 20, D.key === 'bro' ? IN + entry(1) - 70 : 1e9);
    for (let k = 0; k < (D.key === 'bro' ? 2 : 1); k++) { const c = addBad('boss', { boss: { kind: D.kind, n: D.name, col: k ? '#d9853f' : D.col, v: D.v, say: D.say }, s, lane: k }); c.max = c.hp = c.max / BAL.boss * D.hp * mult; c.bk = B; c.sayT = 1e9; c.v = 200; c.acc = 320; c.k = k; if (D.key === 'disco') c.wide = 2; B.parts.push(c); }
    B.c = B.parts[0]; if (!G.demo) { Snd.boss(); trauma(.4); vms('경고 : 1차로에 거대한 민폐 접근'); } return B;
  }
  const cruise = B => clamp(LEN / 1700 * B.D.v, 15, 62); // 맵이 짧거나 길어도 지나가는 시간이 비슷하다
  function intro(B) { B.st = 'intro'; B.it = 1.9; const c = B.c; c.acc = 70; slow(.3, 1.9); focus(c, 1.55, 1.9); if (G.demo) { B.it = 0; return; } const q = card.firstChild.children; q[0].textContent = B.tag ? B.tag.t : (B.i > 3 ? '마지막 민폐 등장' : '1차로 최종 점거'); q[1].textContent = B.D.name; q[2].textContent = '“' + B.D.line + '”'; card.className = ''; card.hidden = false; cam.lines = 1; Snd.boom(2); Snd.siren(1); buzz([60, 40, 120]); }
  function fight(B) { B.st = 'fight'; B.it = 0; if (cam.f && cam.f.o === B.c) cam.f = null; if (cam.slow === .3) cam.slowT = 0; card.className = 'out'; setTimeout(() => { if (!G.boss || G.boss.st !== 'intro') card.hidden = true; }, 200); if (B.D.sh && B.D.key === 'guard') raise(B); }
  addEventListener('pointerdown', () => { const B = G && G.boss; if (B && B.st === 'intro' && B.it < 1.6) B.it = 0; }, true); // 톡 누르면 넘어간다. 누른 동작은 그대로 게임에 전달된다

  /* ---------- 기술 네 가지. 보스마다 하나, 마지막 보스는 약하게 섞어 쓴다 ---------- */
  function raise(B) { B.sh = 1; B.rise = 0; const p = here(B.c); ring(p, 90, '#59dcff'); Snd.slap(); Snd.charge(); G.ammo = Math.max(G.ammo, 4); }
  function chip(B, v, p) { if (B.sh <= 0) return; B.sh -= v; if (Math.random() < .3) spark(p.x + rnd(-30, 30), p.y + rnd(-20, 20), 2, '#a8f0ff', 30); if (B.sh > 0) { if (G.t > (B.tk || 0)) { B.tk = G.t + .5; text(p.x + rnd(-30, 30), p.y, '팅!', 20, '#a8f0ff', 60); Snd.hit(); } return; }
    B.sh = 0; B.open = B.D.open - B.ph; B.rise = 0; text(p.x, p.y, '와장창!', 40, '#59dcff', 165, 'w'); Snd.crash(); Snd.boom(1.6); trauma(.5); cam.stop = Math.max(cam.stop, .07); ring(p, 170, '#59dcff', 12); for (let i = 0; i < 26; i++) FX.p.length < PMAX && FX.p.push({ db: 'chunk|' + pick(['#9feaff', '#ffffff', '#d2a566']), x: p.x + rnd(-40, 40), y: p.y + rnd(-20, 20), z: 30, vx: rnd(-220, 220), vy: rnd(-220, 220), vz: rnd(120, 420), t: 0, d: rnd(.8, 1.5), a: rnd(TAU), b: rnd(TAU), va: rnd(-15, 15), s: rnd(.5, 1.1) }); talk(B, ['내 방패! 어제 만들었는데!', '테이프를 더 감을걸']); }
  function shieldT(B, dt) { if (B.sh > 0) return; B.open -= dt; if (B.open < 1.3 && !B.rise) { B.rise = 1; talk(B, '방패 다시 세운다!', 1.4); Snd.charge(); } if (B.open <= 0) raise(B); }
  function singT(B, dt, L) { // 준비 동작 동안 3번 두드리면 끊긴다. 못 끊으면 가까운 무기가 춤춘다
    const S = B.sk, c = B.c; if (!S) { if ((B.cd -= dt) < 0 && c.s < LEN - 60) { B.sk = { k: 'sing', p: 0, t: 2.8, T: 2.8, need: 3 }; G.ammo = Math.max(G.ammo, 4); talk(B, L.tell, 2.6); Snd.charge(); } return; } S.t -= dt; const p = here(c);
    if (!S.p) { if (S.need <= 0) { B.sk = null; B.stun = 3.6; B.cd = B.D.cd + 3; text(p.x, p.y, L.fail, 42, '#ffe14d', 165, 'w'); talk(B, L.no, 2.6); Snd.deny(); Snd.skid(); Snd.boom(1); trauma(.35); ring(p, 120, '#ffe14d'); return; }
      if ((B.nt = (B.nt || 0) - dt) < 0) { B.nt = .28; Snd.combo(Math.floor(S.t * 4)); ring(p, 60, '#ff6ad5', 4, .3); } if (S.t <= 0) { S.p = 1; S.t = 1.5; S.n = 0; } return; }
    const n = Math.floor((1.5 - S.t) / .3); if (n > S.n || !S.n) { S.n = n + (S.n ? 0 : 1); ring(p, 270, pick(['#ff6ad5', '#4fe0ff', '#ffe14d']), 10, .7); Snd.horn(); Snd.combo(n + 3); for (const u of G.units) if (u && Math.hypot(u.x - p.x, u.y - p.y) < 270) { if (!(u.dance > 0)) text(u.x, u.y, pick(L.fx), 15, '#ff9be6', 60); u.dance = 4; } } if (S.t <= 0) { B.sk = null; B.cd = B.D.cd - B.ph * (B.D.key === 'disco' ? 2.5 : 0); }
  }
  function stopT(B, dt, hold) { // 뚝 멈춘다. 멈춘 동안 피해 2배, 많이 맞으면 도망치듯 출발한다
    const S = B.sk, c = B.c, big = B.D.heal; if (!S) { if ((B.cd -= dt) < 0) { B.sk = { k: 'stop', p: 0, t: 1.1, d: 0 }; talk(B, big ? ['잠깐 비상등 켜고 전화 좀', '비상등! 이제 멈춰도 돼'] : ['어? 여기 아닌가', '갑자기 멈추고 싶네'], 2.4); Snd.combo(0); } return; } S.t -= dt;
    if (!S.p) { if (S.t <= 0) { S.p = 1; S.t = S.T = hold; Snd.skid(); Snd.crash(); trauma(.4); const p = here(c); text(p.x, p.y, '급정거!', 36, '#ff9416', 165, 'w'); ring(p, 110, '#ff9416'); for (let i = 0; i < 8; i++) dust(c); } return; }
    c.v = Math.max(0, c.v - 520 * dt); if (big && c.block > 0 && c.hp < c.max) { const top = B.ph ? c.max * B.D.ph[B.ph - 1] : c.max, h = Math.min(10, c.block) * big * c.max * dt; if (c.hp < top) c.hp = Math.min(top, c.hp + h); if ((B.nt = (B.nt || 0) - dt) < 0) { B.nt = .5; const p = here(c); text(p.x + rnd(-26, 26), p.y, '+' + fmt(Math.min(10, c.block) * big * c.max * .5), 17, '#7dffb0', 70); } }
    if (S.t <= 0 || (S.d > c.max * .13 && S.t < S.T - 1.6)) { const hurtful = S.t > 0; B.sk = null; B.cd = B.D.cd; talk(B, hurtful ? ['알았어, 가면 되잖아!', '아야! 간다, 가!'] : ['볼일 다 봤다. 출발~', '왜들 화났어?']); if (hurtful) { const p = here(c); text(p.x, p.y, '쫓아냈다!', 30, '#7dffb0', 165); } }
  }
  /* 형제: 하나가 쓰러지고 7초 안에 나머지도 잡아야 한다. 늦으면 딱 한 번 고쳐 준다 */
  function broT(B, dt) {
    const [a, b] = B.parts; if (!a.dead && !b.dead) { const s = Math.min(a.s, b.s) + Math.abs(a.s - b.s) / 2; a.s = b.s = s; a.v = b.v = Math.min(a.v, b.v); } const ko = B.parts.find(c => c.ko && !c.dead); if (!ko) return; const o = live(B)[0]; if (!o) return; const p = here(ko), q = here(o); B.koT -= dt; if (Math.random() < dt * 20) part('smoke', p.x + rnd(-20, 20), p.y + rnd(-10, 10), 0, 0, .8, 34, 0, 30, 70);
    if (Math.random() < dt * 8) spark(p.x, p.y, 3, '#ffe14d', 24); if (B.koT > 0) return; ko.ko = 0; ko.hp = ko.max * .35; B.fixed = 1; B.ph = 1; text(p.x, p.y, '응급 수리!', 32, '#7dffb0', 165, 'w'); ring(p, 110, '#7dffb0'); Snd.merge(); talk(B, '테이프로 붙였다! 한 번만 봐줘', 2.4, ko); beam(q.x, q.y, p.x, p.y, 9, '#7dffb0', .5);
  }
  const TICK = {
    guard: shieldT, disco(B, dt) { const c = B.c; B.sw = (B.sw || 0) + dt * (B.stun > 0 ? .2 : .85 + B.ph * .5); c.off = 15 - 15 * Math.cos(B.sw); c.yaw = Math.sin(B.sw) * .16; singT(B, dt, { tell: ['아아, 마이크 테스트', '다음 곡! 전주 나온다'], fail: '삑사리!', no: ['앗, 음 이탈!', '마이크가 꺼졌어!'], fx: ['둠칫', '흔들', '덩실'] }); },
    hazard: (B, dt) => stopT(B, dt, 5 + B.ph), bro: broT,
    king(B, dt) { if (!B.ph) stopT(B, dt, 3); else if (B.ph === 1) shieldT(B, dt); else { const c = B.c; B.sw = (B.sw || 0) + dt * .6; c.off = 12 - 12 * Math.cos(B.sw); singT(B, dt, { tell: ['훈화 말씀이 있겠다', '자, 다들 잘 들어라'], fail: '말 끊기!', no: ['내 말 아직 안 끝났다!', '어허, 말을 끊어?'], fx: ['꾸벅', '하암', '지루해'] }); } }
  };

  /* ---------- 단계 전환과 최후 ---------- */
  function phase(B) {
    const c = B.c, p = here(c); B.ph++; B.sk = null; B.stun = 0; B.sh = 0; B.open = 2.2; B.rise = 1; B.cd = 3.5; B.inv = 1.5; B.pt = 0; slow(.4, .9); focus(c, 1.45, 1.5); cam.lines = 1; trauma(.6); explode(p.x, p.y, 1.1); debris(p.x, p.y, c.col, 18); Snd.boom(2.4); Snd.siren(1); ring(p, 200, '#ff9416', 13, .6); c.burn = 0;
    if (B.D.key === 'king') { const f = B.ph === 1, k = f ? 'fort' : 'throne', o = c.kind; if (!f) { for (let i = 0; i < 4; i++) later(.12 * i, () => explode(p.x + rnd(-60, 60), p.y + rnd(-30, 30), 1.4)); FX.wreck.push({ c: { kind: 'forttr', col: '#a89a8c' }, x: p.x, y: p.y, a: p.a, vx: rnd(-90, 90), vy: -120, z: 8 + p.h, vz: 380, rx: 0, rz: 0, wx: 4, wy: 3, wz: 3 }); } c.kind = k; [c.len, c.w] = SIZE[k]; c.was = o; if (!f) c.wide = 2; if (!G.demo) banner(f ? '트로피 요새 합체!' : '날아오른 1차로 왕좌!', f ? '1차로 지킴이 상패가 가득' : '이제 하늘 차로까지 막는다', '#ffd21f', 1.9); talk(B, f ? '내 업적을 봐라! 전부 1차로다!' : '그래, 날면 되지! 비킬 순 없다!', 3); }
    else { banner('성질났다!', B.D.up, '#ff9416', 1.4); talk(B, B.D.ow, 2.6); }
  }
  function down(c) { // 체력이 바닥났다. true면 아직 kill을 부르지 않는다
    const B = c.bk; if (B.st === 'dying') return true; const o = live(B).filter(x => x !== c)[0]; c.burn = 0;
    if (o) { const p = here(c); explode(p.x, p.y, 1.9); trauma(.6); Snd.crash(); debris(p.x, p.y, c.col, 20); c.hp = 0;
      if (!B.fixed) { c.ko = 1; B.koT = 7; B.c = o; text(p.x, p.y, '한 대 기절!', 32, '#ffe14d', 165, 'w'); talk(B, '잠깐만! 7초면 고친다!', 2.4, o); return true; }
      B.c = o; c.dead = true; FX.wreck.push({ c, x: p.x, y: p.y, a: p.a, vx: rnd(-90, 90), vy: -90, z: 4 + p.h, vz: 420, rx: 0, rz: 0, wx: 5, wy: 3, wz: 5 }); talk(B, '형제여! 추월은 내가 마저 할게', 2.4, o); return true; }
    c.hp = 1; B.c = c; B.st = 'dying'; B.dt = 0; B.bt = 0; B.sk = null; B.sh = 0; slow(.5, 2.4); focus(c, 1.6, 4); cam.lines = 1; talk(B, B.D.bye, 3); Snd.duck(3); Snd.charge(); trauma(.6); flash('#fff', .3); return true;
  }
  function dying(B, dt) { // 1) 온몸에서 연쇄 폭발 2) 하늘로 뜬다 3) 대폭발과 함께 길이 뚫린다
    B.dt += dt; const c = B.c, L = c.len / 2, p = here(c); for (const x of B.parts) x.v = 0; if ((B.bt -= dt) < 0) { B.bt = .15; const t = pick(B.parts.filter(x => !x.dead)), q = xy(here(t), rnd(-L, L), rnd(-t.w / 2, t.w / 2)); explode(q.x, q.y, rnd(.45, .85)); debris(q.x, q.y, pick([t.col, '#ffc62b', '#d3d8d4']), 7); coins(q.x, q.y, 2); trauma(.16); Snd.crash(); }
    if (B.dt > B.D.die) finish(B);
  }
  function finish(B) {
    const c = B.c, p = here(c), i = B.i, big = i > 3; for (const x of B.parts) if (x !== c && !x.dead) { x.dead = true; const q = here(x); FX.wreck.push({ c: x, x: q.x, y: q.y, a: q.a, vx: 110, vy: -110, z: 4 + q.h, vz: 460, rx: 0, rz: 0, wx: 6, wy: -3, wz: 5 }); }
    if (B.D.key === 'disco') { const q = pos(c.s - 34, c.off); FX.wreck.push({ c: { kind: 'discoR', col: c.col }, x: q.x, y: q.y, a: q.a, vx: 90, vy: -80, z: 4 + q.h, vz: 430, rx: 0, rz: 0, wx: 5, wy: 4, wz: 3 }); }
    c.block = Math.max(c.block, 3); G.boss = null; c.bk = null; if (c.wide) c.wide = 0; kill(c, 1); mushroom(p.x, p.y); Snd.vroom(); G.gold += Math.round(80 + G.wave * 9);
    Fx.shock(p.x, p.y, 320, '#ff8a24');
    later(.35, () => { FX.ent.push({ k: 'wave', t: 0 }); Snd.vroom(); Snd.clear(); later(.9, () => text(p.x, p.y, Stage.more() ? '하나 잡았다!' : '1차로 개통!', 46, '#7dffb0', 110, 'w')); let n = 0; for (const o of G.cars) if (!o.bad) { o.boost = 4.5; o.stuck = 0; if (o.lane < 2) o.v = Math.max(o.v, 95); if (n < 4 && Math.random() < .25) { n++; say(o, pick(['드디어 뚫렸다!!', '속이 뻥!', '집에 갈 수 있다!', '최고다 진짜!', '이 맛이지!'])); } } }); // 막혔던 차들이 한꺼번에 튀어 나간다
    if (!G.demo) for (let k = 0; k < (big ? 16 : 6); k++) later(.3 + k * .16, () => { const x = p.x + rnd(-150, 150), y = p.y + rnd(-130, 130), C = ['#ffd21f', '#ff6ad5', '#4fe0ff', '#7dffb0', '#ffffff']; ring({ x, y }, 60, pick(C), 6, .4); for (let j = 0; j < 9 && FX.p.length < PMAX - 100; j++) FX.p.push({ db: 'chunk|' + pick(C), x, y, z: 90, vx: rnd(-150, 150), vy: rnd(-150, 150), vz: rnd(40, 320), t: 0, d: rnd(1.1, 2), a: rnd(TAU), b: rnd(TAU), va: rnd(-16, 16), s: rnd(.3, .6) }); if (big && k % 3 === 0) explode(x, y, 1.6); });
    if (!G.demo && window.onBossDead) window.onBossDead(i); next();
  }
  const next = () => { if (G.bossQ && G.bossQ.length) spawn(...G.bossQ.shift()); };
  function fled(c) { const B = c.bk; for (const x of B.parts) { x.bk = null; x.haz = 0; if (x !== c) { x.dead = true; x.bad = false; } } G.boss = null; if (window.onBossFled) window.onBossFled(B.i); next(); return 45; }

  /* ---------- game.js 고리 ---------- */
  function hit(c, d, quiet) { // 실제로 들어갈 피해를 돌려준다. 0이면 막혔다
    const B = c.bk, p = here(c); if (B.st !== 'fight' || B.inv > 0) return 0; if (c.ko) { const o = live(B)[0]; if (o) hurt(o, d * .5, 1, quiet); return 0; }
    if (B.sh > 0) { chip(B, d / (c.max * B.D.sh) + (quiet ? 0 : .004), p); return 0; } if (B.D.sh && B.ph < 2 && !(B.D.key === 'king' && !B.ph)) d *= 1.3; if (B.stun > 0) d *= 1.6; const S = B.sk; if (S && S.k === 'stop' && S.p) { d *= 2; S.d += d; if (!quiet && G.t > (B.x2 || 0)) { B.x2 = G.t + .45; text(p.x + rnd(-40, 40), p.y, '2배!', 21, '#ffd21f', 85); } }
    if (!quiet && G.t > (B.owT || 0) && !B.say) { B.owT = G.t + rnd(2.5, 4.5); talk(B, B.D.ow, 1.8, c); }
    const th = B.D.ph[B.ph]; if (th && c.hp - d <= c.max * th) { d = Math.max(.01, c.hp - c.max * th); phase(B); } return d;
  }
  function tap(c) { const B = c.bk; if (!B || B.st !== 'fight') return; const p = here(c); if (B.sh > 0) { chip(B, .15, p); text(p.x + rnd(-24, 24), p.y, '쩌적!', 24, '#fff', 80, 'w'); trauma(.1); } else if (B.sk && B.sk.k === 'sing' && !B.sk.p) { B.sk.need--; text(p.x, p.y, B.sk.need > 0 ? B.sk.need + '번 더!' : '', 26, '#ffe14d', 100); Snd.hit(); } }
  function drive(c, v0, dt) {
    if (c.bk) { const B = c.bk; if (B.st === 'enter') return 230; if (B.st === 'dying') return 1; let v = cruise(B); if (B.st === 'phase' || B.inv > 0 || B.stun > 0) v *= .35; if (B.D.key === 'guard') v = cruise(B); return v; }
    if (c.type === 'brake') { c.old = 1; if (c.s < 60) return v0; if (Math.random() < dt * 2) { const p = pos(c.s - 20, c.off + 6); part('smoke', p.x, p.y, 0, 0, .7, 13, 0, 5, 26); }
      if ((c.brkT -= dt) < 0) { if (!c.haz) { c.haz = 1; Snd.skid(); dust(c); const p = here(c); text(p.x, p.y, '!', 46, '#ff3b2e', 66); say(c, pick(c.says)); } c.v = Math.max(0, c.v - 430 * dt); v0 = 1; if (c.brkT < -1.7) { c.haz = 0; c.brkT = rnd(3.2, 6); if (Math.random() < .6) say(c, pick(['자, 가 볼까', '왜들 그래?', '아무 일 없었다'])); } } }
    else if (c.type === 'drift') { c.old = 1; c.drift = 15; if ((c.drT = (c.drT ?? 1.5) - dt) < 0 && c.s > 50) { const o = c.lane ? 0 : 1, N = around(c, o); if (N.gf < 9 || N.gb < 9) c.drT = .25; else { c.from = c.lane; c.lane = o; c.drT = rnd(3.6, 6); if (Math.random() < .6) say(c, pick(c.says)); } } }
    return v0;
  }
  function tick(dt) {
    for (const u of G.units) if (u && u.dance > 0) u.dance -= dt; const B = G.boss; if (!B) return; const c = B.c; if (B.parts.every(x => x.dead)) { G.boss = null; return next(); } B.t += dt; for (const x of B.parts) { x.held = 0; x.sayT = 1e9; if (x !== c && x.bad && !x.dead && x.s < 40) x.s = c.s; }
    if (B.say && (B.say.d -= dt) < 0) B.say = null; if (B.inv > 0) B.inv -= dt; if (B.stun > 0) B.stun -= dt; if (B.st === 'dying') return dying(B, dt);
    if (B.D.key === 'bro') broT(B, dt); if (B.st !== 'enter') { const v = cruise(B), S = B.sk; if (B.D.key === 'guard') c.v = v; else if (B.stun <= 0 && B.inv <= 0 && !(S && S.k === 'stop' && S.p)) c.v = Math.max(c.v, v * .85); } // 맞아도 느려지지 않는다. 수호자는 무슨 일이 있어도 같은 속도
    if (B.st === 'enter') { if (c.s > Math.min(150, LEN * .12) || (B.t > 6 && c.s > 20)) intro(B); return; } if (B.st === 'intro') { B.ig = (B.ig || 0) + dt; if (B.it <= 0 || B.ig > 2) fight(B); return; }
    if (B.inv > 0) return; if ((B.sayT -= dt) < 0) talk(B, B.D.say, 2.2, pick(live(B))); if (B.D.key === 'bro' || B.stun > 0) return; TICK[B.D.key](B, dt);
  }

  /* ---------- 그리기 ---------- */
  let made = 0, flagG;
  const tx = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; f(g, w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false, alphaTest: .05 }); };
  function make() {
    made = 1; const D = Models.def, PL = THREE.PlaneGeometry;
    D('bs|80', new PL(3.6, 3.6), tx(256, 256, g => { g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.fillStyle = '#14181a'; g.fill(); g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.fillStyle = '#e5281a'; g.fill(); g.beginPath(); g.arc(128, 128, 82, 0, TAU); g.fillStyle = '#fffbe9'; g.fill(); g.fillStyle = '#14181a'; g.font = '104px ' + FONT; g.fillText('80', 126, 134); g.fillStyle = '#ffd94acc'; for (const [x, y, a] of [[30, 60, -.8], [226, 60, .8], [128, 238, 0]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-34, -11, 68, 22); g.restore(); } }));
    D('bs|bub', new THREE.SphereGeometry(1, 36, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 1 }, t: { value: 0 }, h: { value: 0 }, N: { value: null } }, vertexShader: 'varying vec3 n,v,o;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);o=position;gl_Position=projectionMatrix*p;}', // k: 남은 방패. 줄수록 붉어지고 금이 간다
      fragmentShader: 'uniform float k,t,h;uniform sampler2D N;varying vec3 n,v,o;void main(){float r=pow(1.-abs(dot(n,v)),1.9);vec3 c=mix(vec3(1.,.3,.16),vec3(.2,.72,1.),smoothstep(.15,.75,k));vec2 q=vec2(o.x*.55+o.z*.2,o.y*.6+o.z*.35);vec4 a=texture2D(N,q+vec2(t*.05,-t*.09)),b=texture2D(N,q*2.1-vec2(t*.08,t*.05));float w=a.b*.8+b.b*.5,g=smoothstep(.35+k*.65,.5+k*.65,b.b+a.b*.4);float I=.08+r*(.55+.7*a.r)+w*(.16+r*.7)+h*.45;vec3 z=c*I*1.2+vec3(1.)*(pow(r,4.)*.35+g*.85+w*w*.18);gl_FragColor=vec4(z,min(.8,I*.42+g*.6));}' }), { own: 1 });
    D('bs|ball', new THREE.SphereGeometry(1.35, 14, 10).toNonIndexed(), (() => { const m = tx(256, 128, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) { g.fillStyle = ['#ffffff', '#cfe6ff', '#8fb4e8', '#ffd0f2', '#6d7fb8'][(i * 7 + j * 5) % 5]; g.fillRect(i * 16, j * 12.8, 16, 12.8); g.strokeStyle = '#3b3a58'; g.lineWidth = 2; g.strokeRect(i * 16, j * 12.8, 16, 12.8); } }); return m; })());
    flagG = new PL(8.6, 3.9, 14, 2); D('bs|flag', flagG, tx(640, 290, (g, w, h) => { g.fillStyle = '#c5261a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffd21f'; g.lineWidth = 20; g.strokeRect(14, 14, w - 28, h - 28); g.font = '118px ' + FONT; g.lineWidth = 22; g.strokeStyle = '#3a0805'; g.fillStyle = '#fff'; for (const [t, y] of [['1차로는', 92], ['내 땅', 205]]) { g.strokeText(t, w / 2, y); g.fillText(t, w / 2, y); } }));
    const sg = (a, c) => tx(384, 128, (g, w, h) => { g.fillStyle = '#14181a'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 20); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 14); g.fill(); g.fillStyle = '#14181a'; g.font = '72px ' + FONT; g.fillText(a, w / 2, h / 2 + 4); }); D('bs|s0', new PL(5.4, 1.8), sg('추월 중', '#ffd21f')); D('bs|s1', new PL(5.4, 1.8), sg('나도 추월', '#ff9a3c'));
    D('bs|note', new PL(1.9, 1.9), tx(96, 96, g => { g.fillStyle = '#fff'; g.strokeStyle = '#14181a'; g.lineWidth = 9; const f = () => { g.beginPath(); g.ellipse(32, 70, 15, 11, -.3, 0, TAU); g.moveTo(42, 68); g.lineTo(42, 18); g.lineTo(74, 12); g.lineTo(74, 30); g.lineTo(50, 34); g.lineTo(50, 68); }; f(); g.stroke(); f(); g.fill(); }), { own: 1 });
  }
  let DH = 0, DS = 0, DP = { x: 0, y: 0, a: 0 }; const up = (x, y) => DS ? DH + ((x - DP.x) * Math.cos(DP.a) + (y - DP.y) * Math.sin(DP.a)) * DS : DH, M3 = (k, x, y, z, ...a) => Models.put(k, x, y, z + up(x, y), ...a); // DH: 기준면 위 길 높이, DS: 오르막 기울기
  const lamp = (q, z, r, R, G2, B, a) => Parts.pt(1, q.x, q.y, z + up(q.x, q.y), r, R, G2, B, a);
  function draw(c) {
    const B = c.bk, t = G.t, p = here(c); DH = p.h || 0; DS = LG || REL ? p.sl : 0; DP = p; if (B) c.ph0 = DH; if (!made) make();
    if (!B) { const L = c.len / 2, on = Math.sin(t * 11) > 0, one = Math.sin(t * 7) > 0; if (c.haz ? on : c.type === 'brake' && one) for (const f of [-1, 1]) for (const r of c.haz ? [-1, 1] : [1]) { const q = xy(p, f * L * .96, r * c.w * .42); lamp(q, 9, c.haz ? 40 : 17, 1, .58, .06, 1); } if (c.haz) Fx.glow(p.x, p.y, 42, '#ff9416', 1, 'select', 2 + DH); return; } // 비상등, 끄는 걸 잊은 깜빡이
    c.px = p.x; c.py = p.y; const dy = B.st === 'dying', K = B.D.key, S = B.sk, D = B.D, late = dy ? clamp((B.dt / D.die - .72) / .28, 0, 1) : 0, jig = dy ? 2.5 : B.inv > 0 ? 2 : 0; let hot = 0; if (c.flash > 0 && t > (c.nf || 0)) { c.nf = t + .6; c.fl = t + .035; } hot = c.fl > t || (B.inv > 1.2);
    const body = (k, s, z = 0, o = {}) => { const q = pos(s, c.off + (o.off || 0)), ry = -(q.a + (c.yaw || 0)) + (o.ry || 0), m = Models.put(k, q.x + rnd(-jig, jig), q.y + rnd(-jig, jig), 1 + z + (q.h || 0) + late * late * 46, ry, o.k || 1); if (hot) m.material = Models.mats.hit; if (c.sq) squash(m, c.sq); m.position.x += (c.nx || 0) / 10; m.position.z += (c.ny || 0) / 10; m.rotation.x = (o.rx || 0) + (c.rx || 0) * .5 + late * .5; m.rotation.z = (o.rz || 0) + late * .25 + (DS ? Math.atan(q.sl) : 0); m.position.y += Math.abs(Math.sin(t * 9 + c.ph)) * .05; q.a += c.yaw || 0; return q; };
    const car = (k, col) => 'car|' + k + '|' + col, dive = c.v < 12 && B.st === 'fight' ? -.03 : 0, L = c.len / 2, stop = S && S.k === 'stop', sing = S && S.k === 'sing';
    if (!dy) { const col = stop && S.p ? (Math.sin(t * 16) > 0 ? '#ffd21f' : '#ff5a1e') : B.sh > 0 ? '#59dcff' : B.stun > 0 ? '#ffe14d' : '#ff2a14'; Fx.mark(p.x, p.y, 2 + DH, L + 20, c.w * .5 + 20, p.a, col, .95, .3); }
    if (K === 'guard') { body(car('guard', c.col), c.s, 0, { rx: Math.sin(t * 3) * .015 }); const q = xy(p, -5, 0), sp = B.rise ? t * 14 : Math.sin(t * 1.6) * .22, k = B.sh > 0 || B.rise ? 1 : .8, m = M3('bs|80', q.x, q.y + 4, 56 + late * 46, sp, k); m.rotation.x = -.45; if (!(B.sh > 0) && !B.rise) m.rotation.z = Math.sin(t * 9) * .25 - .35; }
    if (K === 'disco') { const bop = Math.abs(Math.sin(t * (sing ? 11 : 6))) * (B.stun > 0 ? 0 : 1), F = body(car('disco', c.col), c.s + 33, bop * 1.6, { rx: Math.sin(t * 6) * .035, rz: B.stun > 0 ? -.03 : 0 }), R = body(car('discoR', c.col), c.s - 32, (1 - bop) * 1.6, { rx: -Math.sin(t * 6) * .035 }), j = pos(c.s + 1, c.off); for (let i = -1; i < 2; i++) { const u = pos(c.s + 1 + i * 2.6, c.off), m = M3('car|bel|x', u.x, u.y, 1, -u.a); if (hot) m.material = Models.mats.hit; }
      const q = xy(F, 2, 0), m = M3('bs|ball', q.x, q.y, 66 + bop * 2 + late * 46, t * (sing ? 7 : 2), sing && !S.p ? 1.25 + .15 * Math.sin(t * 20) : 1.1); m.rotation.x = .2; if (!(B.stun > 0)) for (let i = 0; i < 7; i++) { const a = t * 1.3 + i * TAU / 7, C = [[1, .4, .85], [.3, .85, 1], [1, .85, .25]][i % 3], z = xy(q, Math.cos(a) * 66, Math.sin(a) * 52); Fx.pool(z.x, z.y, 3 + up(z.x, z.y), sing ? 34 : 24, ...C, .9); Fx.ray(q.x, q.y, 66 + up(q.x, q.y), z.x, z.y, 3 + up(z.x, z.y), sing ? 3.4 : 1.8, ['#ff6ad5', '#4fe0ff', '#ffe14d'][i % 3], 0); }
      if (sing) for (let i = 0; i < 6; i++) { const e = (t * .8 + i / 6) % 1, a = i * 2.4, z = xy(R, Math.cos(a) * 60 * e, Math.sin(a) * 60 * e), n = M3('bs|note', z.x, z.y, 60 + e * 55, 0, 1 + e * .5); n.rotation.x = -.7; n.rotation.z = Math.sin(t * 8 + i) * .4; n.material.color.set(['#ff8be0', '#7ee9ff', '#ffe14d'][i % 3]); n.material.opacity = 1 - e; } }
    if (K === 'hazard') { body(car('hazard', c.col), c.s, 0, { rz: dive }); const f = stop ? 1 : .55, on = Math.sin(t * (stop ? 15 : 6)) > 0; if (on) { for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = xy(p, a * 43, b * 14); lamp(q, 25, 62 * f, 1, .56, .05, 1); if (stop) Fx.pool(q.x, q.y, 3 + DH, 66, 1, .5, .05, .6); } for (let i = 0; i < 4; i++) { const q = xy(p, -6, (i - 1.5) * 8.4); lamp(q, 40, 34 * f, 1, .56, .05, .9); } } if (c.block > 0 && stop && S.p) for (let i = 0; i < 3; i++) { const q = pos(c.s - L - 22 - i * 48, 0); Fx.flow(q.x, q.y, 4 + q.h, 70, 30, q.a, '#35ff92', .95 - i * .2); } }
    if (K === 'bro') { body(car('bro', c.col), c.s, c.ko ? -3 : 0, { rz: c.ko ? .05 : 0, rx: c.ko ? .13 * (c.k ? 1 : -1) + Math.sin(t * 30) * .01 : Math.sin(t * 5 + c.k * 2) * .02 }); if (!dy) { const q = xy(p, -14, 0), m = M3('bs|s' + c.k, q.x, q.y, 66 + Math.sin(t * 4 + c.k * 3) * 1.5, 0, c.ko ? .75 : .95); m.rotation.x = -.6; m.rotation.z = c.ko ? .5 : 0; } if (c.ko) for (let i = 0; i < 4; i++) { const a = t * 5 + i * TAU / 4; lamp({ x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 14 }, 62, 15, 1, .85, .2, 1); } }
    if (K === 'king') king(B, c, p, body, car, { dy, late, stop, sing, S, dive, hot });
    if (B.sh > 0) { const m = M3('bs|bub', p.x, p.y, 16, -p.a), u = m.material.uniforms, L2 = K === 'king' ? 8.6 : 5.6; m.scale.set(L2, K === 'king' ? 5.6 : 4.8, K === 'king' ? 4 : 3.4); u.N.value = Fx.noise.texture; u.k.value = B.sh; u.t.value = t; u.h.value = c.flash > 0 ? .5 : 0; }
    for (const u of G.units) if (u && u.dance > 0 && c === B.c) { const e = (t * 1.1 + u.cell * .37) % 1, n = Models.put('bs|note', u.x + Math.sin(t * 5 + u.cell) * 9, u.y, 52 + e * 34 + cz(u.cell), 0, 1.15); n.rotation.x = -.7; n.rotation.z = Math.sin(t * 8 + u.cell) * .5; n.material.color.set(K === 'king' ? '#cfd6ff' : '#ff8be0'); n.material.opacity = 1 - e * .8; }
    if (B.stun > 0) for (let i = 0; i < 5; i++) { const a = t * 4 + i * TAU / 5; lamp({ x: p.x + Math.cos(a) * 34, y: p.y + Math.sin(a) * 20 }, 74, 17, 1, .85, .2, 1); }
    if (c.brk > 0 || (stop && S.p)) { const q = xy(p, -L - 1, -c.w * .34); lamp(q, 14, 44, 1, .06, .03, 1); } // 반대쪽 후미등은 나갔다
    return true;
  }
  function king(B, c, p, body, car, o) {
    const t = G.t, { dy, late, stop, sing, S } = o, drop = B.inv > 0 ? clamp((B.inv - .5) / 1, 0, 1) : 0;
    if (c.kind === 'dm1') { body(car('dm1', c.col), c.s, 0, { rz: o.dive, k: 1.12 }); if (stop && Math.sin(t * 15) > 0) for (const a of [-1, 1]) for (const b of [-1, 1]) lamp(xy(p, a * 32, b * 11), 14, 44, 1, .56, .05, 1); return; }
    if (c.kind === 'fort') { body(car('fort', c.col), c.s + 50, 0, { rx: Math.sin(t * 5) * .02 }); const q = body(car('forttr', '#a89a8c'), c.s - 32, drop * drop * 190, { ry: drop * 2 }), f = xy(q, -46, 0); for (let i = 1; i < 4; i++) M3('chunk|#c9d2d5', p.x + (q.x - p.x) * i / 4, p.y + (q.y - p.y) * i / 4, 9, i, .5); flag(xy(q, 6, 0), 74 + drop * drop * 190, .74, hotF(o)); if (drop > .02 && drop < .2) { trauma(.12); part('dust', f.x + rnd(-40, 40), f.y + rnd(-20, 20), rnd(-90, 90), rnd(-60, 60), .6, 46, 0, 4, 20); } return; }
    // 3단계: 하늘을 나는 왕좌
    const z = 26 + Math.sin(t * 2.2) * 5 - drop * 26, q = body(car('throne', c.col), c.s, z, { rx: Math.sin(t * 1.7) * .05 - (c.yaw || 0), rz: .03 + Math.sin(t * 1.3) * .03 }); Fx.shade(p.x, p.y, 2 + DH, 70, 44, p.a, .6);
    for (const a of [-.34, .3]) for (const b of [-1, 1]) { const w = xy(q, a * 112, b * 30), y = z + 8 + late * 46; Fx.jet(w.x, w.y, y + up(w.x, w.y), w.x, w.y, y + up(w.x, w.y) - 30 - rnd(8), 20, '#ff7a1a'); Fx.pool(w.x, w.y, 2 + up(w.x, w.y), 34, 1, .45, .1, .7); }
    flag(xy(q, -44, 0), z + 98 + late * 46, 1, hotF(o)); for (const b of [-1, 1]) { const w = xy(q, 58, b * 12); lamp(w, z + 18, sing && !S.p ? 60 + 30 * (1 - S.t / S.T) : 30, 1, .95, .7, .95); }
  }
  const hotF = o => o.hot;
  function flag(q, z, k) { const a = flagG.attributes.position, t = G.t; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, Math.sin(x * .8 - t * 7) * .32 * (x + 4.3) / 6); } a.needsUpdate = true; const m = M3('bs|flag', q.x + 43 * k, q.y, z, 0, k); m.rotation.x = -.5; const s = M3('car|pole|x', q.x, q.y, z - 50 * k, 0, k); s.rotation.set(0, 0, 0); }

  let last = 0;
  function hud(g) { // 2D 캔버스 위 말풍선·눈부심과 DOM 체력바
    const now = performance.now(), real = Math.min(.05, (now - last) / 1000); last = now; const B = !G.demo && G.mode !== 'over' && G.boss; set('on', !!B && B.st !== 'enter' && B.st !== 'intro', v => { bar.hidden = !v; }); set('cls', !!B, v => { document.body.classList.toggle('bossing', v); if (!v) document.body.classList.remove('filmb'); if (!v) card.hidden = true; }); if (!B) { if (G.demo && G.boss) G.boss.it = 0; return; }
    document.body.classList.toggle('filmb', B.st === 'intro' || (B.st === 'dying' && G.mode === 'play'));
    if (B.st === 'intro' && (B.it -= real) <= 0) B.it = 0; const c = B.c, D = B.D, S = B.sk, K = D.key, sg = S && S.k === 'sing', st = S && S.k === 'stop';
    if (K === 'king' && B.ph === 2 && sg && c.px !== undefined) { const q = at2(c.px, c.py, 50 + (c.ph0 || 0)), k = S.p ? clamp(S.t / 1.5, 0, 1) : 1 - S.t / S.T, a = (reduce ? .1 : .27) * k, r = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, 330); r.addColorStop(0, `rgba(255,250,215,${a})`); r.addColorStop(.45, `rgba(255,244,190,${a * .5})`); r.addColorStop(1, 'rgba(255,244,190,0)'); g.fillStyle = r; g.fillRect(-OX, -OY, W + OX * 2, H + OY * 2); } // 상향등: 서서히 밝아졌다 사라진다. 번쩍이지 않는다
    const top = K === 'king' && B.ph === 2 ? 150 : K === 'king' && B.ph === 1 ? 120 : 98; if (sg && !S.p && c.px !== undefined) { const q = at2(c.px, c.py, 20 + (c.ph0 || 0)), R = 58, e = S.t / S.T; const rg = Fx.pic('ring', '#ffae1c'), z = R * 1.34; g.globalAlpha = .28; g.drawImage(rg, q.x - z, q.y - z, z * 2, z * 2); g.globalAlpha = 1; g.save(); g.beginPath(); g.moveTo(q.x, q.y); g.arc(q.x, q.y, z * 1.1, -Math.PI / 2, -Math.PI / 2 + TAU * e); g.closePath(); g.clip(); g.drawImage(rg, q.x - z, q.y - z, z * 2, z * 2); g.restore(); label(q.x, q.y + R + 18, '톡톡! ' + S.need + '번', 27, '#ffe14d'); }
    if (B.say && B.say.c.px !== undefined && !B.say.c.dead) { const q = at2(B.say.c.px, B.say.c.py, top + (B.say.c.ph0 || 0)); label(q.x, Math.max(q.y, (OX > OY ? 126 : 190) / KV - OY), B.say.t, 21, '#fff', '#a81810'); }
    // 체력바: 이름, 지금 할 일, 단계 눈금
    const ko = B.parts.find(x => x.ko && !x.dead), H2 = B.st === 'dying' ? ['참교육!', 'go2'] : B.inv > 0 ? ['변신 중', ''] : B.sh > 0 ? ['방패를 두드려 깨자', 'bad'] : sg && !S.p ? ['두드려서 끊자!', 'bad'] : B.stun > 0 ? ['지금! 피해 1.6배', 'go2'] : st && S.p ? ['멈췄다! 피해 2배', 'go2'] : st ? ['멈추려 한다', 'bad'] : G.units.some(u => u && u.dance > 0) ? [K === 'king' ? '무기가 졸고 있다' : '무기가 춤춘다!', 'bad'] : ko ? ['둘 다 잡자! ' + Math.ceil(B.koT) + '초', 'bad'] : K === 'guard' || (K === 'king' && B.ph === 1) ? ['방패 없음! 피해 1.3배', 'go2'] : K === 'bro' && !B.fixed ? ['둘을 같이 잡자', ''] : [(B.ph + 1) + '단계', ''];
    const q = bar.firstChild.children; set('nm', D.name + (B.tag ? B.tag.n : ''), v => q[0].textContent = v); set('hint', H2[0], v => q[1].textContent = v); set('hc', H2[1], v => q[1].className = v);
    const key = B.i + ':' + B.parts.length + (D.sh ? 's' : ''); set('rows', key, () => { bar.lastChild.innerHTML = B.parts.map(() => '<div class="bt"><u></u><s></s>' + D.ph.map(v => `<em style="left:${v * 100}%"></em>`).join('') + '</div>').join('') + (D.sh ? '<div class="sh"><s></s></div>' : ''); for (const k in dom) if (/^(v|w|k)\d/.test(k)) delete dom[k]; });
    B.parts.forEach((x, i) => { const r = bar.lastChild.children[i], v = x.dead ? 0 : B.st === 'dying' ? 0 : Math.max(0, x.hp / x.max), l = B.lag[i] = Math.max(v, (B.lag[i] ?? 1) - real * .22); set('v' + i, v.toFixed(3), n => r.children[1].style.setProperty('--v', n)); set('w' + i, l.toFixed(3), n => r.children[0].style.setProperty('--v', n)); set('k' + i, 'bt' + (x.ko ? ' ko' : st && S.p && D.heal && x.block > 0 ? ' heal' : ''), n => r.className = n); });
    if (D.sh) { const r = bar.lastChild.lastChild; set('sh', Math.max(0, B.sh).toFixed(2), n => r.firstChild.style.setProperty('--v', n)); set('shv', B.sh > 0, n => r.style.visibility = n ? '' : 'hidden'); }
    const by = G.banner && !G.cut ? (96 - OY * .55 + OY) * KV : 1e9; set('dim', by < (OX > OY ? 138 : 186), v => bar.classList.toggle('dim', v)); // 큰 글자와 겹치면 비켜 준다
  }
  const hide = c => !!c.bk && (c.bk.st === 'enter' || c.bk.st === 'intro' || c.ko), nearB = (x, y) => { const B = G.boss; return !!B && B.parts.some(c => { const p = here(c); return Math.hypot(p.x - x, p.y - y) < 60; }); };
  return { hide, near: nearB, spawn, drive, hit, tap, down, fled, tick, draw, hud, get current() { return G && G.boss || null; } };
})();
