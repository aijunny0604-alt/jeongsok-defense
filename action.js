'use strict';
/* 손맛: 보고만 있지 않게 하는 두 가지 액션과 전투 정보판.
   필살기 Act.use(u): 3레벨(1차 진화)부터 무기마다 게이지(u.sp 0~1)가 찬다. 다 차면 그 무기를 눌러 터뜨린다. 효과는 부대마다 다르다.
   가만두면 3.5초 뒤 저절로 나가고, 직접 누르면 1.5배 세다(멈춤 메뉴에서 자동을 끌 수 있다). 싱크홀도 저절로 쓴다(6초 기다린다).
   유도 미사일: 단추(#amo)로만 쏜다. 겨냥은 저절로 된다(aim). 단추가 남은 발수·장전·장전 중을 보여 준다. 꾹 누르면 이어 쏜다.
   급소 G.weak: 길을 가장 많이 막은 차에 과녁이 뜬다. 과녁이나 미사일 단추를 누르면 공짜 유도 미사일이 날아가(press) 큰 피해·밀치기·흐름 회복(land). 고리가 겹칠 때면 퍼펙트.
   정보판: 연쇄 게이지, 구간 진행 띠, 속도 단추 */
const Act = (() => {
  const NAME = [KE('전탄 발사', 'Full Salvo'), KE('번개 폭주', 'Chain Surge'), KE('충격파', 'Shockwave')], GR = [[60, KE('전설', 'LEGENDARY'), '#ff5a3d'], [35, KE('미쳤다', 'INSANE'), '#ff8a2a'], [20, KE('통쾌해', 'SAVAGE'), '#ffb921'], [10, KE('시원해', 'SWEET'), '#ffe14d'], [3, KE('좋아', 'NICE'), '#ffffff']], HIT = .92, PW = .13;
  const can = u => !!u && u.f > 0 && u.drop <= 0 && !(u.evo > 0), ready = u => can(u) && u.sp >= 1, dps = u => { const D = stat(u); return D.dmg * D.rate * power() * lvMul(u.lv) * FIN[u.holo | 0].x * (1 + (G.sqb ? G.sqb[squadOf(u.id)] || 0 : 0)); };
  const crowd = () => { let b = null, bs = -1; for (const c of bads()) { if (c.s < 40 || c.s > LEN - 60) continue; const p = pos(c.s, c.off), n = near(p.x, p.y, 130).length * 10 + (c.block || 0) * 4 + (c.boss || c.bk ? 14 : 0); if (n > bs) { bs = n; b = c; } } return b; };
  const bite = (o, d) => hurt(o, d + o.max * (o.boss || o.bk ? .012 : .07) * pk());
  let auto = load('auto') ?? true; const AUTO = 3.5, HAND2 = 1.5;
  function use(u, hand) { // hand: 직접 눌렀다. 저절로 나갈 때보다 1.5배 세다
    if (!ready(u) || G.mode !== 'play') return false; const c = crowd(); if (!c) { if (!hand) return false; Snd.deny(); text(u.x, u.y, KE('아직 적이 없다', 'No targets yet'), 15, '#fff', 60); return true; }
    const q = squadOf(u.id), col = SQUAD[q].col, d = dps(u) * (hand ? HAND2 : 1), p = pos(c.s, c.off); u.sp = 0; u.rt = 0; u.kv += 26; if (hand) Grow.n('sp'); Snd.at(u.x, u.y); Snd.charge(); buzz([14, 30, 40]); text(u.x, u.y, NAME[q] + '!', hand ? 25 : 17, col, 74, 'w'); FX.ring.push({ x: u.x, y: u.y, r: 14, R: 74, t: 0, d: .35, w: 7, c: col }); SRC = u;
    if (q === 0) { const n = 8 + (u.f | 0) * 2; for (let i = 0; i < n; i++) later(.12 + i * .06, () => { const a = -Math.PI / 2 + rnd(-1.1, 1.1); SRC = u; missile(u.x, u.y, a, i < 3 && !c.dead ? c : anyBad(), d * 2.6, 40, 1.35, col, { pct: .03 }); if (i % 3 === 0) Snd.launch(1); SRC = null; }); }
    else later(.2, () => {
      const t = c.dead ? p : pos(c.s, c.off); SRC = u; if (q === 1) { let z = { x: u.x, y: u.y, h: cz(u.cell) }; const L = near(t.x, t.y, 165).slice(0, 14); L.forEach((o, i) => later(i * .035, () => { if (o.dead) return; const r = pos(o.s, o.off); Fx.bolt(z.x, z.y, (z.h || 0) + 14, r.x, r.y, 12 + r.h, '#7fdcff', .26); z = r; if (!(o.boss || o.bk)) o.held = Math.max(o.held || 0, 1.5); o.mark = Math.max(o.mark, 2.5); SRC = u; bite(o, d * 6); SRC = null; if (i % 2 === 0) Snd.zap(); })); }
      else { FX.ring.push({ x: t.x, y: t.y, r: 20, R: 170, t: 0, d: .4, w: 12, c: col }); Fx.shock(t.x, t.y, 180, col); Snd.thump(1); Snd.boom(1.6); halt(.07); trauma(.45); for (const o of near(t.x, t.y, 160)) { if (!(o.boss || o.bk || o.wide || o.pm) && o.lane < 2) { o.brk = .3; o.from = o.lane; o.lane = 2; o.drift = 190; o.v *= .6; } bite(o, d * 3); } }
      SRC = null; }); SRC = null; return true;
  }
  /* ---- 급소 ---- */
  // 과녁을 누르면(x, y: 화면 자리, R: 넉넉한 반지름) 공짜 유도 미사일이 그 차로 꽂힌다. 미사일 단추로 눌러도 된다. 고리가 겹칠 때면 퍼펙트
  function press(x, y, R) {
    const w = G.weak; if (G.demo || G.mode !== 'play' || !w || w.done || w.c.dead) return false; const c = w.c; if (x !== undefined) { const q = pos(c.s, c.off), p = World.project(q.x, q.y, 10 + (q.h || 0)); if (Math.hypot(p.x - x, p.y - y) > R) return false; }
    const ok = Math.abs(w.t / w.d - HIT) < PW ? 2 : 1; w.ok = ok; w.done = .35; if (!load('weak')) store('weak', 1); Snd.latch(); buzz(ok > 1 ? [14, 20, 14] : 10); G.aim = { c, t: 0 };
    Silo.fire(c, { one: 1, x: ok > 1 ? 1.6 : 1.2, z: ok > 1 ? 1.35 : 1.15, x2: { on: m => land(m.tg, ok), v: 640 } }); return true;
  }
  function land(c, ok) { // 급소에 꽂혔다: 큰 피해, 1차로 밖으로 밀치기, 뒤가 뚫리면서 교통 흐름 회복
    if (!c || c.dead) return; const big = c.boss || c.bk, two = ok > 1, p = pos(c.s, c.off), m = big ? 1 : Math.max(.5, pk()), gain = two ? 4 : 2; G.life = Math.min(100, G.life + gain);
    if (!big && !c.wide && !c.pm && c.lane < 2) { c.brk = .3; c.from = c.lane; c.lane = 2; c.drift = 190; c.v *= .6; }
    if (two) { Grow.n('perf'); G.perf = (G.perf | 0) + 1; G.combo += 2; G.comboT = 2.8; G.rage = Math.min(100, G.rage + 4 * Grow.rage()); for (const u of G.units) if (can(u)) u.sp = Math.min(1, (u.sp || 0) + .1); Snd.combo(Math.min(16, 4 + G.perf * 2)); halt(.06); slow(.4, .16); buzz([20, 20, 40]); spark(p.x, p.y, 14, '#ffe14d'); } else { G.perf = 0; G.comboT = Math.max(G.comboT, 2.4); buzz(16); }
    trauma(two ? .5 : .3); if (!two) halt(.035); Snd.slap(); FX.ring.push({ x: p.x, y: p.y, r: 12, R: two ? 90 : 60, t: 0, d: .3, w: 6, c: two ? '#ffe14d' : '#fff' }); text(p.x, p.y, (two ? G.perf > 1 ? KE('퍼펙트 x', 'PERFECT x') + G.perf : KE('퍼펙트!', 'PERFECT!') : KE('급소 명중!', 'WEAK SPOT HIT!')), two ? 27 + Math.min(12, G.perf * 2) : 21, two ? '#ffe14d' : '#fff', 70, 'w'); text(p.x, p.y + 26, KE('흐름 +', 'Flow +') + gain, 16, '#7dffb0', 50); hurt(c, c.max * (big ? two ? .05 : .025 : two ? .45 : .25) * m, 1);
  }
  /* 유도 미사일 자동 조준: 보스 > 뒤를 가장 많이 막은 차 */
  function aim() {
    let b = null, bs = -1e9; for (const c of bads()) { if (c.s <= 0 || c.dead || Boss.hide(c)) continue; const q = (c.bk || c.boss ? 60 : 0) + (c.block || 0) * 12 + c.s / LEN * 20; if (q > bs) { bs = q; b = c; } } if (b) G.aim = { c: b, t: 0 }; return b;
  }
  const empty = () => { Snd.deny(); buzz(10); if (am) { am.classList.remove('emp'); void am.offsetWidth; am.classList.add('emp'); } };
  /* 흐름: 바쁘게 누르는 게임이 아니다. 필살기는 2.4초에 하나씩 차례로 나가 동작이 보이고, 급소는 가끔만 뜬다 */
  function tick(dt) {
    if (fireH && G.mode === 'play' && !G.demo && G.ammo >= 1) tapFire();
    if (G.demo || G.mode !== 'play') return; Daily.tick(); Coach.tick(dt); const L = bads(), on = L.length > 0;
    if (on) for (const u of G.units) if (can(u) && !(u.sp >= 1)) { u.sp = Math.min(1, (u.sp || 0) + dt / (15 + U[u.id].t * 2.5)); if (u.sp >= 1) { Snd.at(u.x, u.y); Snd.level(3); if (!load('spec')) { store('spec', 1); toast(KE('노란 고리가 찬 무기는 큰 한 방 준비 끝! 직접 누르면 1.5배', `A gold ring means a weapon's big shot is ready! Tap it yourself for 1.5x damage`), 4200); } } }
    if (on && auto && !Coach.tap && G.ammo >= Silo.cap() && !fireH && (G.amT = (G.amT || 0) - dt) <= 0) { G.amT = Silo.beat(); tapFire(); } // 다 찬 미사일은 저절로 하나씩
    if (on && auto) { G.spT = (G.spT || 0) - dt; for (const u of G.units) if (ready(u)) { u.rt = (u.rt || 0) + dt; if (u.rt > AUTO && G.spT <= 0) { G.spT = 2.4; use(u); } } if (G.cd <= 0 && (L.length > 3 || G.boss)) { if ((G.skT = (G.skT || 0) + dt) > 6 && !Cast.on) { G.skT = 0; hole(); } } else G.skT = 0; }
    if (G.aim && (G.aim.t += dt) > .7) G.aim = null;
    const w = G.weak; if (w) { if (w.done) { if ((w.done -= dt) <= 0) G.weak = null; } else if ((w.t += dt) > w.d * 1.22 || w.c.dead) { if (!w.c.dead) G.perf = 0; G.weak = null; } }
    else if (on && G.wave > 1 && (G.weakT = (G.weakT ?? 4) - dt) < 0 && !(G.boss && G.boss.st !== 'fight')) { G.weakT = rnd(16, 24); const V = L.filter(c => c.s > 110 && c.s < LEN - 170 && !c.pm && !Boss.hide(c)).sort((a, b) => (b.block || 0) - (a.block || 0) || b.hp - a.hp)[0]; if (V) { G.weak = { c: V, t: 0, d: 3 }; Snd.at(...(q => [q.x, q.y])(pos(V.s, V.off))); Snd.latch(); if (!load('weak') && !Coach.on && !G.weakTip) { G.weakTip = 1; toast(KE('과녁을 누르면 미사일이 급소로! 길이 뚫린다', 'Tap the target to send a missile to the weak spot!'), 4200); } } }
  }
  /* ---- 그리기: 무기 고리와 급소 과녁 ---- */
  function draw(g) {
    if (G.demo || G.mode === 'cine') return; let tags = 0; for (const u of G.units) { if (!can(u) || !(u.sp > .02)) continue; const p = at2(u.x, u.y, cz(u.cell) + 1), r = ready(u), k = r ? .5 + .5 * Math.sin(G.t * 6 + u.cell) : 0, col = SQUAD[squadOf(u.id)].col; g.save(); g.translate(p.x, p.y + 3); g.scale(1, .56); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(8,12,12,.55)'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.stroke(); g.lineWidth = r ? 4.5 + k * 1.5 : 3; g.strokeStyle = r ? '#ffe14d' : col; g.beginPath(); g.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + TAU * u.sp); g.stroke(); g.restore();
      if (r && !auto && tags++ < 2) { const y = p.y - 50 - k * 3; g.save(); g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd21f'; g.strokeStyle = '#14181a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(p.x - 19, y - 9, 38, 18, 9); g.moveTo(p.x - 5, y + 9); g.lineTo(p.x, y + 15); g.lineTo(p.x + 5, y + 9); g.stroke(); g.fill(); g.fillStyle = '#14181a'; g.fillText(KE('필살', 'READY'), p.x, y + .5); g.restore(); } }
    const A = G.aim; if (A && !A.c.dead) { const q = pos(A.c.s, A.c.off), p = at2(q.x, q.y, 10 + (q.h || 0)), z = 20 + 16 * Math.max(0, 1 - A.t / .16); g.save(); g.translate(p.x, p.y); g.globalAlpha = Math.min(1, (.7 - A.t) / .2); for (const [w, c] of [[6, 'rgba(8,12,12,.6)'], [3, '#ff4a3a']]) { g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(a * z, b * (z - 8)); g.lineTo(a * z, b * z); g.lineTo(a * (z - 8), b * z); } g.stroke(); } g.restore(); }
    const w = G.weak; if (w && !w.c.dead) { const q = pos(w.c.s, w.c.off), p = at2(q.x, q.y, 10 + (q.h || 0)), k = w.t / w.d, R = 24, r = R * (1 + Math.max(0, HIT - k) * 2.6) * (k > HIT ? 1 - (k - HIT) * .9 : 1), near1 = Math.abs(k - HIT) < PW; g.save(); g.translate(p.x, p.y); if (w.done) { g.globalAlpha = Math.max(0, w.done / .35); g.scale(1.6 - w.done, 1.6 - w.done); } g.lineWidth = 8; g.strokeStyle = 'rgba(8,12,12,.5)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.lineWidth = 4.5; g.strokeStyle = w.done ? ['#9aa4a8', '#fff', '#ffe14d'][w.ok] : near1 ? '#7dffb0' : '#fff'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); if (!w.done) { g.lineWidth = 7; g.strokeStyle = 'rgba(8,12,12,.5)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ffd21f'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + G.t * 1.4; g.beginPath(); g.moveTo(Math.cos(a) * (R + 4), Math.sin(a) * (R + 4)); g.lineTo(Math.cos(a) * (R + 11), Math.sin(a) * (R + 11)); g.stroke(); } } g.restore(); }
  }
  /* ---- 정보판 ---- */
  let kP = '', kC = '', cb, pr, sb, am, fireH = false, kA = ''; const ICO = { rush: '<path d="M7 1L2 8h4l-1 5 6-7H7z"/>', mid: '<path d="M1 4l3 3 3-5 3 5 3-3-1.300 8H2.300z"/>', gold: '<path d="M2 5h10v7H2zM2 5l2-3h6l2 3M6 6h2v3H6z"/>', fin: '<path d="M1 4l3 3 3-5 3 5 3-3-1.300 8H2.300z"/>' };
  function build() { cb = document.createElement('div'); cb.id = 'cmb'; cb.hidden = true; cb.innerHTML = `<i class="cr"></i><div class="cNo"><b></b><span>${KE('연쇄', 'COMBO')}</span></div><em></em><u></u>`; pr = document.createElement('div'); pr.id = 'prog'; pr.setAttribute('role', 'img'); sb = document.createElement('button'); sb.id = 'spdB'; sb.setAttribute('aria-label', KE('게임 속도', 'Game speed')); sb.onclick = () => { $('fast').click(); Snd.click(); hud(); }; $('dock').before(cb, pr); $('dock').append(sb); am = document.createElement('button'); am.id = 'amo'; am.setAttribute('aria-label', KE('유도 미사일 쏘기', 'Fire homing missile')); am.innerHTML = '<span class="dm"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M12 1c3 3 4 6 4 10v6H8v-6c0-4 1-7 4-10z"/><path class="n" d="M12 1c1.700 1.700 2.800 3.400 3.400 5.500H8.600C9.200 4.400 10.300 2.700 12 1z"/><path class="n" d="M8 12l-4 5v2l4-1.500zM16 12l4 5v2l-4-1.500z"/><path class="f" d="M9.500 18h5L12 23.500z"/></svg><b></b></span><i class="pp"></i>'; $('dock').append(am);
    am.addEventListener('pointerdown', e => { e.preventDefault(); if (G.mode !== 'play') return; if (press()) return; fireH = true; am.classList.add('dn'); tapFire(); buzz(8); }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (fireH) { fireH = false; am.classList.remove('dn'); } }); am.addEventListener('click', e => { if (!e.detail) tapFire(); }); }
  const kind = w => w === MAP.goal ? 'fin' : w % 5 === 0 ? 'mid' : w % 4 === 0 ? 'rush' : w % (MAP.gold || 3) === 0 ? 'gold' : '';
  function hud() {
    if (!cb) build(); const live = !G.demo && G.mode !== 'cine'; pr.hidden = !live; sb.hidden = am.hidden = !live; if (live) { const n = G.ammo | 0, mx = Silo.cap(), k = n + '/' + mx + (G.rush ? 'r' : ''); if (kA !== k) { kA = k; am.querySelector('b').textContent = n ? n : KE('장전 중', 'LOADING'); am.classList.toggle('no', !n); am.classList.toggle('rs', !!G.rush); am.querySelector('.pp').innerHTML = Array.from({ length: mx }, (_, i) => `<u class="${i < n ? 'on' : i === n ? 'ld' : ''}"></u>`).join(''); } am.style.setProperty('--q', (n < mx ? clamp(G.ammoT / Silo.gap(), 0, 1) * 100 : 100) + '%'); } const sp = fast > 1 ? 'x2' : 'x1'; if (sb.textContent !== sp) { sb.textContent = sp; sb.classList.toggle('on', fast > 1); }
    prepUi();
    const n = live && G.combo > 2 ? G.combo : 0, g = GR.find(q => n >= q[0]); combo(n, g);
    if (!live) return; const w = Math.max(1, G.wave), goal = MAP.goal, a = w > goal ? w - 2 : 1, b = w > goal ? w + 7 : goal, k = [a, b, w, G.cleared | 0, MAP.key].join(); if (kP === k) return; kP = k; let h = ''; for (let i = a; i <= b; i++) { const t = w > goal && i >= goal ? (i % 5 === 0 ? 'mid' : i % 4 === 0 ? 'rush' : '') : kind(i); h += `<i class="${i < w || (i === w && G.cleared) ? 'ok' : i === w ? 'now' : ''} ${t}">${ICO[t] ? `<svg viewBox="0 0 14 14">${ICO[t]}</svg>` : ''}</i>`; } pr.innerHTML = h; const N = { rush: KE('러시', 'Rush'), mid: KE('중간 보스', 'Mid Boss'), gold: KE('보물 트럭', 'Treasure Truck'), fin: KE('최종 보스', 'Final Boss') }[kind(w)]; pr.setAttribute('aria-label', waveN(w) + (N ? ', ' + N : ''));
  }
  /* 연쇄: 숫자만 화끈하게, 화면은 흔들지 않는다. 10 전까지는 얌전하고 10·20·35·60에서 글자가 커지며 색이 바뀐다. 끊기기 직전에는 붉게 떨고(긴장), 끊기면 최종 숫자가 남았다 사라진다 */
  let cN = 0, cL = -1, cE = 0;
  function combo(n, g) {
    const B = cb.querySelector('b'); if (!n) { if (cN) { if (cN >= 10) { cb.classList.remove('dng', 'hop', 'lup'); cb.classList.add('end'); cb.querySelector('em').textContent = KE('연쇄 끝!', 'COMBO OVER!'); cE = performance.now() + 900; } cN = 0; cL = -1; } if (!cb.hidden && performance.now() > cE) { cb.hidden = true; cb.classList.remove('end'); } return; }
    if (cb.hidden) cb.hidden = false; cb.classList.remove('end'); if (n !== cN) {
      const l = 4 - GR.indexOf(g), up = l > cL && cL >= 0; cN = n; cL = l; cb.dataset.l = l; B.textContent = n; B.dataset.n = n; cb.style.setProperty('--z', 40 + l * 9 + Math.min(10, n * .25) + 'px'); cb.style.setProperty('--pw', 1.3 + l * .13); const e = cb.querySelector('em'); if (e.textContent !== g[1] + '!') e.textContent = g[1] + '!'; cb.classList.remove('hop', 'lup'); void cb.offsetWidth; cb.classList.add(up ? 'lup' : 'hop'); if (up) { Snd.level(3 + l * 2); buzz([10, 20, 20 + l * 8]); }
    }
    const k = clamp(G.comboT / 2.8, 0, 1); cb.querySelector('u').style.setProperty('--w', k * 100 + '%'); cb.classList.toggle('dng', k < .36 && n >= 10);
  }
  /* 정비 시간 띠: 남은 시간, 다음에 오는 것, 바로 시작 */
  let pe = null, pk0 = ''; const NX = { rush: [KE('러시', 'Rush'), KE('한꺼번에 몰려온다', 'They all come at once'), '#ff8a5c'], mid: [KE('중간 보스', 'Mid Boss'), KE('보스 사냥 무기가 세다', 'Boss Hunters hit harder'), '#ffb36a'], gold: [KE('보물 트럭', 'Treasure Truck'), KE('대형차 사냥 무기가 세다', 'Truck Busters hit harder'), '#ffd21f'], fin: [KE('최종 보스', 'Final Boss'), KE('보스 사냥 무기를 명당에', 'Put Boss Hunters on power spots'), '#ff5a3c'], '': [KE('정속충 무리', 'Lane Hogs'), KE('새 무기를 놓고 강화하자', 'Place new weapons and upgrade'), '#7dffb0'] };
  function prepUi() {
    if (!pe) { pe = document.createElement('div'); pe.id = 'prep'; pe.hidden = true; pe.innerHTML = `<div><b></b><span></span></div><u></u><button class="pl">${KE('배치도', 'Map Plan')}</button><button class="st">${KE('바로 시작', 'Start Now')}</button>`; $('dock').before(pe); pe.querySelector('.pl').onclick = () => Board.open(); pe.querySelector('.st').onclick = () => { if (!prep()) return; if (Pick.has('perk')) { Snd.deny(); return toast(KE('특기를 먼저 고르자', 'Pick a perk first')); } Snd.slap(); buzz(12); G.waveT = Math.min(G.waveT, .05); G.sel = -1; ui(); }; }
    const v = prep() && G.mode === 'play'; if (pe.hidden === v) pe.hidden = !v; if (!v) return; const w = G.wave + 1, z = MAP.goal >= w || w % 4 === 0 ? kind(w) : '', R0 = z === 'rush' ? Rush.peek(w) : null, n = R0 ? [R0.n, R0.d, NX.rush[2]] : NX[z] || NX[''], k = w + '|' + Math.ceil(G.waveT); pe.querySelector('u').style.setProperty('--w', clamp(G.waveT / PREP, 0, 1) * 100 + '%'); if (pk0 === k) return; pk0 = k; pe.style.setProperty('--c', n[2]); pe.querySelector('b').textContent = KE('정비 시간 ', 'Pit Stop ') + Math.ceil(G.waveT); pe.querySelector('span').innerHTML = `${KE('다음', 'Next')} <em>${KE(`${w}구간 ${n[0]}`, `Wave ${w} ${n[0]}`)}</em> ${n[1]}`; if (G.waveT < 3.1) Snd.click();
  }
  return { kind, use, ready, tick, draw, hud, press, aim, empty, get auto() { return auto; }, set auto(v) { auto = !!v; store('auto', auto); } };
})();
