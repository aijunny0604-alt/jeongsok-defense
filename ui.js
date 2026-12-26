'use strict';
/* 화면 조작, 저장, 카드팩, 뽑기방 */
const packRun = () => ({ map: G.map, tier: G.tier | 0, mods: G.mods || [], gw: G.gw | 0, wave: G.cleared || G.show ? G.wave : Math.max(0, G.wave - 1), gold: G.gold, life: G.life, esc: G.esc, low1: G.low1, pity: G.pity, tick: G.tick, units: G.units.map(u => u && [u.id, u.lv, u.holo | 0]), hand: G.hand.map(c => [c.id, c.holo | 0]), perk: G.perk, kills: G.kills, freed: G.freed, packs: G.packs, rage: G.rage, maxCombo: G.maxCombo, flowMin: G.flowMin, flowMax: G.flowMax, saved: G.saved, perkAt: G.perkAt, pile: G.pile, chests: G.chests, base: G.base, won: G.won, finN: G.finN, finI: G.finI, finW: G.finW, banked: G.banked, carried: G.carried, show: G.show, finD: G.finD });
let lastSave = null; function keep(r) { lastSave = r; store('run', r); } function save() { G.snap = packRun(); G.sp = 0; keep(G.snap); }
// 구간 도중 저장: 그 구간을 다시 하므로 이번 구간에서 번 것(코인·상자·처치)은 빼고, 쓴 것과 배치는 그대로 남긴다. more: 아직 손패에 안 들어온 카드
function mid(more = []) { if (G.demo) return; const r = packRun(), s = G.snap; r.hand = r.hand.concat(more.map(c => [c.id, c.holo | 0])); if (!G.cleared && !G.show && s) { for (const k of ['kills', 'freed', 'rage', 'chests', 'saved', 'finI', 'finW', 'finN']) r[k] = s[k]; r.gold = Math.max(0, s.gold - (G.sp || 0)); r.tick = Math.min(s.tick, G.tick); r.life = Math.min(s.life, G.life); } keep(r); }
let toastT = 0; function toast(t, d = 1500) { if (G.demo) return; const e = $('toast'); e.textContent = t; e.classList.toggle('low', Mgr.open); e.hidden = true; void e.offsetWidth; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, d); }
function vms(t) { toast(t, 2600); }
let mgrT = 0; const TX = {}, put$ = (id, v) => { if (TX[id] !== v) { TX[id] = v; $(id).textContent = v; } };
function ui() {
  if (!G) return; if (G.demo) return Title.check(); const sel = G.sel >= 0 && G.units[G.sel], lv = G.flow > 90 ? 0 : G.flow > 60 ? 1 : 2;
  Act.hud(); Pick.sync(); put$('wave', (G.wave || 1) + (G.won || G.wave > MAP.goal ? '' : '/' + MAP.goal) + '구간'); put$('spd', Math.round(G.flow)); $('flow').dataset.lv = lv; $('flow').style.setProperty('--v', clamp(G.flow / 110, 0, 1)); $('life').classList.toggle('bleed', G.bleed > 1.2 && G.mode === 'play'); { const c = hold.c && !hold.drag && !hold.down && hold.c; $('cash').hidden = !c; if (c) { const q = $('all').getBoundingClientRect(), s = $('cash').style; put$('cash', '코인으로\n바꾸기 +' + cashV(c)); s.left = q.left + 'px'; s.top = q.top + 'px'; s.bottom = 'auto'; s.width = q.width + 'px'; s.height = q.height + 'px'; } } $('life').style.width = G.life + '%'; $('life').dataset.lv = G.life < 30 ? 2 : G.life < 60 ? 1 : 0;
  packUi(); put$('allC', G.hand.length + '장'); { const b = $('all').querySelector('b'); const t = freeCells().length || G.demo ? '전부 소환' : '합치기'; if (b && b.textContent !== t) b.textContent = t; } $('all').classList.toggle('no', !G.hand.length); $('all').classList.toggle('nudge', !G.demo && G.hand.length > 2 && !freeCells().length && !hold.c); Hand.draw(); put$('skN', G.cd > 0 ? Math.ceil(G.cd) + '초' : '싱크홀'); $('sk').style.setProperty('--p', Math.max(0, G.cd) / CDT() * 100 + '%'); $('sk').classList.toggle('no', G.cd > 0 || !G.jam); document.body.classList.toggle('aim', !!hold.c || G.sel >= 0);
  { const r = G.rage >= 100, e = $('ult'); e.style.setProperty('--q', G.rage + '%'); put$('ultP', r ? '터치!' : Math.floor(G.rage) + '%'); e.dataset.h = r ? 0 : G.rage >= 80 ? 2 : G.rage >= 45 ? 1 : 0; if (r !== e.classList.contains('ready')) { e.classList.toggle('ready', r); if (r) { Snd.siren(1); Snd.charge(); buzz([30, 50, 30, 50, 90]); } } } $('room').hidden = true; put$('dpsN', fmt(G.dps || 0)); if ((mgrT = (mgrT + 1) % 4) === 0) { Mgr.draw(); Board.draw(); } put$('tickN', G.tick); squadUi(); $('bar').classList.toggle('under', !!sel || !!hold.c && !hold.drag); $('info').hidden = !sel; if (sel) { const D = U[sel.id]; put$('iN', D.name); if ($('iG').dataset.k !== sel.id) { $('iG').dataset.k = sel.id; $('iG').innerHTML = reachTag(sel.id) + roleTag(sel.id); } put$('iL', 'Lv.' + sel.lv); if (infoI !== sel.id) { infoI = sel.id; $('iI').src = Models.shots[sel.id]; } $('info').style.setProperty('--c', TIERS[D.t].col); $('iN').style.color = TIERS[D.t].col; const nx = [3, 6, 10].find(v => v > sel.lv); put$('iD', (sel.holo ? FIN[sel.holo].name + ' · ' : '') + (nx ? 'Lv.' + nx + '에 ' + FORM[formOf(nx)] : '최종 진화 완료')); put$('sellV', '+' + sellV(sel)); put$('iUC', nx ? upCost(sel) : '최대'); $('iU').classList.toggle('no', !nx || G.gold < upCost(sel)); put$('iP', fmt(sel.dps || 0)); { const s = CardStat.placed(sel); put$('iA', CardStat.num(s.atk)); put$('iR', CardStat.rate(s.rate)); } }
}
let infoI = '', canBuy = null, pop$ = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
function packUi() { // 살 수 있으면 숨 쉬듯 빛나고, 모자라면 모인 만큼 금빛이 차오르며 남은 코인을 보여 준다
  const c = cost(), ok = G.gold >= c, w = $('packW'); put$('packC', ok ? c.toLocaleString() : (c - Math.floor(G.gold)).toLocaleString() + ' 더'); const f = Math.round(Math.min(1, G.gold / c) * 50) * 2; if (w.dataset.f !== '' + f) { w.dataset.f = f; w.style.setProperty('--f', f + '%'); }
  if (ok !== canBuy) { $('pack').classList.toggle('no', !ok); w.classList.toggle('ok', ok); if (ok && canBuy === false && G.t > 1) { pop$(w, 'pop'); Snd.combo(9); buzz(12); } canBuy = ok; }
}
const SQI = ['M12 2c3 3 4 6 4 9l-1 6H9l-1-6c0-3 1-6 4-9zM8 13l-3 5M16 13l3 5', 'M13 2L5 13h6l-1 9 9-12h-7z', 'M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z']; let sqK = '', sqG = null, pileN = 0;
function squadUi() { // 부대: 2종부터 켜진다. 새로 켜지면 한 번 튀어 오른다. 덱에 남은 장수도 여기서 갱신
  document.body.classList.toggle('rep', !!G.rep); if (G.pile.length < pileN && sqG === G) 0; pileN = G.pile.length; put$('pileN', pileN); $('pile').hidden = true; { const e = $('dkB'), t = '' + pileN; if (e.hidden !== G.demo) e.hidden = G.demo; if (e.dataset.n !== t) { e.dataset.n = t; e.lastChild.textContent = t; if (G.t > 1) pop$(e, 'pop'); DeckP.draw(); } } const k = G.sqb.join(); if (k === sqK && sqG === G) return; const e = $('squad'), old = sqG === G ? sqK.split(',').map(Number) : null; sqK = k; sqG = G; e.hidden = !G.sqb.some(Boolean);
  e.innerHTML = SQUAD.map((s, i) => G.sqb[i] ? `<i style="--c:${s.col}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SQI[i]}"/></svg>+${Math.round(G.sqb[i] * 100)}%</i>` : '').join(''); if (!old || G.t < 1.5) return;
  let j = 0; SQUAD.forEach((s, i) => { if (!G.sqb[i]) return; const c = e.children[j++]; if (G.sqb[i] > (old[i] || 0)) { pop$(c, 'pop'); Snd.merge(); buzz([15, 30, 40]); { const T = G.sq[i] > 4 ? SQT[i][1] : G.sq[i] > 2 ? SQT[i][0] : null; if (T) toast(`${s.name} ${G.sq[i]}종! 피해 +${Math.round(G.sqb[i] * 100)}%` + (T ? ` · ${T[0]} : ${T[1]}` : ''), T ? 3600 : 2200); } const r = c.getBoundingClientRect(); Coin.spark(r.left + r.width / 2, r.top + r.height / 2, 18, [s.col, '#fff'], 220, 6, 200, .6); } });
}

/* ---------- 코인: 3D로 구운 금화가 잡은 자리에서 튀어 올라 잠깐 머물다가 지갑으로 빨려 든다. 숫자는 금화가 닿을 때마다 굴러 오른다 ---------- */
const Coin = (() => {
  const N = 16, S = 112, fx = $('coinfx'), x = fx.getContext('2d'), atlas = document.createElement('canvas'), cans = [...document.querySelectorAll('canvas.c3')].map(c => ({ c, x: c.getContext('2d') })), purse = $('purse'), pg = $('pGlow'), gain = $('gain'), box = $('gold'), P = Array.from({ length: 170 }, () => ({ k: 0 })), T = { x: 0, y: 0, ok: false };
  let geoC, matC, ang = 0, av = 2, g0 = null, seen = 0, pend = 0, live = 0, streak = 0, stT = 0, sum = 0, sumT = 0, hit = 0, rep = null, cur = '', used = false, pi = 0, last = -1, sc = '';
  function geo() { // 지름 2, 앞면이 +z. 테두리가 솟고 가운데에 추월 화살표 두 개가 박혀 있다
    if (geoC) return geoC; const L = [], y = 'position', sh = new THREE.Shape(), c = [[-.44, -.12], [0, .24], [.44, -.12], [.44, .14], [0, .5], [-.44, .14]]; c.forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p));
    L.push(new THREE.LatheGeometry([[.001, -.07], [.72, -.07], [.79, -.16], [.92, -.16], [1, -.09], [1, .09], [.92, .16], [.79, .16], [.72, .07], [.001, .07]].map(p => new THREE.Vector2(...p)), 36).rotateX(Math.PI / 2));
    for (const f of [0, Math.PI]) for (const dy of [0, -.46]) L.push(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }).translate(0, dy + .02, .06).rotateY(f));
    const A = L.map(q => { const n = q.index ? q.toNonIndexed() : q; n.computeVertexNormals(); return n; }), o = geoC = new THREE.BufferGeometry(); for (const k of [y, 'normal']) { const a = new Float32Array(A.reduce((s, q) => s + q.attributes[k].array.length, 0)); let i = 0; for (const q of A) { a.set(q.attributes[k].array, i); i += q.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, 3)); } { const p = o.attributes.position.array, base = A[0].attributes.position.count, c = new Float32Array(p.length), C = new THREE.Color(), hi = new THREE.Color('#ffe37a'), lo = new THREE.Color('#e07a00'), rim = new THREE.Color('#ffbf26'); for (let i = 0; i < p.length; i += 3) { C.copy(i / 3 >= base ? hi : Math.hypot(p[i], p[i + 1]) < .73 ? lo : rim); C.toArray(c, i); } o.setAttribute('color', new THREE.BufferAttribute(c, 3)); } L.concat(A).forEach(q => q.dispose()); return o; // 바닥은 짙게, 화살표는 밝게
  }
  const mat = () => matC || (matC = new THREE.MeshStandardMaterial({ color: '#fff', vertexColors: true, emissive: '#a85200', emissiveIntensity: .3, metalness: .72, roughness: .26, envMapIntensity: 1.15 }));
  function bake() { // 반 바퀴를 16장으로 미리 찍어 두고 전투 중에는 그림만 찍는다
    atlas.width = S * N; atlas.height = S; const a = atlas.getContext('2d');
    try { const R = Stage3D.ren, sc = new THREE.Scene(), cm = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, .1, 20), m = new THREE.Mesh(geo(), mat()), l = new THREE.DirectionalLight('#fff3d0', 2.2); cm.position.z = 5; l.position.set(-1.5, 3, 7); sc.environment = Stage3D.env; sc.add(m, l, new THREE.HemisphereLight('#fff', '#8a4a00', .5)); R.setPixelRatio(1); R.setSize(S, S, false); for (let i = 0; i < N; i++) { m.rotation.set(.16, i / N * Math.PI, 0); R.render(sc, cm); a.drawImage(R.domElement, i * S, 0); } }
    catch (e) { for (let i = 0; i < N; i++) { const w = Math.max(.12, Math.abs(Math.cos(i / N * Math.PI))) * S * .44; a.fillStyle = '#8a5200'; a.beginPath(); a.ellipse(i * S + S / 2, S / 2 + 4, w, S * .44, 0, 0, TAU); a.fill(); a.fillStyle = '#ffce2e'; a.beginPath(); a.ellipse(i * S + S / 2, S / 2, w, S * .44, 0, 0, TAU); a.fill(); } }
    const o = document.createElement('canvas'); o.width = o.height = S; o.getContext('2d').drawImage(atlas, S, 0, S, S, 0, 0, S, S); document.documentElement.style.setProperty('--coin', `url(${o.toDataURL()})`); last = -1; resize();
  }
  function resize() { const d = Math.min(2, devicePixelRatio || 1); fx.width = innerWidth * d; fx.height = innerHeight * d; x.setTransform(d, 0, 0, d, 0, 0); T.ok = false; }
  const aim = () => { if (T.ok) return; const r = cans[0].c.getBoundingClientRect(); if (!r.width) return; T.x = r.left + r.width / 2; T.y = r.top + r.height / 2; T.ok = true; };
  const free = () => { for (let i = 0; i < P.length; i++) { pi = (pi + 1) % P.length; if (!P[pi].k) return P[pi]; } return null; };
  function coin(px, py, wait = 0, big = 1) { const p = free(); if (!p) return; const a = rnd(-2.7, -.45), r = rnd(34, 78) * big; p.k = 1; p.sx = px; p.sy = py; p.mx = clamp(px + Math.cos(a) * r, 14, innerWidth - 14); p.my = py + Math.sin(a) * r; p.t = -wait; p.d = rnd(.66, .9); p.z = rnd(25, 32) * (big > 1 ? 1.12 : 1); p.sd = rnd(-46, 46); p.ph = rnd(N); p.px = px; p.py = py; live++; used = true; }
  function spark(px, py, n, cols, v = 150, z = 5, g = 260, d = .5) { if (reduce) n = n >> 1; for (let i = 0; i < n; i++) { const p = free(); if (!p) return; const a = rnd(TAU), q = v * rnd(.3, 1); p.k = 2; p.sx = px; p.sy = py; p.vx = Math.cos(a) * q; p.vy = Math.sin(a) * q; p.g = g; p.t = 0; p.d = d * rnd(.6, 1.2); p.z = z * rnd(.5, 1.3); p.c = cols[i % cols.length]; p.q = i % 4; p.sd = rnd(-9, 9); } used = true; }
  function puff(im, X, Y, a, w, h, lit) { x.save(); x.translate(X, Y); x.rotate(a); if (lit) x.globalCompositeOperation = 'lighter'; x.drawImage(im, -w / 2, -h / 2, w, h); x.restore(); } // 질감 있는 불티·포일 조각
  function roll(v) { // 자리마다 숫자 띠가 돌아가는 계기판
    const s = v.toLocaleString('en-US'); if (s === cur) return; const D = '<u>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<em>${n}</em>`).join('') + '</u>'; if (s.length !== cur.length) { const old = cur.padStart(s.length, '0').slice(-s.length); box.innerHTML = [...s].map(c => c === ',' ? '<s class="cm">,</s>' : `<s>${D}</s>`).join(''); set(old); void box.offsetWidth; T.ok = false; } cur = s; set(s); box.setAttribute('aria-label', '코인 ' + s);
  }
  const set = s => [...s].forEach((c, i) => { const u = box.children[i].firstElementChild; if (u) u.style.transform = `translateY(${-(+c || 0)}em)`; });
  function land(p) { // 금화 한 닢 도착. 몰아 들어올수록 음이 올라간다
    live--; const v = Math.ceil(pend / (live + 1)); pend -= v; bump(v); streak++; stT = 1.1; Snd.combo(Math.min(14, streak)); if (streak % 2) Snd.coin(); if (streak % 6 === 5) buzz(6); spark(T.x, T.y, 3, ['#fff6c9', '#ffd21f'], 130, 4.5, 120, .38); }
  function bump(v) { hit = Math.min(1.5, hit + .5); av = Math.min(30, av + 7); if (v <= 0) return; sum += v; sumT = 1; gain.textContent = '+' + sum.toLocaleString('en-US'); gain.style.fontSize = Math.min(32, 19 + Math.sqrt(sum) * .7) + 'px'; gain.classList.add('on'); if (!reduce && gain.animate) gain.animate([{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 150, easing: 'ease-out' }); }
  function reset() { for (const p of P) p.k = 0; g0 = G; seen = Math.floor(G.gold); pend = live = streak = sum = sumT = hit = 0; rep = G.rep; cur = ''; sc = ''; gain.classList.remove('on'); purse.style.transform = ''; pg.style.opacity = 0; }
  function tick(dt) {
    ang += av * dt; av += (2 - av) * Math.min(1, dt * 2.6); const f = Math.floor(ang / Math.PI * N) % N; if (f !== last) { last = f; const c = cans[G.demo ? 1 : 0]; c.x.clearRect(0, 0, S, S); c.x.drawImage(atlas, f * S, 0, S, S, 0, 0, S, S); }
    if (G !== g0) reset();
    if (!G.demo) {
      for (let i = FX.p.length - 1; i >= 0; i--) { const p = FX.p[i]; if (!p.coin) continue; const q = World.project(p.x, p.y, p.z); coin(q.x, q.y, Math.max(0, -p.t)); FX.p.splice(i, 1); } // 전투가 뿌린 금화를 넘겨받는다
      if (G.rep && G.rep !== rep) { const n = reduce ? 10 : 24, y = 164; for (let i = 0; i < n; i++) coin(innerWidth / 2 + rnd(-70, 70), y + rnd(-10, 10), .55 + i * .034, 1.5); } rep = G.rep;
      const n = Math.floor(G.gold); if (n > seen) pend += n - seen; else if (n < seen) pend = 0; seen = n; if (!live && pend) { const v = pend; pend = 0; bump(v); } roll(n - pend);
      if (stT > 0 && (stT -= dt) <= 0) streak = 0; if (sumT > 0 && !live && (sumT -= dt) <= 0) { sum = 0; gain.classList.remove('on'); }
      if (hit > 0) { hit = Math.max(0, hit - dt * 4.5); const v = `scale(${(1 + (reduce ? 0 : hit * .07)).toFixed(3)})`; if (v !== sc) { purse.style.transform = sc = v; pg.style.opacity = Math.min(1, hit).toFixed(2); } }
    }
    if (!used) return; if (fx.hidden) fx.hidden = false; x.clearRect(0, 0, innerWidth, innerHeight); aim(); let any = false;
    for (const p of P) {
      if (!p.k) continue; any = true; if ((p.t += dt) < 0) continue; const k = p.t / p.d; if (k >= 1) { const c = p.k === 1; p.k = 0; if (c) land(p); continue; }
      if (p.k === 2) { p.vy += p.g * dt; p.sx += p.vx * dt; p.sy += p.vy * dt; const z = p.z * (1 - k * k); puff(FM.sprite(['ember', 'foil', 'ember', 'glint'][p.q], p.c, pi), p.sx, p.sy, p.q & 1 ? p.t * p.sd : Math.atan2(p.vy, p.vx) + 1.571, z * [2.6, 2.7, 2.6, 5][p.q], z * [6.5, 2.7 * Math.cos(p.t * p.sd * 1.7), 6.5, 5][p.q], p.q !== 1); continue; }
      let X, Y, z; if (k < .45) { const e = 1 - Math.pow(1 - k / .45, 3); X = p.sx + (p.mx - p.sx) * e; Y = p.sy + (p.my - p.sy) * e; z = p.z * (.45 + .75 * e); } else { const q = (k - .45) / .55, e = q * q * (.35 + .65 * q); X = p.mx + (T.x - p.mx) * e + Math.sin(q * Math.PI) * p.sd; Y = p.my + (T.y - p.my) * e; z = p.z * (1.2 - .35 * e); { const vx = X - p.px, vy = Y - p.py, l = Math.hypot(vx, vy) * 2.4; if (l > 4) puff(FM.sprite('ember', '#ffb020'), X - vx * 1.1, Y - vy * 1.1, Math.atan2(vy, vx) + 1.571, z * 1.1, l + z, true); } }
      p.px = X; p.py = Y; x.drawImage(atlas, (Math.floor(p.ph + p.t * 34) % N) * S, 0, S, S, X - z / 2, Y - z / 2, z, z);
    }
    if (!any) { used = false; fx.hidden = true; }
  }
  return { bake, resize, tick, spark, geo, mat, get live() { return live; }, get shown() { return seen - pend; } };
})();
/* 참교육 발사: 눌린 단추가 터지며 충격파 세 겹이 화면을 쓸고 지나간다 */
let ultT = 0; function ultGo() {
  if (G.mode === 'play' && !G.demo && G.rage >= 100) { const r = $('ult').getBoundingClientRect(), X = r.left + r.width / 2, Y = r.top + r.height / 2, e = $('ultFx'); e.style.left = X + 'px'; e.style.top = Y + 'px'; e.hidden = true; void e.offsetWidth; e.hidden = false; clearTimeout(ultT); ultT = setTimeout(() => e.hidden = true, 1000); Coin.spark(X, Y, 60, ['#fff3a8', '#ff9d1c', '#ff4a1e', '#ffd21f'], 760, 11, 520, .8); }
  skill('ult'); ui();
}

/* ---------- 도로 누르기, 무기 옮기기 ---------- */
const drag = { on: false, from: -1, over: -1, x: 0, y: 0, fire: false };
const at = e => { const r = cv.getBoundingClientRect(); return World.pick(e.clientX - r.left, e.clientY - r.top); };
const cellAt = (p, bd = 28) => { if (REL && p.px !== undefined) return World.cellNear(p.px, p.py, bd); let b = -1; CELLS.forEach((c, i) => { if (!openCell(i)) return; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; b = i; } }); return b; };
/* 시점: 두 손가락으로 확대·축소·이동, 도로 밖은 한 손가락으로 끌어서 이동, PC는 휠과 끌기 */
const PT = new Map(), look = { pan: false, tap: false, x: 0, y: 0, d: 0 }, onRoad = p => roadGap(p.x, p.y) < 84;
const span = () => { const [a, b] = [...PT.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; }, loc = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cv.addEventListener('wheel', e => { e.preventDefault(); if (G.demo || G.mode !== 'play') return; const q = loc(e); World.zoom(Math.exp(clamp(-e.deltaY, -120, 120) * .0024), q.x, q.y, true); ui(); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault()); for (const k of ['gesturestart', 'gesturechange']) document.addEventListener(k, e => e.preventDefault());
cv.addEventListener('pointerdown', e => { if (G.demo || G.mode !== 'play') return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 합성 이벤트 */ }
  PT.set(e.pointerId, loc(e)); if (PT.size > 1) { look.pan = look.tap = drag.on = drag.fire = false; drag.from = drag.over = -1; if (PT.size === 2) Object.assign(look, span()); return; }
  const p = at(e), i = cellAt(p); if (e.button > 0 || hold.down) { Object.assign(look, loc(e), { pan: true, tap: false }); return; } if (hold.c) { if (i >= 0) Hand.use(i); else if (onRoad(p)) Hand.toss(p.x, p.y); else Hand.drop(); return; } Object.assign(drag, { x: p.x, y: p.y, px: p.px, py: p.py, sx: e.clientX, sy: e.clientY }); if (Act.press(e.clientX - cv.getBoundingClientRect().left, e.clientY - cv.getBoundingClientRect().top, i >= 0 && G.units[i] ? 26 : 60)) { drag.from = -1; } else if (i >= 0 && G.units[i]) drag.from = i; else { if (i < 0) { Object.assign(look, loc(e), { pan: true, tap: true }); } G.sel = -1; } ui(); });
cv.addEventListener('pointermove', e => {
  if (PT.has(e.pointerId)) { const q = loc(e); PT.set(e.pointerId, q); if (PT.size === 2) { const n = span(); World.pan(look.x, look.y, n.x, n.y); World.zoom(n.d / look.d, n.x, n.y); Object.assign(look, n); return; } if (PT.size > 2) return; if (look.pan) { if (look.tap && Math.hypot(q.x - look.x, q.y - look.y) < 8) return; look.tap = false; World.pan(look.x, look.y, q.x, q.y); Object.assign(look, q); return; } }
  const p = at(e); drag.x = p.x; drag.y = p.y; drag.px = p.px; drag.py = p.py; if (drag.from >= 0) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) drag.on = true; drag.over = drag.on ? cellAt(p) : -1; } });
const up = e => { const many = PT.size > 1; PT.delete(e.pointerId); if (!many && look.pan && !look.tap) World.fling(); if (!many && look.pan) { // 맵을 두 번 톡톡 치면 원래 시점으로
    const n = performance.now(), q = loc(e); if (look.tap && n - (look.tt || -9e9) < 340 && Math.hypot(q.x - look.tx, q.y - look.ty) < 34 && World.moved()) { World.home(); Snd.click(); look.tt = -9e9; } else Object.assign(look, { tt: look.tap ? n : -9e9, tx: q.x, ty: q.y }); if (!look.tap && World.moved() && !load('dbl')) { store('dbl', 1); toast('맵을 두 번 톡톡 치면 원래 화면으로 돌아온다', 3600); } } if (many) { look.pan = PT.size === 1; look.tap = false; if (PT.size === 1) Object.assign(look, [...PT.values()][0]); if (PT.size === 2) Object.assign(look, span()); return; } if (look.pan) { look.pan = look.tap = false; } const a = drag.from, b = drag.over; if (a >= 0) { if (drag.on && b >= 0 && b !== a) { Board.move(a, b); G.sel = -1; } else if (!drag.on && G.sel !== a && Act.ready(G.units[a])) { Act.use(G.units[a], 1); } else if (!drag.on) { G.sel = G.sel === a ? -1 : a; Snd.click(); } } drag.on = drag.fire = false; drag.from = drag.over = -1; ui(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

/* 싱크홀 단추: 톡 = 자동 조준, 도로로 끌어 놓기 = 그 자리. 단추로 되돌아와 놓으면 취소 */
{ const b = $('sk'), over = e => { const r = b.getBoundingClientRect(); return e.clientY > r.top - 14; }; let id = null, far = false;
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (G.mode !== 'play' || G.demo) return; if (G.cd > 0) return void Snd.deny(); Hand.drop(); G.sel = -1; id = e.pointerId; far = false; Object.assign(Cast, { on: true, s: null }); Snd.latch(); buzz(8); try { b.setPointerCapture(id); } catch (x) { /* 합성 이벤트 */ } ui(); });
  addEventListener('pointermove', e => { if (e.pointerId !== id || !Cast.on) return; if (over(e)) { Cast.s = null; return; } far = true; const p = at({ clientX: e.clientX, clientY: e.clientY - (e.pointerType === 'touch' ? 46 : 0) }); Cast.s = castAt(p.x, p.y); }); // 손가락에 가리지 않게 조금 위를 겨눈다
  const end = ok => e => { if (e.pointerId !== id) return; id = null; const s = Cast.s; Cast.on = false; Cast.s = null; if (ok && G.mode === 'play' && (s !== null || !far)) hole(s, 1); ui(); };
  addEventListener('pointerup', end(true)); addEventListener('pointercancel', end(false)); b.addEventListener('click', e => { if (!e.detail) hole(null, 1); }); }
/* ---------- 버튼과 창 ---------- */
const on = (id, f) => $(id).addEventListener('click', f), modal = id => { if (id && $('pick')) $('pick').hidden = true; for (const m of document.querySelectorAll('.modal')) m.hidden = m.id !== id; };
on('pack', () => Pack.buy()); on('all', () => Hand.all()); on('iU', () => upgrade()); on('ult', ultGo); on('mP', () => Board.open()); on('squad', () => { // 부대 현황판
  let e = $('sqP'); if (!e) { e = document.createElement('div'); e.id = 'sqP'; e.hidden = true; e.onclick = () => { e.hidden = true; }; document.body.append(e); } e.hidden = !e.hidden; Snd.click(); if (e.hidden) return; clearTimeout(e.t); e.t = setTimeout(() => { e.hidden = true; }, 9000);
  e.innerHTML = SQUAD.map((q, i) => `<div style="--c:${q.col}"><b>${q.name} <em>${G.sq[i]}종${G.sqb[i] ? ' · 피해 +' + Math.round(G.sqb[i] * 100) + '%' : ''}</em></b>${SQT[i].map((t, k) => `<p class="${G.sq[i] >= [3, 5][k] ? 'on' : ''}"><i>${[3, 5][k]}종</i><strong>${t[0]}</strong> ${t[1]}</p>`).join('')}</div>`).join(''); }); on('iS', () => sell(G.sel)); on('iX', () => { G.sel = -1; ui(); });
const autoT = () => { $('autoS').textContent = Act.auto ? '자동 공격 켜짐' : '자동 공격 꺼짐'; }; on('autoS', () => { Act.auto = !Act.auto; autoT(); }); addEventListener('load', autoT);
let fast = 1; on('fast', () => { fast = fast === 1 ? 2 : 1; $('fast').textContent = fast === 1 ? '보통 속도' : '2배속'; }); on('mute', () => { Snd.mute(!Snd.muted); $('mute').textContent = Snd.muted ? '소리 꺼짐' : '소리 켜짐'; }); on('calm', () => { reduce = !reduce; store('calm', reduce); calmT(); }); shake = load('shk') ?? 1; const shkT = () => { $('shk').textContent = ['흔들림 끔', '흔들림 약하게', '흔들림 보통'][shake]; }; on('shk', () => { shake = (shake + 2) % 3; store('shk', shake); shkT(); }); shkT(); const calmT = () => { $('calm').textContent = reduce ? '움직임 적게' : '움직임 화려하게'; document.body.classList.toggle('calm', reduce); };
addEventListener('keydown', e => { if (e.repeat || G.demo || G.mode !== 'play') { if (e.key === 'Escape' && G.mode === 'pause' && !G.demo) resume(); return; } const f = { ' ': () => Pack.buy(), e: () => upgrade(), q: () => Hand.all(), a: () => hole(null, 1), r: ultGo, d: () => Mgr.toggle(), escape: pause }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); } });
function pause() { if (G.mode === 'play' && !G.demo) { Hand.drop(); G.mode = 'pause'; Snd.music(false); calmT(); modal('pause'); $('resume').focus(); } }
function resume() { G.mode = 'play'; modal(''); Snd.init(); Snd.music(true); }
const face = (c, extra = '') => { const u = U[c.id], h = c.holo | 0; return `<div class="face t${u.t}${h ? ' holo' : ''}${h > 1 ? ' gold' : ''}" style="--c:${TIERS[u.t].col}"><img draggable="false" src="${Cards.front(c.id, h).url}" alt="${finName(c)}, ${TIERS[u.t].name}. ${u.d}">${extra}</div>`; };
on('pauseB', pause); on('resume', resume); on('quit', () => { mid(); startDemo(); }); document.addEventListener('visibilitychange', () => document.hidden && pause());
matchMedia('(orientation:landscape) and (max-height:559px) and (pointer:coarse)').addEventListener('change', e => e.matches && pause()); // 휴대폰을 눕히면 멈춘다
function showOver() { const rec = G.wave > (G.was | 0) && G.was > 0; put$('oRank', CLASS[Goal.lv()][1]); Goal.put('oGoal', $('oBtn'), 1); Grow.show('oGrow', $('oGoal'), G.paid || Grow.pay(G, false)); Grow.tips(); put$('oWave', G.wave + '구간'); put$('oKill', G.kills + '대'); put$('oFree', G.freed + '대'); put$('oBest', '최고 ' + best.wave + '구간'); const g = G; { const s = G.saved || 0, hi = Math.round(G.flowMax || G.flow), lo = Math.round(G.flowMin); $('good').innerHTML = `<div><span>막혔을 때</span><b>${lo}<i>km/h</i></b></div><div><span>뚫었을 때</span><b class="g">${hi}<i>km/h</i></b></div><div><span>아낀 시간</span><b class="g">${s < 60 ? s + '<i>분</i>' : Math.floor(s / 60) + '<i>시간</i> ' + s % 60 + '<i>분</i>'}</b></div>`; } setTimeout(() => { if (G === g && G.mode === 'over') { modal('over'); $('over').scrollTop = 0; Over.open(rec); } }, 900); }
function settle(r) { // 이어하지 않고 새로 시작하면 지난 판을 정산한다
  if (!r || typeof r !== 'object') return 0; const w = Math.max(0, r.wave | 0), k = r.kills | 0; best.wave = Math.max(best.wave, w); best.kills = Math.max(best.kills, k); best.total += k; store('best', best); Maps.record(w, r.map); Vault.prog('kills', k); if (w) Vault.stat('runs', 1); const n = Vault.bank({ wave: w, kills: k, banked: r.banked | 0, carried: r.carried | 0, gold: r.gold }); store('run', null); Grow.pay(r, false); return n;
}
function begin(run) {
  if (run) { run = { gold: 120, life: 100, tick: 0, kills: 0, ...run }; run.wave = Math.max(0, run.wave | 0); for (const k of ['units', 'hand', 'chests', 'pile']) if (!Array.isArray(run[k])) run[k] = []; if (!run.perk) run.perk = {}; } const paid = run ? 0 : settle(load('run'));
  Over.close(); Snd.init(); fresh(false, run && (run.map || 'san')); G.was = best.wave | 0; canBuy = null; document.body.classList.remove('demo'); modal('');
  if (run) { const { units, hand, up, ...r } = run; Object.assign(G, r); G.hand = (hand || []).filter(c => U[c[0]]).map(c => ({ id: c[0], holo: +c[1] || 0 })); setStage(stageOf(G.wave + 1), true); const L = units.filter(Boolean).map(u => Array.isArray(u) ? u : [u.replace('*', ''), 1, u.endsWith('*') ? 1 : 0]).filter(u => U[u[0]]), keep = units.every((u, i) => !u || (Array.isArray(u) && openCell(i))); if (keep) units.forEach((u, i) => u && U[u[0]] && put(i, u[0], { lv: u[1], holo: +u[2] || 0 })); else { const F = freeCells(); L.slice(0, F.length).forEach((u, i) => put(F[i], u[0], { lv: u[1], holo: +u[2] || 0 })); } if (!G.base) G.base = snap0(); G.snap = lastSave = run; G.sp = 0; Object.assign(cam, { slowT: 0, f: null, flash: 0 }); G.banner = null; G.waveT = 8; }
  else { Grow.start(); G.base = snap0(); setStage(0, true); put(Math.max(0, freeCells().find(i => !spotOf(i)) ?? 0), 'msl1'); { const L = Vault.deck().map(unck).sort((a, b) => U[a.id].t - U[b.id].t); if (L.length) { G.hand = L.splice(0, 3); G.pile = L.map(ck); } else G.hand = ['cop', 'beam', 'horn'].map(id => ({ id, holo: 0 })); } G.waveT = 10; G.gold += Goal.start() + Grow.seed(); { const q = Goal.list()[0]; if (q && !paid && load('taught')) later(1.2, () => toast('이번 목표 · ' + q.n, 2600)); } if (paid) toast('지난 판 코인 ' + paid + '을 금고에 넣었다', 3200); else if (!load('taught')) toast('빈자리에 놓으면 소환, 도로에 던지면 한 방 공격', 5000); }
  if (G.tick > 0) { const n = G.tick; G.tick = 0; later(1, () => ticket(n)); } else if (!run) later(load('taught') ? 2.6 : 9, () => ticket(1)); // 옛 판에 남은 뽑기권과 시작 선물
  Grow.hud(); if (load('taught')) later(.3, () => { const h = Grow.honor(); banner((h ? '「' + h[1] + '」 ' : '') + Grow.rank() + ' 출동', (G.tier ? Grow.tierN(G.tier) + ' · ' : '') + MAP.name, '#ffe14d', 1.9); });
  World.home(true); PT.clear(); hold.c = null; Hand.drop(); resize(); Snd.music(true); ui();
}
const snap0 = () => ({ c: { ...Vault.cards }, d: Object.keys(Vault.dex) }); // 판을 시작할 때의 보관함. 끝나고 늘어난 카드를 셈한다
function startDemo() {
  Over.close(); Title.touch();   World.home(true); PT.clear(); Snd.music(false); fresh(true); Hand.drop(); setStage(1, true); document.body.classList.add('demo'); G.wave = 4; G.waveT = .2; ['msl6', 'cop', 'zap', 'msl2', 'rail', 'heli', 'fire', 'laser', 'msl6', 'cam'].forEach((id, i) => put([0, 1, 2, 3, 4, 5, 6, 7, 8, 9][i], id, { lv: [10, 3, 6, 1, 10, 3, 1, 6, 1, 3][i] })); FX.text.length = FX.ring.length = 0; for (let i = 0; i < 6; i++) { const c = addBad(pick(['truck', 'bus', 'sedan', 'van']), { s: 150 + i * 170 }); c.hp *= 2.5; c.max = c.hp; }
  const r = load('run'); $('cont').hidden = !r; $('start').className = r ? 'alt' : 'go'; $('cont').className = r ? 'go' : 'alt'; $('start').textContent = r ? '새로 시작' : '참교육 시작'; $('cont').style.order = r ? -1 : 0; if (r) $('cont').textContent = r.show ? '클리어 보상 받기' : (Math.max(0, r.wave | 0) + 1) + '구간부터 이어하기'; resize(); { const m = Maps.want(), b = Maps.best(m.key); put$('tBest', m.name + ' · ' + (Stage.of(m.key) ? '최고 ' + b + '구간' : b > m.goal ? '최고 ' + b + '구간' : b ? '최고 ' + b + '/' + m.goal + '구간' : '목표 ' + m.goal + '구간')); $('mapB').hidden = !Stage.any(); } modal('title'); Goal.paint(); Title.check();
}
/* ---------- 첫 화면: 로고는 캔버스에 두께와 빛을 그려 만들고, 등장할 때 표지판을 내려찍는다 ---------- */
const go2 = t => { Snd.init(); Snd.click(); if (typeof Collection !== 'undefined') Collection.open(t); };
const Title = (() => {
  const LW = 900, LH = 640; let dirty = true, made = false; const C = id => { const c = $(id); c.width = LW; c.height = LH; return c.getContext('2d'); }, F = z => `${z}px ${FONT}`;
  function word(q, s, X, Y, z, dep, face, side, crack) {
    q.save(); q.setTransform(1, -.055, -.07, 1, X, Y); q.font = F(z); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; const w = q.measureText(s).width; if (w > LW - 90) { z *= (LW - 90) / w; q.font = F(z); }
    q.save(); q.shadowColor = '#000a'; q.shadowBlur = 26; q.shadowOffsetY = 20; q.strokeStyle = '#0d0f12'; q.lineWidth = z * .2; q.strokeText(s, 0, dep); q.restore(); q.strokeStyle = '#0d0f12'; q.lineWidth = z * .2; for (let i = dep; i >= 0; i -= 3) q.strokeText(s, 0, i);
    q.lineWidth = z * .045; for (let i = dep; i > 0; i--) { q.strokeStyle = q.fillStyle = i > dep * .62 ? side[1] : side[0]; q.strokeText(s, 0, i); q.fillText(s, 0, i); }
    const t = document.createElement('canvas'); t.width = LW; t.height = LH; const f = t.getContext('2d'); f.setTransform(q.getTransform()); f.font = q.font; f.textAlign = 'center'; f.textBaseline = 'middle'; f.lineJoin = 'round'; const gr = f.createLinearGradient(0, -z * .46, 0, z * .46); face.forEach((c, i) => gr.addColorStop(i / (face.length - 1), c)); f.fillStyle = gr; f.strokeStyle = gr; f.lineWidth = z * .045; f.strokeText(s, 0, 0); f.fillText(s, 0, 0);
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = '#ffffff4d'; f.beginPath(); f.ellipse(0, -z * .62, LW * .62, z * .62, 0, 0, TAU); f.fill(); f.lineWidth = z * .022; f.strokeStyle = '#ffffffd0'; f.strokeText(s, 0, z * .016); f.globalCompositeOperation = 'source-over';
    q.setTransform(1, 0, 0, 1, 0, 0); if (!crack) q.drawImage(t, 0, 0); else { // 글자를 금 따라 쪼개 어긋나게 붙인다
      const L = [[0, Y + 34], [150, Y + 6], [230, Y + 44], [380, Y - 10], [470, Y + 30], [610, Y - 34], [700, Y + 4], [LW, Y - 48]], cut = (up, dx, dy) => { q.save(); q.beginPath(); q.moveTo(0, up ? 0 : LH); L.forEach(p => q.lineTo(...p)); q.lineTo(LW, up ? 0 : LH); q.clip(); q.drawImage(t, dx, dy); q.restore(); }; cut(false, 0, 0); cut(true, 7, -5);
      const k = document.createElement('canvas'); k.width = LW; k.height = LH; const m = k.getContext('2d'); m.drawImage(t, 0, 0); m.globalCompositeOperation = 'source-in'; m.strokeStyle = '#5a1200'; m.lineWidth = 7; m.lineJoin = 'bevel'; m.beginPath(); L.forEach((p, i) => i ? m.lineTo(...p) : m.moveTo(...p)); m.moveTo(380, Y - 10); m.lineTo(346, Y - 78); m.moveTo(610, Y - 34); m.lineTo(652, Y - 104); m.moveTo(230, Y + 44); m.lineTo(262, Y + 104); m.stroke(); q.drawImage(k, 0, 0); }
    q.restore();
  }
  function logo() {
    if (made) return; made = true; { const q = C('lg0'); q.translate(LW * .5, 208); q.rotate(.1); q.save(); q.shadowColor = '#000c'; q.shadowBlur = 30; q.shadowOffsetY = 16; q.fillStyle = '#6d0b06'; q.beginPath(); q.arc(0, 12, 212, 0, TAU); q.fill(); q.restore(); // 박살난 80 표지판
      const r = q.createLinearGradient(-150, -210, 150, 210); r.addColorStop(0, '#ff7a63'); r.addColorStop(.45, '#e01b10'); r.addColorStop(1, '#8f0d06'); q.fillStyle = r; q.beginPath(); q.arc(0, 0, 212, 0, TAU); q.fill(); const w = q.createRadialGradient(-60, -90, 20, 0, 0, 170); w.addColorStop(0, '#fff'); w.addColorStop(1, '#cfd6d8'); q.fillStyle = w; q.beginPath(); q.arc(0, 0, 160, 0, TAU); q.fill(); q.fillStyle = '#1a2023'; q.font = F(170); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('80', 0, -52);
      q.strokeStyle = '#2b3236'; q.lineJoin = 'bevel'; for (let i = 0; i < 9; i++) { let a = i * .7 + .2, x = 0, y = 10; q.lineWidth = 6; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 4; j++) { a += (j % 2 ? .35 : -.3); x += Math.cos(a) * 52; y += Math.sin(a) * 52; q.lineTo(x, y); q.lineWidth = 6 - j; } q.stroke(); } }
    word(C('lg1'), '1차선 정속충', LW / 2, 262, 156, 20, ['#ffffff', '#f3f7f8', '#aebdc4'], ['#5d6f78', '#36444b']); word(C('lg2'), '박살내기', LW / 2, 456, 262, 34, ['#fff6b0', '#ffd21f', '#ff9a12', '#ff5a1e'], ['#b32a08', '#6d1204'], 1);
    $('lgS').style.webkitMaskImage = $('lgS').style.maskImage = `url(${$('lg2').toDataURL()})`;
  }
  const img = u => `<img alt="" draggable="false" src="${u}">`;
  function draw() { // 덱·금고·보관함이 바뀌었을 때만 다시 그린다
    dirty = false; logo(); const D = Vault.deck(), own = Object.keys(Vault.cards).map(unck).sort((a, b) => U[b.id].t - U[a.id].t || b.holo - a.holo), seen = new Set(), top = own.filter(c => !seen.has(c.id) && seen.add(c.id)).slice(0, 3); $('tCoinN').textContent = Vault.coin.toLocaleString(); $('tDeckN').innerHTML = `<b>내 덱</b>${D.length}장 · 힘 ${Vault.costOf(D)}/${Vault.cap()}`; $('tDeckC').innerHTML = D.map(k => `<i class="tdk">${face(unck(k))}</i>`).join('') + (D.length < Vault.DECK ? '<i class="tdk add">+</i>' : ''); $('tDeckC').style.setProperty('--n', D.length + (D.length < Vault.DECK));
    const bk = img(Cards.back().url); $('aBook').innerHTML = (top.length > 2 ? [top[1], top[2], top[0]].map(c => img(Cards.front(c.id, c.holo).url)).join('') : bk + bk + bk); $('aDeck').innerHTML = bk + bk + bk; $('aShop').innerHTML = img(Cards.pack(false).url) + img(Cards.pack(true).url); $('pBook').firstElementChild.innerHTML = $('aBook').innerHTML;
    $('shopDot').hidden = !Vault.free; { const on = k => Vault.unlocked(k); $('nBook').hidden = !on('book'); $('nShop').hidden = $('nSilo').hidden = !on('shop'); Silo.card(); $('nDeck').hidden = $('tDeck').hidden = !on('deck'); $('tCoin').hidden = !on('shop'); $('tNav').hidden = !on('book'); $('tNav').style.gridTemplateColumns = `repeat(${on('deck') ? 4 : 3},1fr)`; { const n = Grow.left(); $('nGrowN').hidden = !n; $('nGrowN').textContent = n; } $('nBook').classList.toggle('dotted', Vault.alarm() && !Vault.free); }
  }
  Vault.onChange(() => dirty = true); const toShop = () => { Snd.init(); Snd.click(); Shop.open(); }; on('tCoin', toShop); on('nShop', toShop); on('nBook', () => go2('book')); on('pBook', () => go2('book')); on('nDeck', () => go2('deck')); on('nSilo', () => { Snd.init(); Silo.open('u'); }); on('nGrow', () => { Snd.init(); Grow.open(); }); on('tDeck', () => go2('deck'));
  return { check() { if (dirty && !$('title').hidden) draw(); }, touch() { dirty = true; } };
})();

/* ---------- 결과 화면: 이번 판 코인이 입체 금고로 쏟아지고 문이 쾅 닫힌다. 코인은 이미 저장된 뒤라 언제 나가도 된다 ---------- */
const Over = (() => {
  let s = null, run = 0, st = null; const num = n => Math.round(n).toLocaleString(), show = v => { $('oBankN').textContent = '+' + num(v); }, pop = (e, k = 1.22) => !reduce && e.animate && e.animate([{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 170, easing: 'ease-out' });
  function close() { run++; if (!s) return; const q = s; s = null; st = null; q.group.traverse(m => { if (!m.isMesh) return; if (m.geometry !== Coin.geo()) m.geometry.dispose(); if (m.material !== Coin.mat()) m.material.dispose(); }); q.close(); }
  const rr = (w, h, r) => { const q = new THREE.Shape(), x = w / 2, y = h / 2; q.moveTo(-x + r, -y); q.lineTo(x - r, -y); q.quadraticCurveTo(x, -y, x, -y + r); q.lineTo(x, y - r); q.quadraticCurveTo(x, y, x - r, y); q.lineTo(-x + r, y); q.quadraticCurveTo(-x, y, -x, y - r); q.lineTo(-x, -y + r); q.quadraticCurveTo(-x, -y, -x + r, -y); return q; };
  function build() {
    s = Stage3D.open($('oStage'), { fov: 30, update, down: () => { if (st) st.skip = true; }, resize: (w, h) => { if (s) s.base.z = clamp(11.5 * 1.9 / (w / h), 10.4, 15); } }); s.base.set(0, 1.5, 10.6); s.look.set(0, -.05, 0);
    const steel = new THREE.MeshStandardMaterial({ color: '#2f6b57', metalness: .55, roughness: .34 }), dark = new THREE.MeshStandardMaterial({ color: '#12211c', metalness: .4, roughness: .6 }), gold = new THREE.MeshStandardMaterial({ color: '#ffc23a', metalness: 1, roughness: .25 }), A = new THREE.Group(), add = (p, g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); p.add(q); return q; }, ex = (q, d, b) => new THREE.ExtrudeGeometry(q, { depth: d, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 });
    A.position.set(-1.75, 0, 0); A.rotation.y = .3; s.group.add(A); const f = rr(3.3, 3, .28); f.holes.push(rr(2.55, 2.25, .16)); add(A, ex(f, 1.9, .08), steel, 0, 0, -1.9); add(A, new THREE.BoxGeometry(2.7, 2.4, .1), dark, 0, 0, -1.8); const fr = rr(2.75, 2.45, .2); fr.holes.push(rr(2.55, 2.25, .16)); add(A, ex(fr, .03, .03), gold, 0, 0, .06); for (const x of [-1.2, 1.2]) add(A, new THREE.CylinderGeometry(.2, .26, .28, 14), gold, x, -1.72, -.35);
    const D = new THREE.Group(); D.position.set(-1.36, 0, .1); A.add(D); add(D, ex(rr(2.62, 2.32, .2), .2, .06), steel, 1.36, 0, .04); add(D, ex(rr(1.9, 1.6, .16), .02, .03), dark, 1.36, 0, .32); const ring = rr(2.1, 1.8, .2); ring.holes.push(rr(1.9, 1.6, .16)); add(D, ex(ring, .03, .025), gold, 1.36, 0, .31); add(D, ex(rr(2.2, 1.9, .16), .02, .02), dark, 1.36, 0, -.02);
    const Wh = new THREE.Group(); Wh.position.set(1.36, 0, .52); D.add(Wh); add(Wh, new THREE.TorusGeometry(.5, .07, 10, 32), gold); for (let i = 0; i < 3; i++) add(Wh, new THREE.CylinderGeometry(.045, .045, 1.3, 8), gold).rotation.z = i * Math.PI / 3; const cap = add(Wh, Coin.geo(), Coin.mat(), 0, 0, .06); cap.scale.setScalar(.24); for (const y of [-.8, .8]) add(D, new THREE.CylinderGeometry(.1, .1, .42, 12), gold, 0, y, .14);
    const lamp = new THREE.PointLight('#ffb52e', 0, 7); lamp.position.set(0, .3, -.4); A.add(lamp); const N = 72, im = new THREE.InstancedMesh(Coin.geo(), Coin.mat(), N); im.frustumCulled = false; im.count = 0; A.add(im); D.rotation.y = -2.05;
    return { A, D, Wh, lamp, im, N, L: [], n: 0, O: new THREE.Object3D(), squash: 0, t: 0, from: 0, to: 0, need: 0, landed: 0, skip: false, end: null };
  }
  function pour(from, to, end) { // 바닥부터 차곡차곡 쌓일 자리로 한 닢씩 던진다
    if (!st) { const id = run, t0 = performance.now(), f = () => { if (id !== run) return; const k = Math.min(1, (performance.now() - t0) / 900); show(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); else end(); }; return f(); }
    const n = Math.min(st.N - st.L.length, clamp(Math.round((to - from) / 7), 8, 36)), rush = 1.5 / n; Object.assign(st, { from, to, need: n, landed: 0, skip: false, end }); if (n < 1) { show(to); return end(); }
    for (let i = 0; i < n; i++) { const j = st.L.length, ly = Math.floor(j / 9), a = j * 2.4, r = .28 + (j % 9) / 9 * .8; st.L.push({ w: .15 + i * rush * (1.25 - .5 * i / n), t: 0, d: rnd(.5, .62), x0: rnd(-.6, 4.4), y0: rnd(3.6, 4.6), z0: rnd(1.6, 3.4), x: Math.cos(a) * r, y: -1.02 + ly * .13, z: -.8 + Math.sin(a) * r * .68, a: rnd(TAU), tl: rnd(-.25, .25), sp: rnd(9, 16), on: false }); }
  }
  function update(dt, t) {
    if (!st) return; const q = st; q.A.rotation.y = .3 + Math.sin(t * .8) * .05; let c = 0;
    for (const p of q.L) { p.w -= dt; if (q.skip && !p.on) p.w = p.t = 9; if (p.w > 0 && !p.on) continue; if (!p.on) { p.t += dt; if (p.t >= p.d) { p.on = true; q.landed++; q.squash = 1; show(q.from + (q.to - q.from) * q.landed / q.need); if (!q.skip) { Snd.combo(Math.min(14, Math.floor(q.landed / q.need * 15))); Snd.coin(); if (q.landed % 3 === 0) { pop($('oBankN'), 1.12); buzz(5); } } if (q.landed === q.need) { const f = q.end; q.end = null; if (f) f(); if (!s) return; } } } const k = p.on ? 1 : p.t / p.d, O = q.O; O.position.set(p.x0 + (p.x - p.x0) * k, p.y0 + (p.y - p.y0) * k * k, p.z0 + (p.z - p.z0) * (1 - (1 - k) * (1 - k))); O.rotation.set(p.on ? Math.PI / 2 + p.tl : p.t * p.sp, p.on ? p.tl : p.t * 5, p.a); O.scale.setScalar(.31); O.updateMatrix(); q.im.setMatrixAt(c++, O.matrix); }
    q.im.count = c; q.im.instanceMatrix.needsUpdate = true; q.squash = Math.max(0, q.squash - dt * 6); q.A.scale.set(1 + q.squash * .02, 1 - q.squash * .03, 1); q.lamp.intensity += ((q.D.rotation.y < -.1 ? .6 + q.landed / Math.max(1, q.need) * 2.6 : 0) - q.lamp.intensity) * Math.min(1, dt * 8);
  }
  async function shut(done) { const id = run, q = st; if (!q) return done(); const S0 = s; await S0.wait(.22); await S0.tween(.34, k => { q.D.rotation.y = -2.05 * (1 - k); }, Ease.in); if (id !== run) return; S0.shake(.7); S0.stop(.05); Snd.boom(1.4); Snd.slap(); buzz([20, 30, 60]); S0.burst(new THREE.Vector3(-1.4, 0, .8), { n: 46, color: ['#ffd21f', '#fff3b8', '#ff9d1c'], v: 7, size: .2 }); done(); S0.tween(.8, k => { q.Wh.rotation.z = -k * TAU * 1.5; }, Ease.out); S0.tween(.4, k => { q.A.scale.setScalar(1 + Math.sin(k * Math.PI) * .05); }, Ease.out); }
  const total = n => { const e = $('oVault'); e.textContent = '금고 합계 ' + num(n); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); pop($('oBankN'), 1.35); };
  function gained() { // 이번 판에 늘어난 카드. 처음 얻은 것을 앞에 둔다
    const b = G.base || { c: Vault.cards, d: [] }, L = []; let n = 0; for (const k in Vault.cards) { const d = Vault.cards[k] - (b.c[k] || 0); if (d > 0) { n += d; L.push({ k, c: unck(k), neo: !b.d.includes(k) }); } } L.sort((p, q) => q.neo - p.neo || U[q.c.id].t - U[p.c.id].t || q.c.holo - p.c.holo); const neo = L.filter(q => q.neo).length;
    $('oCards').hidden = !n; $('oCardsT').innerHTML = `이번 판에 얻은 카드 <b>${n}장</b>${neo ? ` · 처음 얻음 <b>${neo}종</b>` : ''}`; $('oCardsL').innerHTML = L.slice(0, 12).map((q, i) => `<div class="mini" data-c="${q.k}" style="--i:${i}">${face(q.c, q.neo ? '<em>NEW</em>' : '')}</div>`).join('');
  }
  function open(rec) {
    close(); const id = run, n = G.bank | 0, tot = Vault.coin; show(0); $('oVault').textContent = '금고 합계 ' + num(tot - n); $('oRest').hidden = !G.rest; $('oRest').textContent = '남은 코인에서 +' + num(G.rest | 0); $('oNew').hidden = !rec; $('oAd').hidden = true; $('oAd').disabled = false; put$('oAd', '광고 보고 코인 2배'); gained(); try { st = build(); } catch (e) { s = st = null; }
    if (rec) setTimeout(() => { if (id !== run) return; Snd.clear(); buzz([20, 40, 60]); if (s) s.burst(new THREE.Vector3(0, 2, 1), { n: 60, color: ['#ffd21f', '#7dffb0', '#fff'], v: 6 }); }, 450);
    setTimeout(() => { if (id !== run) return; pour(0, n, () => shut(() => { if (id !== run) return; show(n); total(Vault.coin); $('oAd').hidden = !Native.hasAd || !!G.dbl || !n; })); }, reduce ? 0 : 350);
  }
  on('oAd', async () => { // 광고 보상은 판마다 한 번만. 보는 사이 화면이 바뀌어도 코인은 들어온다
    const g = G, n = g.bank | 0, id = run, e = $('oAd'); if (g.dbl || g.adOn || !n) return; g.adOn = true; e.disabled = true; let ok = false; try { ok = await Native.ad('double'); } catch (x) { /* 광고 실패 */ } g.adOn = false; if (!ok) { if (id === run) { e.disabled = false; put$('oAd', '광고가 없다. 다시 시도'); } return; }
    g.dbl = 1; Vault.addCoin(n); if (id !== run) return; e.hidden = true; const again = () => pour(n, n * 2, () => shut(() => { show(n * 2); total(Vault.coin); })); if (!st) return again(); const q = st; await s.tween(.35, k => { q.D.rotation.y = -2.05 * k; }, Ease.back); if (id === run) again();
  });
  return { open, close, get busy() { return !!(st && s && !s.dead); } };
})();

// 기기가 움직임 줄이기 상태면 처음 한 번 직접 고르게 한다
for (const t of ['pointerup', 'keydown']) addEventListener(t, () => { Snd.init(); Snd.music(!!G && !G.demo && G.mode === 'play'); }, { once: true }); // 첫 손길에 소리를 깨운다. 첫 화면 음악도 이때부터
let goF = null; const ask = f => { if (reduce && load('calm') === null) { goF = f; modal('motion'); $('moOn').focus(); } else f(); }, setMo = v => { reduce = v; store('calm', v); calmT(); goF(); };
on('moOn', () => setMo(false)); on('moOff', () => setMo(true)); on('mapB', () => Maps.open()); on('start', () => ask(() => load('intro') || best.wave ? begin() : Intro.play(() => begin()))); on('cont', () => ask(() => begin(load('run')))); on('again', () => begin()); on('home', startDemo);

/* ---------- 손패: 카드를 끌어 자리에 내면 소환된다. 톡 누르면 고르기, 한 번 더 누르면 알아서 소환 ---------- */
const hold = { c: null, i: -1, over: -1, drag: false, sx: 0, sy: 0 };
const Hand = (() => {
  const box = $('hand'), gh = $('ghost'); let key = null;
  function draw() { // 카드가 바뀔 때만 다시 만들고, 고르기·끌기는 표시만 바꾼다(손가락 추적이 끊기지 않게)
    const k = G.hand.map(ck).join(), n = G.hand.length; if (k !== key) { key = k; box.style.setProperty('--n', n); box.classList.toggle('many', n > 6); box.innerHTML = G.hand.map((c, i) => `<button class="hc" data-i="${i}" style="--i:${i};--o:${i - (n - 1) / 2}">${face(c)}</button>`).join(''); }
    [...box.children].forEach((b, i) => { const m = hold.c && hold.i === i; b.classList.toggle('sel', !!m && !hold.drag); b.classList.toggle('out', !!m && hold.drag); }); box.classList.toggle('pick', !!hold.c && !hold.drag); CardInfo.draw();
  }
  function drop() { hold.down = false; clearTimeout(hold.t); hold.c = null; hold.i = hold.over = -1; hold.drag = false; hold.road = null; gh.hidden = true; draw(); }
  const from = (i, e) => { const r = cv.getBoundingClientRect(), b = e || (box.children[i] || box).getBoundingClientRect(); G.sf = { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top }; }; // 소환 카드가 날아가기 시작할 자리
  function use(cell) { const c = hold.c, i = hold.i; if (!c) return; from(i, hold.drag && !gh.hidden ? gh.getBoundingClientRect() : null); G.hand.splice(i, 1); drop(); if (cell === undefined) place(c); else playCard(c, cell); if (!load('taught')) store('taught', 1); draw(); ui(); }
  function toss2(x, y) { const c = hold.c, i = hold.i; if (!c) return; G.hand.splice(i, 1); drop(); toss(c, x, y); draw(); ui(); }
  const overRoad = e => { const r = cv.getBoundingClientRect(); if (e.clientY > r.bottom || e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > $('hand').getBoundingClientRect().top) return null; const p = at(e); return onRoad(p) ? { x: p.x, y: p.y } : null; };
  const inField = e => { const p = at(e); return cellAt(p, 40); };
  box.addEventListener('pointerdown', e => { const b = e.target.closest('.hc'); if (!b || G.mode !== 'play') return; e.preventDefault(); const i = +b.dataset.i; if (hold.c && hold.i === i) { hold.again = true; } else { hold.again = false; hold.c = G.hand[i]; hold.i = i; Snd.flip(); } grab(e); G.sel = -1; draw(); ui(); });
  function zoom() { const c = hold.c; hold.down = false; drop(); Big.show(c); }
  function grab(e, art) { Object.assign(hold, { sx: e.clientX, sy: e.clientY, down: true, pid: e.pointerId, art: art === undefined ? 0 : art ? 2 : 1 }); clearTimeout(hold.t); hold.t = setTimeout(() => { if (hold.down && !hold.drag && hold.c && G.mode === 'play') zoom(); }, 420); } // art: 0 손패, 1 설명판, 2 설명판 그림
  addEventListener('pointermove', e => { if (!hold.c || !hold.down || e.pointerId !== hold.pid) return; if (!hold.drag && Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy) > 9) { hold.drag = true; Snd.slide(); gh.innerHTML = face(hold.c); gh.hidden = false; draw(); } if (!hold.drag) return; const o = inField(e), w = o >= 0; { const q = w ? null : overRoad(e); if (!!q !== !!hold.road) { if (q) { Snd.latch(); buzz(8); } } hold.road = q; } if (o !== hold.over) { hold.over = o; if (w) { Snd.click(); buzz(5); } } gh.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,${w || hold.road ? '-128%' : '-62%'}) scale(${w || hold.road ? .62 : 1}) rotate(${clamp((e.clientX - (hold.px || e.clientX)) * .8, -16, 16)}deg)`; hold.px = e.clientX; });
  const end = e => { if (!hold.down || e.pointerId !== hold.pid) return; hold.down = false; clearTimeout(hold.t); if (!hold.c) return; if (e.type === 'pointercancel') { drop(); ui(); } else if (hold.drag) { if (hold.over >= 0) use(hold.over); else if (hold.road) toss2(hold.road.x, hold.road.y); else drop(); } else if (hold.art) { if (hold.art > 1) zoom(); } else if (hold.again) use(); else guide(); };
  function guide() { // 처음 세 번만 알려 준다. 설명은 판에 다 있다
    if (!freeCells().length) return toast(G.units.some(u => u && u.id === hold.c.id && u.lv < LMAX) ? '같은 무기를 누르면 강화' : '빈자리가 없다. 무기를 누르면 바꾼다', 2200); const n = load('picked') | 0; if (n < 3) { store('picked', n + 1); toast('빛나는 자리는 소환, 도로를 누르면 던지기', 2600); }
  }
  addEventListener('pointerup', end); addEventListener('pointercancel', end); box.addEventListener('click', e => { if (e.detail === 0 && !CardInfo.touched()) { const b = e.target.closest('.hc'); if (b && G.mode === 'play') { hold.i = +b.dataset.i; hold.c = G.hand[hold.i]; use(); } } });
  function all() { if (G.mode !== 'play' || !G.hand.length) return Snd.deny(); drop(); if (!load('taught')) store('taught', 1); const L = G.hand.slice().sort((a, b) => U[b.id].t - U[a.id].t); L.forEach((c, k) => later(.02 + k * .16, () => { const i = G.hand.indexOf(c); if (i < 0) return; if (hold.c) drop(); from(i); G.hand.splice(i, 1); place(c); ui(); })); }
  on('cash', () => { const c = hold.c, i = hold.i; if (!c || G.mode !== 'play') return; G.hand.splice(i, 1); drop(); earn(cashV(c)); Snd.coin(); ui(); }); return { draw, drop, use, all, grab, zoom, toss: toss2 };
})();

/* 남은 덱: 아직 손에 안 들어온 내 덱 카드. 구간을 깰 때마다 앞에서부터 한 장씩 온다 */
const DeckP = (() => {
  let e = null; $('dkB').style.setProperty('--im', `url(${Cards.back().url})`);
  function draw() {
    if (!e || e.hidden) return; if (G.mode !== 'play' || G.demo) { e.hidden = true; return; } const L = G.pile.map(unck), used = Vault.deck().slice(); for (const k of G.pile) { const i = used.indexOf(k); if (i >= 0) used.splice(i, 1); } const it = (c, n) => `<div class="${n}"><div>${face(c)}</div>${reachTag(c.id)}${roleTag(c.id)}</div>`;
    e.innerHTML = `<header><b>남은 덱</b><span>${L.length ? L.length + '장. 구간을 깨면 한 장씩 온다' : '덱을 다 꺼냈다. 이제 카드팩으로 모으자'}</span><button class="px" aria-label="닫기"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header><div class="dl">${L.map((c, i) => it(c, i ? '' : 'nx')).join('')}${used.map(k => it(unck(k), 'us')).join('')}</div>`; e.querySelector('.px').onclick = () => toggle(false);
  }
  function toggle(v = !e || e.hidden) { if (!e) { e = document.createElement('div'); e.id = 'dkP'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', '남은 덱'); document.body.append(e); addEventListener('pointerdown', x => { if (!e.hidden && !x.target.closest('#dkP,#dkB')) e.hidden = true; }, true); } if (v && (G.mode !== 'play' || G.demo)) return; e.hidden = !v; v ? Snd.riffle() : Snd.slide(); draw(); }
  on('dkB', () => toggle()); return { draw, toggle, get on() { return !!e && !e.hidden; } };
})();

/* ---------- 무기 관리창: DPS 버튼으로 열고 닫는다. 줄을 누르면 도로에서 그 무기가 표시된다 ---------- */
const Mgr = (() => {
  const box = $('mgr'), list = $('mList'); let key = '', open = false; const each = f => { for (const r of list.children) f(r, G.units[+r.dataset.c]); };
  function order() { return G.units.filter(Boolean).sort((a, b) => (b.dps || 0) - (a.dps || 0) || U[b.id].t - U[a.id].t || b.lv - a.lv); }
  function build() { // 누르는 도중 줄이 뒤바뀌지 않게, 열 때와 무기 구성이 바뀔 때만 다시 줄 세운다
    list.innerHTML = order().map(u => `<div class="mr" data-c="${u.cell}" style="--c:${TIERS[U[u.id].t].col}"><button class="mi"><img alt="" src="${Models.shots[u.id]}"><span><b></b><small>${reachTag(u.id)}<s><u></u></s></small></span><i></i></button><button class="mu"></button></div>`).join('') || '<p>배치된 무기가 없다</p>';
  }
  function draw() {
    if (!open || !G || G.demo) return; const k = G.units.map(u => u ? u.id : '').join(); if (k !== key) { key = k; build(); }
    const n = G.units.filter(Boolean); put$('mCnt', n.length + ' / ' + STAGE[G.stage][1]);
    const max = Math.max(1, ...n.map(u => u.dps || 0)), tot = Math.max(1, n.reduce((a, u) => a + (u.dps || 0), 0)); if (!n.length) return; each((r, u) => { if (!u) return; const [m, up] = r.children, D = U[u.id], c = upCost(u), full = u.lv >= LMAX; r.classList.toggle('on', G.sel === u.cell); const T = (e, v) => { if (e.textContent !== v) e.textContent = v; };
      T(m.querySelector('b'), D.name); { const g = m.querySelector('.rg'), q = reachOf(u.id), far = D.r && covers(u) < .05; T(g, far ? '길에 안 닿음' : q.n); g.classList.toggle('bad', !!far); } m.dataset.lv = u.lv >= LMAX ? 'MAX' : 'Lv.' + u.lv; T(m.querySelector('i'), fmt(u.dps || 0)); m.querySelector('i').dataset.p = Math.round((u.dps || 0) / tot * 100) + '%'; m.querySelector('u').style.width = (u.dps || 0) / max * 100 + '%'; T(up, full ? '최대' : String(c)); up.classList.toggle('full', full); up.setAttribute('aria-label', D.name + (full ? ' 최대 레벨' : ' 강화, 코인 ' + c)); up.classList.toggle('no', full || G.gold < c); });
  }
  function toggle(v = !open) { open = v; box.hidden = !open; $('dps').setAttribute('aria-expanded', open); key = ''; if (open) draw(); Snd.click(); }
  list.addEventListener('click', e => { const r = e.target.closest('.mr'); if (!r || G.mode !== 'play') return; const i = +r.dataset.c; if (e.target.closest('.mu')) upgrade(i); else { G.sel = G.sel === i ? -1 : i; Snd.click(); } ui(); draw(); });
  function allUp() { if (G.mode !== 'play') return; let n = 0; for (; n < 60; n++) { const u = G.units.filter(u => u && u.lv < LMAX && u.drop <= 0 && !(u.evo > 0)).sort((a, b) => upCost(a) - upCost(b))[0]; if (!u || G.gold < upCost(u)) break; G.gold -= upCost(u); G.sp = (G.sp || 0) + upCost(u); levelUp(u); } if (!n) { Snd.deny(); toast('강화할 코인이 부족하다'); } else toast(n + '번 강화 완료'); ui(); draw(); }
  on('dps', () => toggle()); on('mX', () => toggle(false)); on('mAll', allUp); return { draw, toggle, get open() { return open; } };
})();

/* ---------- 실행 ---------- */
function resize() { Coin.resize(); const b = $('field').getBoundingClientRect(), k = Math.min(b.width / W, b.height / H), d = Math.min(2, devicePixelRatio || 1); if (k <= 0) return; OX = (b.width / k - W) / 2; OY = (b.height / k - H) / 2; SC = k * d; cv.width = b.width * d; cv.height = b.height * d; KV = k; const demo = document.body.classList.contains('demo'), land = b.width > b.height && b.height < 560, dk = $('hand').offsetParent ? $('hand').getBoundingClientRect() : $('bar').getBoundingClientRect(); World.resize(b.width, b.height, d, demo ? [land ? 90 : 170, 8, land ? 80 : 170, 8] : land ? [62, 156, 12, 84] : [92, 6, Math.max(90, b.bottom - (dk.top || b.bottom - 90)) + (b.width < 900 ? 34 : 8), 6]); }
let lt = 0, acc = 0, uiT = 0, ema = 1 / 60, slowT = 0;
function frame(now) {
  requestAnimationFrame(frame); // 맨 앞에 둔다. 한 번 오류가 나도 게임이 멈추지 않게
  const real = Math.min(.05, (now - lt) / 1000 || 0); { const raw = (now - lt) / 1000; if (raw < .2 && !document.hidden) { ema += (raw - ema) * .04; slowT = ema > 1 / 28 ? slowT + raw : 0; if (slowT > 2.5 && World.q < 2) { World.quality(World.q + 1); slowT = 0; ema = 1 / 60; } } } lt = now;
  if (G.mode === 'play' || G.mode === 'over' || G.mode === 'win') {
    let k = G.demo ? 1 : fast * .88; if (hold.c) k *= hold.drag ? .3 : .5; if (Cast.on && Cast.s !== null) k *= .35; if (cam.slowT > 0) { cam.slowT -= real; k = cam.slow; } if (cam.stop > 0) { cam.stop -= real; k = 0; }
    acc += real * k; let n = 0; while (acc > 1 / 60 && n++ < 6) { acc -= 1 / 60; if (G.mode === 'play') tick(1 / 60); else drive(1 / 60); if (G.mode !== 'play' && G.mode !== 'over' && G.mode !== 'win') break; } if (n > 5) acc = 0;
    if (drag.fire && G.mode === 'play' && !G.demo && cellAt(drag) < 0) tapFire(drag.x, drag.y, drag.px, drag.py); fxTick(real * Math.min(k, 1.5), real); if (G.mode === 'play' || !Over.busy) draw();
  }
  Coin.tick(real);
  if ((uiT -= real) < 0) { uiT = .1; ui(); Snd.road(G.flow, G.mode === 'play' && !G.demo); Snd.heat(G.fever > 0 ? 1 : clamp(G.jam * .05 + (100 - G.life) * .004 + G.wave * .015, 0, .8)); }
}
Stage.migrate(); best = { ...best, ...load('best') }; if (load('calm') !== null) reduce = load('calm'); document.body.classList.toggle('calm', reduce);
async function boot(d) {
  try { await Promise.race([Promise.all(['1차로추월정속충터널', '비우기금지주행2후는로'].map(t => document.fonts.load('20px "Black Han Sans"', t))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* 글꼴 없이 진행 */ }
  await new Promise(r => setTimeout(r, 30)); World.init($('gl')); Models.setup(); Parts.setup(); resize(); new ResizeObserver(() => { resize(); if (G) draw(); }).observe($('field')); Models.shoot(); Cards.back(); $('packI').style.backgroundImage = `url(${Cards.pack(false).url})`; Coin.bake(); $('loading').hidden = true; startDemo(); if (d && d.run) begin(d.run); requestAnimationFrame(frame);
}
{
  const hot = window.claude && window.claude.hot, go = d => boot(d).catch(e => { $('loading').textContent = '이 기기에서 입체 화면(WebGL)을 켤 수 없다. 최신 브라우저로 다시 열어 보자.'; console.error(e); });
  if (hot && hot.snapshot) hot.snapshot(() => ({ run: G && !G.demo && G.mode !== 'over' ? lastSave : null })); if (hot && hot.ready) hot.ready(go); else go(hot && hot.data);
}
