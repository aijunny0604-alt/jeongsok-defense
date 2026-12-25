'use strict';
/* 손맛: 보고만 있지 않게 하는 두 가지 액션과 전투 정보판.
   필살기 Act.use(u): 3레벨(1차 진화)부터 무기마다 게이지(u.sp 0~1)가 찬다. 다 차면 그 무기를 눌러 터뜨린다. 효과는 부대마다 다르다.
   급소 G.weak: 정속충에게 조여드는 과녁이 뜬다. 안쪽 고리와 겹칠 때 누르면 퍼펙트. 유도탄을 쓰지 않는다.
   정보판: 연쇄 게이지, 구간 진행 띠, 속도 단추 */
const Act = (() => {
  const NAME = ['전탄 발사', '번개 폭주', '충격파'], GR = [[60, '전설', '#ff5a3d'], [35, '미쳤다', '#ff8a2a'], [20, '통쾌해', '#ffb921'], [10, '시원해', '#ffe14d'], [3, '좋아', '#ffffff']], HIT = .92, PW = .13, GW = .3;
  const can = u => !!u && u.f > 0 && u.drop <= 0 && !(u.evo > 0), ready = u => can(u) && u.sp >= 1, dps = u => { const D = stat(u); return D.dmg * D.rate * power() * lvMul(u.lv) * FIN[u.holo | 0].x * (1 + (G.sqb ? G.sqb[squadOf(u.id)] || 0 : 0)); };
  const crowd = () => { let b = null, bs = -1; for (const c of bads()) { if (c.s < 40 || c.s > LEN - 60) continue; const p = pos(c.s, c.off), n = near(p.x, p.y, 130).length * 10 + (c.block || 0) * 4 + (c.boss || c.bk ? 14 : 0); if (n > bs) { bs = n; b = c; } } return b; };
  const bite = (o, d) => hurt(o, d + o.max * (o.boss || o.bk ? .012 : .07) * pk());
  function use(u) {
    if (!ready(u) || G.mode !== 'play') return false; const c = crowd(); if (!c) { Snd.deny(); text(u.x, u.y, '아직 적이 없다', 15, '#fff', 60); return true; }
    const q = squadOf(u.id), col = SQUAD[q].col, d = dps(u), p = pos(c.s, c.off); u.sp = 0; u.kv += 26; Grow.n('sp'); Snd.at(u.x, u.y); Snd.charge(); buzz([14, 30, 40]); text(u.x, u.y, NAME[q] + '!', 22, col, 74, 'w'); FX.ring.push({ x: u.x, y: u.y, r: 14, R: 74, t: 0, d: .35, w: 7, c: col }); SRC = u;
    if (q === 0) { const n = 8 + (u.f | 0) * 2; for (let i = 0; i < n; i++) later(.12 + i * .06, () => { const a = -Math.PI / 2 + rnd(-1.1, 1.1); SRC = u; missile(u.x, u.y, a, i < 3 && !c.dead ? c : anyBad(), d * 2.6, 40, 1.35, col, { pct: .03 }); if (i % 3 === 0) Snd.launch(1); SRC = null; }); }
    else later(.2, () => {
      const t = c.dead ? p : pos(c.s, c.off); SRC = u; if (q === 1) { let z = { x: u.x, y: u.y, h: cz(u.cell) }; const L = near(t.x, t.y, 165).slice(0, 14); L.forEach((o, i) => later(i * .035, () => { if (o.dead) return; const r = pos(o.s, o.off); Fx.bolt(z.x, z.y, (z.h || 0) + 14, r.x, r.y, 12 + r.h, '#7fdcff', .26); z = r; if (!(o.boss || o.bk)) o.held = Math.max(o.held || 0, 1.5); o.mark = Math.max(o.mark, 2.5); SRC = u; bite(o, d * 6); SRC = null; if (i % 2 === 0) Snd.zap(); })); }
      else { FX.ring.push({ x: t.x, y: t.y, r: 20, R: 170, t: 0, d: .4, w: 12, c: col }); Fx.shock(t.x, t.y, 180, col); Snd.thump(1); Snd.boom(1.6); halt(.07); trauma(.45); for (const o of near(t.x, t.y, 160)) { if (!(o.boss || o.bk || o.wide || o.pm) && o.lane < 2) { o.brk = .3; o.from = o.lane; o.lane = 2; o.drift = 190; o.v *= .6; } bite(o, d * 3); } }
      SRC = null; }); SRC = null; return true;
  }
  /* ---- 급소 ---- */
  function hitWeak(x, y) {
    const w = G.weak; if (!w || w.done || w.c.dead) return false; const p = pos(w.c.s, w.c.off); if (Math.hypot(p.x - x, p.y - y) > 52) return false; const k = w.t / w.d, e = Math.abs(k - HIT), c = w.c, big = c.boss || c.bk; w.done = .35; if (!load('weak')) store('weak', 1);
    if (e < PW) { w.ok = 2; Grow.n('perf'); G.perf = (G.perf | 0) + 1; text(p.x, p.y, G.perf > 1 ? '퍼펙트 x' + G.perf : '퍼펙트!', 27 + Math.min(12, G.perf * 2), '#ffe14d', 70, 'w'); hurt(c, c.max * (big ? .05 : .45) * (big ? 1 : Math.max(.5, pk())), 1); G.combo += 2; G.comboT = 2.8; G.rage = Math.min(100, G.rage + 4 * Grow.rage()); for (const u of G.units) if (can(u)) u.sp = Math.min(1, (u.sp || 0) + .1); Snd.combo(Math.min(16, 4 + G.perf * 2)); Snd.slap(); halt(.06); slow(.4, .16); buzz([20, 20, 40]); FX.ring.push({ x: p.x, y: p.y, r: 12, R: 80, t: 0, d: .3, w: 6, c: '#ffe14d' }); spark(p.x, p.y, 14, '#ffe14d'); }
    else if (e < GW) { w.ok = 1; G.perf = 0; text(p.x, p.y, '좋아!', 21, '#fff', 60); hurt(c, c.max * (big ? .02 : .18) * (big ? 1 : Math.max(.5, pk())), 1); G.comboT = Math.max(G.comboT, 2.4); Snd.slap(); buzz(16); }
    else { w.ok = 0; G.perf = 0; text(p.x, p.y, k < HIT ? '너무 빨라!' : '늦었다!', 17, '#c9d0d4', 50); Snd.deny(); }
    return true;
  }
  function tick(dt) {
    if (G.demo || G.mode !== 'play') return; const L = bads(), on = L.length > 0;
    if (on) for (const u of G.units) if (can(u) && !(u.sp >= 1)) { u.sp = Math.min(1, (u.sp || 0) + dt / (15 + U[u.id].t * 2.5)); if (u.sp >= 1) { Snd.at(u.x, u.y); Snd.level(3); if (!load('spec')) { store('spec', 1); toast('고리가 다 찬 무기를 누르면 필살기!', 4200); } } }
    const w = G.weak; if (w) { if (w.done) { if ((w.done -= dt) <= 0) G.weak = null; } else if ((w.t += dt) > w.d * 1.22 || w.c.dead) { if (!w.c.dead) G.perf = 0; G.weak = null; } }
    else if (on && G.wave > 1 && (G.weakT = (G.weakT ?? 4) - dt) < 0 && !(G.boss && G.boss.st !== 'fight')) { G.weakT = rnd(5.5, 8.5); const V = L.filter(c => c.s > 110 && c.s < LEN - 170 && !c.pm && !Boss.hide(c)).sort((a, b) => b.hp - a.hp)[0]; if (V) { G.weak = { c: V, t: 0, d: 1.35 }; Snd.at(...(q => [q.x, q.y])(pos(V.s, V.off))); Snd.latch(); if (!load('weak') && !G.weakTip) { G.weakTip = 1; toast('노란 고리가 딱 겹칠 때 누르면 퍼펙트!', 4200); } } }
  }
  /* ---- 그리기: 무기 고리와 급소 과녁 ---- */
  function draw(g) {
    if (G.demo || G.mode === 'cine') return; let tags = 0; for (const u of G.units) { if (!can(u) || !(u.sp > .02)) continue; const p = at2(u.x, u.y, cz(u.cell) + 1), r = ready(u), k = r ? .5 + .5 * Math.sin(G.t * 6 + u.cell) : 0, col = SQUAD[squadOf(u.id)].col; g.save(); g.translate(p.x, p.y + 3); g.scale(1, .56); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(8,12,12,.55)'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.stroke(); g.lineWidth = r ? 4.5 + k * 1.5 : 3; g.strokeStyle = r ? '#ffe14d' : col; g.beginPath(); g.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + TAU * u.sp); g.stroke(); g.restore();
      if (r && tags++ < 2) { const y = p.y - 50 - k * 3; g.save(); g.font = '13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd21f'; g.strokeStyle = '#14181a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(p.x - 19, y - 9, 38, 18, 9); g.moveTo(p.x - 5, y + 9); g.lineTo(p.x, y + 15); g.lineTo(p.x + 5, y + 9); g.stroke(); g.fill(); g.fillStyle = '#14181a'; g.fillText('필살', p.x, y + .5); g.restore(); } }
    const w = G.weak; if (w && !w.c.dead) { const q = pos(w.c.s, w.c.off), p = at2(q.x, q.y, 10 + (q.h || 0)), k = w.t / w.d, R = 24, r = R * (1 + Math.max(0, HIT - k) * 2.6) * (k > HIT ? 1 - (k - HIT) * .9 : 1), near1 = Math.abs(k - HIT) < PW; g.save(); g.translate(p.x, p.y); if (w.done) { g.globalAlpha = Math.max(0, w.done / .35); g.scale(1.6 - w.done, 1.6 - w.done); } g.lineWidth = 8; g.strokeStyle = 'rgba(8,12,12,.5)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); g.lineWidth = 4.5; g.strokeStyle = w.done ? ['#9aa4a8', '#fff', '#ffe14d'][w.ok] : near1 ? '#7dffb0' : '#fff'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); if (!w.done) { g.lineWidth = 7; g.strokeStyle = 'rgba(8,12,12,.5)'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ffd21f'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + G.t * 1.4; g.beginPath(); g.moveTo(Math.cos(a) * (R + 4), Math.sin(a) * (R + 4)); g.lineTo(Math.cos(a) * (R + 11), Math.sin(a) * (R + 11)); g.stroke(); } } g.restore(); }
  }
  /* ---- 정보판 ---- */
  let kP = '', kC = '', cb, pr, sb; const ICO = { rush: '<path d="M7 1L2 8h4l-1 5 6-7H7z"/>', mid: '<path d="M1 4l3 3 3-5 3 5 3-3-1.300 8H2.300z"/>', gold: '<path d="M2 5h10v7H2zM2 5l2-3h6l2 3M6 6h2v3H6z"/>', fin: '<path d="M1 4l3 3 3-5 3 5 3-3-1.300 8H2.300z"/>' };
  function build() { cb = document.createElement('div'); cb.id = 'cmb'; cb.hidden = true; cb.innerHTML = '<b></b><span>연쇄</span><em></em><u></u>'; pr = document.createElement('div'); pr.id = 'prog'; pr.setAttribute('role', 'img'); sb = document.createElement('button'); sb.id = 'spdB'; sb.setAttribute('aria-label', '게임 속도'); sb.onclick = () => { $('fast').click(); Snd.click(); hud(); }; $('dock').before(cb, pr); $('dock').append(sb); }
  const kind = w => w === MAP.goal ? 'fin' : w % 5 === 0 ? 'mid' : w % 4 === 0 ? 'rush' : w % (MAP.gold || 3) === 0 ? 'gold' : '';
  function hud() {
    if (!cb) build(); const live = !G.demo && G.mode !== 'cine'; pr.hidden = !live; sb.hidden = !live; const sp = fast > 1 ? 'x2' : 'x1'; if (sb.textContent !== sp) { sb.textContent = sp; sb.classList.toggle('on', fast > 1); }
    const n = live && G.combo > 2 ? G.combo : 0, g = GR.find(q => n >= q[0]); if (cb.hidden === !!n) cb.hidden = !n; if (n) { if (kC !== n + '') { kC = n + ''; cb.children[0].textContent = n; cb.children[2].textContent = g[1]; cb.style.setProperty('--c', g[2]); cb.classList.remove('hop'); void cb.offsetWidth; cb.classList.add('hop'); } cb.children[3].style.setProperty('--w', clamp(G.comboT / 2.8, 0, 1) * 100 + '%'); } else kC = '';
    if (!live) return; const w = Math.max(1, G.wave), goal = MAP.goal, a = w > goal ? w - 2 : 1, b = w > goal ? w + 7 : goal, k = [a, b, w, G.cleared | 0, MAP.key].join(); if (kP === k) return; kP = k; let h = ''; for (let i = a; i <= b; i++) { const t = w > goal && i >= goal ? (i % 5 === 0 ? 'mid' : i % 4 === 0 ? 'rush' : '') : kind(i); h += `<i class="${i < w || (i === w && G.cleared) ? 'ok' : i === w ? 'now' : ''} ${t}">${ICO[t] ? `<svg viewBox="0 0 14 14">${ICO[t]}</svg>` : ''}</i>`; } pr.innerHTML = h; const N = { rush: '러시', mid: '중간 보스', gold: '보물 트럭', fin: '최종 보스' }[kind(w)]; pr.setAttribute('aria-label', w + '구간' + (N ? ', ' + N : ''));
  }
  return { use, ready, tick, draw, hud, hitWeak };
})();
