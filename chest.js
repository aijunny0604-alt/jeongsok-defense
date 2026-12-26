'use strict';
/* 보물상자 여는 화면: 떨어짐 → 두드리기 최대 3번(가만히 있으면 저절로) → 뚜껑이 튀며 빛기둥 → 셋 중 하나 고르기.
   Chest.open(grade, offers, cb) / cb(index)는 어떤 경우에도 한 번만 불린다. 3D가 안 되면 납작한 선택창으로 바뀐다 */
const Chest = (() => {
  const PI = Math.PI, V3 = THREE.Vector3, TAN = Math.tan(PI * 16 / 180);
  // 등급별 옷: 널빤지, 띠, 자물쇠, 빛. pm/bm이 1이면 금속
  const ST = [
    { pl: ['#8f4a17', '#a65a1f', '#7d3f13'], pm: 0, bd: '#75849a', bm: 1, lk: '#ffa616', gem: '#ffe27a', li: '#ffb340', l2: '#fff0c0', n: 34 },
    { pl: ['#1b4a9a', '#245ab2', '#163f86'], pm: 0, bd: '#a3b6cb', bm: 1, lk: '#b4c6d8', gem: '#58e0ff', li: '#5accff', l2: '#e4fbff', n: 46 },
    { pl: ['#ff9d0c', '#ffab18', '#f08f06'], pm: 1, bd: '#8e0a24', bm: 0, lk: '#ffa616', gem: '#ff2e55', li: '#ffa81a', l2: '#fff3b0', n: 64 }
  ];
  // 상품별 강조색과, 3D가 안 될 때 쓰는 납작한 그림
  const KC = { coin: '#ffc62b', safe: '#6fb4ff', tick: '#ff6fae', card: '#c58bff', ice: '#7fe6ff', rush: '#ff6a3d', heal: '#ff6f86', up: '#7dea8c', ult: '#ffd21f' };
  const IC = { coin: 'M12 4a8 8 0 1 0 .1 0M12 8v8M9.5 10h5M9.5 14h5', safe: 'M4 4h16v15H4zM12 8a3.5 3.5 0 1 0 .1 0M7 19v2M17 19v2', tick: 'M3 7h18v4a2 2 0 0 0 0 3v4H3v-4a2 2 0 0 0 0-3zM15 7v11', card: 'M6 3h12v18H6zM12 8l3 4-3 4-3-4z', ice: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9', rush: 'M5 5l7 7-7 7M12 5l7 7-7 7', heal: 'M12 20C4 14 3 10 5 7s6-2 7 1c1-3 5-4 7-1s1 7-7 13z', up: 'M12 20V5M5 12l7-7 7 7', ult: 'M13 2L5 14h6l-1 8 8-12h-6z' };

  let e = null, cur = null; const q = c => e.querySelector(c);
  function dom() {
    if (e) return; e = document.createElement('div'); e.className = 'modal'; e.id = 'chest'; e.hidden = true;
    e.innerHTML = `<div class="chS"></div><button class="chT" type="button" aria-label="${KE('보물상자 두드려서 열기', 'Tap to open the chest')}"></button><p class="chH" role="status"></p><div class="chP" aria-hidden="true"><i></i><i></i><i></i></div><div class="chR" role="group" aria-label="${KE('보물 셋 중 하나 고르기', 'Pick one of three treasures')}"></div><div class="chF"></div>`;
    $('title').parentNode.appendChild(e);
    e.addEventListener('pointerdown', m => { if (cur) cur.press(m); }); q('.chT').addEventListener('click', m => { if (cur && !m.detail) cur.tap(); }); // 화면 읽기 도구·키보드
    q('.chR').addEventListener('click', m => { const b = m.target.closest('button'); if (cur && b) cur.choose(+b.dataset.i, !m.detail); }); e.addEventListener('contextmenu', m => m.preventDefault());
    addEventListener('keydown', m => { if (!cur || e.hidden || m.ctrlKey || m.metaKey || m.altKey) return; const i = '123'.indexOf(m.key); if (cur.st === 'pick') { if (i >= 0 && m.key && !m.repeat) { m.preventDefault(); cur.choose(i, true); } return; } if (m.key === ' ' || m.key === 'Enter') { m.preventDefault(); if (!m.repeat) cur.tap(); } });
  }

  /* ---------- 조립 도구: 칠(p), 금속(m), 빛(g) 세 재질로 나눠 합친다 ---------- */
  const kit = () => ({ p: new Build(), m: new Build(), g: new Build() });
  const ex = (b, s, d, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, v = .05) => { const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - v * 2), bevelThickness: v, bevelSize: v, bevelOffset: -v, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -d / 2 + v); return b.add(g, col, x, y, z, rx, ry, rz); };
  const poly = L => new THREE.Shape(L.map(p => new THREE.Vector2(p[0], p[1])));
  const star = (r, k = .48, n = 5) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + i * PI / n, w = i % 2 ? r * k : r; return [Math.cos(a) * w, Math.sin(a) * w]; }));
  const bolt = s => poly([[.1, 1], [-.55, -.12], [-.06, -.12], [-.2, -1], [.55, .2], [.06, .2], [.32, 1]].map(p => [p[0] * s, p[1] * s]));
  const heart = s => { const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-1.5 * s, .1 * s, -1.05 * s, 1.15 * s, 0, .45 * s); h.bezierCurveTo(1.05 * s, 1.15 * s, 1.5 * s, .1 * s, 0, -s); return h; };
  // 뚜껑 곡면 조각. 앞뒤(z)로 둥글고 옆(x)으로 w만큼 두껍다
  const arc = (b, x, w, A, B, th, a0, a1, z, col, n = 5) => { const L = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; L.push([Math.cos(a) * A, Math.sin(a) * B]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; L.push([Math.cos(a) * (A - th), Math.sin(a) * (B - th)]); } ex(b, poly(L), w, col, x, 0, z, 0, -PI / 2, 0, .035); };
  const coinB = (b, x, y, z, r = .5, rx = 0, rz = 0, ry = 0, n = 22) => { const M = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(r, r, r)), put = (g, c) => b.add(g.applyMatrix4(M), c); put(new THREE.CylinderGeometry(1, 1, .2, n), '#f29406'); put(new THREE.TorusGeometry(.9, .1, n > 16 ? 6 : 4, n).rotateX(PI / 2).translate(0, .1, 0), '#ffb928'); put(new THREE.ExtrudeGeometry(star(.6), { depth: .07, bevelEnabled: false }).rotateX(-PI / 2).translate(0, .09, 0), '#ffe27a'); };

  /* ---------- 상자 ---------- */
  const HX = 2, HZ2 = 1.32, BY = 1.78;
  function chestParts(g) {
    const S = ST[g], B = kit(), L = kit(), K = kit(), pb = k => S.pm ? k.m : k.p, bb = k => S.bm ? k.m : k.p, pl = S.pl;
    B.p.box(0, .75, 0, 3.7, 1.2, 2.4, '#2b1410'); for (const s of [-1, 1]) { B.p.box(0, 1.5, s * 1.18, 3.7, .5, .06, '#3b1d14'); B.p.box(s * 1.84, 1.5, 0, .06, .5, 2.4, '#3b1d14'); }
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = .46 + i * .5; pb(B).rb(0, y, s * (HZ2 - .02), 3.9, .47, .22, pl[(i + (s > 0)) % 3], .06); pb(B).rb(s * (HX - .06), y, 0, .22, .47, 2.5, pl[(i + 1) % 3], .06); }
    bb(B).rb(0, .13, 0, 4.36, .28, 3, S.bd, .08); for (const s of [-1, 1]) { bb(B).rb(0, BY - .06, s * HZ2, 4.2, .24, .34, S.bd, .07); bb(B).rb(s * HX, BY - .06, 0, .34, .24, 2.8, S.bd, .07); for (const t of [-1, 1]) { bb(B).rb(s * HX, .95, t * HZ2, .44, 1.6, .44, S.bd, .09); bb(B).rb(s * 1.12, .95, t * (HZ2 + .07), .4, 1.5, .2, S.bd, .05); for (const y of [.5, .95, 1.4]) B.m.add(new THREE.SphereGeometry(.085, 10, 8), S.lk, s * 1.12, y, t * (HZ2 + .18), 0, 0, 0, 1, 1, .7); B.m.add(new THREE.SphereGeometry(.12, 12, 8), S.lk, s * HX, .55, t * (HZ2 + .2), 0, 0, 0, 1, 1, .7); } B.m.add(new THREE.TorusGeometry(.32, .075, 8, 18), S.lk, s * (HX + .2), .95, 0, .25, PI / 2, 0); B.m.rb(s * (HX + .1), 1.28, 0, .16, .2, .5, S.lk, .05); }
    for (let i = 0; i < 24; i++) { const a = i * 2.4, r = Math.sqrt(i / 24); coinB(B.m, Math.cos(a) * r * 1.5, 1.5 + (1 - r) * .42, Math.sin(a) * r * .9, .36, Math.sin(i * 7) * .5, Math.cos(i * 5) * .5, 0, 14); } // 안에 쌓인 코인
    // 뚜껑: 뒤쪽 위 모서리가 축
    const z = HZ2, n = 6; for (let i = 0; i < n; i++) arc(pb(L), 0, 3.9, HZ2 + .06, 1.16, .16, PI * (i + .04) / n, PI * (i + .96) / n, z, pl[i % 3]);
    for (const s of [-1, 1]) { arc(bb(L), s * 1.12, .4, HZ2 + .15, 1.27, .16, 0, PI, z, S.bd, 18); arc(bb(L), s * (HX - .04), .42, HZ2 + .17, 1.3, .2, 0, PI, z, S.bd, 18); const c = [[-HZ2, 0]]; for (let i = 0; i <= 14; i++) c.push([-Math.cos(PI * i / 14) * HZ2, Math.sin(PI * i / 14) * 1.14]); ex(pb(L), poly(c.slice(1)), .14, pl[1], s * (HX - .1), 0, z, 0, -PI / 2, 0, .02); bb(L).rb(0, .11, z + s * HZ2, 4.2, .22, .34, S.bd, .07); bb(L).rb(s * HX, .11, z, .34, .22, 2.8, S.bd, .07); for (const a of [.5, 1.1, 1.7]) L.m.add(new THREE.SphereGeometry(.085, 10, 8), S.lk, s * 1.12, Math.sin(a) * 1.29, z + Math.cos(a) * (HZ2 + .17), 0, 0, 0); }
    L.m.rb(0, .16, z + HZ2 + .2, .74, .56, .16, S.lk, .06); if (g) { L.g.add(new THREE.OctahedronGeometry(.2, 0), S.gem, 0, .2, z + HZ2 + .29, 0, 0, 0, 1, 1.1, .6); } if (g > 1) ex(L.m, star(.62), .2, '#ffb01c', 0, 1.05, z + HZ2 * .8, -.75, 0, 0);
    // 자물쇠: 매달린 자리가 축
    K.m.add(new THREE.TorusGeometry(.27, .085, 8, 18, PI), '#dfe6ec', 0, -.26, 0); K.m.cyl(-.27, -.32, 0, .085, .085, .2, '#dfe6ec'); K.m.cyl(.27, -.32, 0, .085, .085, .2, '#dfe6ec'); K.m.rb(0, -.7, 0, .92, .72, .4, S.lk, .12); K.p.cyl(0, -.63, .2, .12, .12, .06, '#2b1410', 'z', 14); K.p.box(0, -.8, .2, .11, .24, .06, '#2b1410'); return { B, L, K };
  }

  /* ---------- 상품: 가운데가 원점, 크기는 반지름 1 안팎 ---------- */
  const PROP = {
    coin(k) { [[-.42, 5, .1], [.46, 3, .2]].forEach(([x, n, z], j) => { for (let i = 0; i < n; i++) coinB(k.m, x + Math.sin(i * 9 + j) * .05, -.82 + i * .17, z - .2, .5, 0, 0, i); }); coinB(k.m, .3, .18, .28, .62, PI / 2 - .12, 0, .12); },
    safe(k) { k.p.rb(0, .05, 0, 1.7, 1.6, 1.3, '#3f6fb5', .16); k.m.rb(0, .05, .62, 1.4, 1.3, .16, '#c9d8e8', .07); k.p.rb(0, .05, .7, 1.16, 1.06, .1, '#2c528c', .04); for (const s of [-1, 1]) { k.p.rb(s * .55, -.82, 0, .34, .24, .9, '#24344e', .05); k.m.cyl(-.76, .05 + s * .38, .68, .08, .08, .3, '#ffc62b', 'y', 10); } k.m.add(new THREE.TorusGeometry(.32, .07, 8, 22), '#ffc62b', .05, .05, .86); for (let i = 0; i < 3; i++) k.m.add(new THREE.CylinderGeometry(.045, .045, .84, 8), '#ffc62b', .05, .05, .86, 0, 0, i * PI / 3); k.m.ball(.05, .05, .88, .12, '#ffe27a'); coinB(k.m, .72, -.62, .85, .34, PI / 2 - .25, 0, -.2); coinB(k.m, .3, -.84, .98, .32, .1, .1); },
    tick(k) { const T = (z, rz, x, c) => { const s = new THREE.Shape(), w = 1, h = .56, r = .17; s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, -r); s.absarc(w, 0, r, -PI / 2, PI / 2, true); s.lineTo(w, h); s.lineTo(-w, h); s.lineTo(-w, r); s.absarc(-w, 0, r, PI / 2, -PI / 2, true); const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelThickness: .02, bevelSize: .02, bevelSegments: 1, curveSegments: 8 }), M = new THREE.Matrix4().makeRotationZ(rz).setPosition(x, 0, z), put = (b, q, col) => b.add(q.applyMatrix4(M), col); put(k.p, g, c); if (z < .1) return; put(k.p, new THREE.BoxGeometry(1.05, .8, .04).translate(-.26, 0, .13), '#fff3d6'); put(k.m, new THREE.ExtrudeGeometry(star(.36), { depth: .08, bevelEnabled: false }).translate(-.26, 0, .14), '#ffc62b'); for (let i = 0; i < 5; i++) put(k.p, new THREE.BoxGeometry(.05, .11, .04).translate(.48, -.4 + i * .2, .13), '#fff3d6'); put(k.p, new THREE.BoxGeometry(.14, .62, .04).translate(.74, 0, .13), '#ffd21f'); }; T(-.26, .62, -.1, '#7b4dff'); T(-.05, .36, -.02, '#ff9a2e'); T(.16, .1, .04, '#ff3f86'); },
    ice(k) { k.p.ball(0, -.1, 0, .82, '#4fb8ee'); k.m.cyl(0, .74, 0, .27, .27, .24, '#dff4ff', 'y', 16); k.p.add(new THREE.TorusGeometry(.26, .055, 6, 12, PI * .6), '#8a6a4a', .26, .86, 0, 0, 0, PI * .4); ex(k.g, star(.3, .45, 6), .06, '#ffe95a', .5, 1, 0); for (let i = 0; i < 3; i++) { const a = i * PI / 3; k.p.add(new THREE.BoxGeometry(.1, 1.02, .08), '#ffffff', 0, -.1, .82, 0, 0, a); for (const s of [-1, 1]) for (const t of [-1, 1]) k.p.add(new THREE.BoxGeometry(.075, .27, .08), '#ffffff', -Math.sin(a) * s * .33 + Math.cos(a) * t * .08, -.1 + Math.cos(a) * s * .33 + Math.sin(a) * t * .08, .82, 0, 0, a - s * t * .8); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = .5 + (i % 3) * .18; k.p.add(new THREE.ConeGeometry(.2, h, 5), i % 2 ? '#d6f7ff' : '#a4e8ff', Math.cos(a) * .66, -.84 + h * .3, Math.sin(a) * .66, Math.sin(a) * .5, 0, -Math.cos(a) * .5); } },
    rush(k) { const s = [[0, -.98], [.44, -.98], [.52, -.88], [.52, .32], [.42, .56], [.2, .68], [.2, .8], [0, .8]].map(p => new THREE.Vector2(...p)); k.p.add(new THREE.LatheGeometry(s, 26), '#ec2f24'); k.m.cyl(0, .82, 0, .23, .23, .18, '#dfe8ef', 'y', 16); k.m.cyl(0, .98, 0, .1, .1, .22, '#dfe8ef', 'y', 10); k.m.rb(0, 1.08, 0, .6, .12, .16, '#ffc62b', .04); k.m.cyl(0, -.72, 0, .545, .545, .12, '#dfe8ef', 'y', 26); k.m.cyl(0, .24, 0, .545, .545, .1, '#dfe8ef', 'y', 26); for (let i = 0; i < 2; i++) ex(k.p, poly([[-.34, 0], [0, .3], [.34, 0], [.34, -.2], [0, .1], [-.34, -.2]]), .1, '#ffe23a', 0, -.42 + i * .3, .52); for (const s of [-1, 1]) { k.m.cyl(s * .62, -.3, 0, .13, .13, .9, '#aab6c2', 'y', 12); k.p.add(new THREE.ConeGeometry(.13, .3, 12), '#ffb21e', s * .62, .3, 0); k.g.add(new THREE.ConeGeometry(.12, .42, 10), '#ff9a2e', s * .62, -.96, 0, PI, 0, 0); k.g.add(new THREE.ConeGeometry(.06, .26, 8), '#fff6b0', s * .62, -.88, .04, PI, 0, 0); } },
    heal(k) { const R = -.5, n = 5; for (let i = 0; i < n; i++) { const r0 = .06 + i * .1, y = -1 + i * .23; k.p.add(new THREE.CylinderGeometry(r0 + .1, r0, .23, 22), i % 2 ? '#fff3d6' : '#ff3f63', -Math.sin(R) * y * 1 - .05, Math.cos(R) * y, 0, 0, 0, R); } const d = .17; k.m.add(new THREE.TorusGeometry(.56, .06, 8, 24).rotateX(PI / 2), '#ffc62b', Math.sin(-R) * d - .05, Math.cos(R) * d, 0, 0, 0, R); ex(k.p, heart(.46), .34, '#ff2f57', .42, .62, .12, 0, 0, -.2, .1); const C = ['#ffd21f', '#4fd0ff', '#7dea8c', '#ff8ac0', '#b48cff']; for (let i = 0; i < 13; i++) { const a = .35 + i / 12 * 1.9 - .55, r = .78 + (i * 7 % 5) * .1; k.p.add(new THREE.BoxGeometry(.17, .1, .035), C[i % 5], .05 + Math.cos(a) * r, .2 + Math.sin(a) * r, Math.sin(i * 5) * .4, i, i * 2, i * 3); } },
    up(k) { k.p.rb(0, -.45, 0, 1.8, .86, .95, '#e23a2e', .1); k.p.rb(0, .06, 0, 1.88, .24, 1.03, '#b92419', .07); for (const s of [-1, 1]) { k.m.rb(s * .5, -.08, .52, .24, .36, .1, '#ffc62b', .04); k.m.cyl(s * .46, .3, 0, .06, .06, .36, '#c9d3dc', 'y', 10); } k.m.cyl(0, .48, 0, .085, .085, 1.06, '#c9d3dc', 'x', 12); const w = new THREE.Shape(); w.moveTo(-.12, -.75); w.lineTo(.12, -.75); w.lineTo(.12, .34); w.lineTo(.34, .52); w.lineTo(.34, .92); w.lineTo(.14, .98); w.lineTo(.14, .68); w.lineTo(-.14, .68); w.lineTo(-.14, .98); w.lineTo(-.34, .92); w.lineTo(-.34, .52); w.lineTo(-.12, .34); ex(k.m, w, .17, '#e6eef5', .52, .42, -.3, 0, 0, -.42, .04); ex(k.p, poly([[0, .42], [.4, 0], [.17, 0], [.17, -.36], [-.17, -.36], [-.17, 0], [-.4, 0]]), .16, '#8dff72', 0, -.5, .54); },
    ult(k) { k.p.cyl(0, -.1, 0, .6, .6, 1.5, '#23283a', 'y', 28); k.m.cyl(0, .66, 0, .64, .62, .22, '#ffc62b', 'y', 28); k.m.cyl(0, -.86, 0, .62, .64, .22, '#ffc62b', 'y', 28); k.m.cyl(0, .86, 0, .24, .24, .22, '#e6eef5', 'y', 18); k.g.cyl(0, .46, 0, .625, .625, .1, '#ff4a24', 'y', 28); k.g.cyl(0, -.66, 0, .625, .625, .1, '#ff4a24', 'y', 28); ex(k.g, bolt(.62), .1, '#ffe23a', 0, -.1, .66); ex(k.p, bolt(.74), .1, '#ff5a1e', 0, -.1, .6); for (const s of [-1, 1]) ex(k.g, bolt(.3), .06, '#ffd21f', s * .92, .25 + s * .2, 0, 0, 0, -s * .35); }
  };

  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const radial = (g, x, y, r, L) => { const a = g.createRadialGradient(x, y, 0, x, y, r); L.forEach(([o, c]) => a.addColorStop(o, c)); g.fillStyle = a; };

  function run(grade, offers, cb) {
    grade = clamp(grade | 0, 0, 2); const S = ST[grade], own = new Set(), keep = o => (own.add(o), o), row = q('.chR'), low = World.low; let s = null, st = 'drop', over = false, chosen = -1, wd = 0, safety = 0, readyAt = 0, lastPress = 0, pressOk = false;
    const me = { get st() { return st; }, get s() { return s; }, press, tap, choose, finish };
    e.className = 'modal g' + grade; e.style.setProperty('--li', S.li); put(''); q('.chT').hidden = false; pips(0);
    row.innerHTML = offers.map((o, i) => `<button type="button" data-i="${i}" style="--c:${KC[o.key] || S.li};--i:${i}" disabled><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${(IC[o.key] || IC.card)}"/></svg></span><span class="tx"><b>${o.name}</b><small>${o.text}</small></span></button>`).join(''); const btn = [...row.children];
    function put(t) { const h = q('.chH'); if (h.textContent !== t) { h.textContent = t; h.classList.remove('in'); void h.offsetWidth; if (t) h.classList.add('in'); } }
    function pips(n) { [...q('.chP').children].forEach((p, i) => p.classList.toggle('on', i < n)); }
    // 끝: 정리하고 보상을 한 번만 넘긴다
    function finish(i) { if (over) return; over = true; clearInterval(wd); clearTimeout(safety); if (cur === me) cur = null; if (s && !s.dead) s.close(); own.forEach(o => { try { o.dispose(); } catch (x) { /* 이미 정리됨 */ } }); e.hidden = true; e.className = 'modal'; row.innerHTML = ''; cb(i < 0 ? 0 : i); }
    const arm = () => { st = 'pick'; readyAt = performance.now(); q('.chT').hidden = true; e.classList.add('pick'); btn.forEach(b => b.disabled = false); put(KE('하나만 고르자', 'Pick just one')); if (document.activeElement === q('.chT') || document.activeElement === document.body) btn[0].focus({ preventScroll: true }); };
    function flat() { if (over || e.classList.contains('flat')) return; if (s && !s.dead) s.close(); s = null; if (chosen >= 0) return finish(chosen); e.classList.add('flat'); arm(); readyAt = 0; }
    // 상자를 두드리던 손이 그대로 상품을 고르지 않게, 상품이 자리 잡은 뒤 잠깐 손을 뗀 다음부터 받는다
    function press() { const n = performance.now(); if (st === 'pick') { pressOk = n - lastPress > 260 && n - readyAt > 120 || n - readyAt > 3000; lastPress = n; return; } lastPress = n; tap(); }

    let S3 = null; // 3D 쪽에서 채워 주는 동작
    function tap() { if (over) return; if (S3 && (st === 'drop' || st === 'tap')) S3.tap(); }
    function choose(i, sure) { if (over || st !== 'pick' || !btn[i] || !(sure || pressOk || e.classList.contains('flat'))) return; st = 'done'; chosen = i; btn.forEach((b, j) => { b.disabled = true; b.classList.add(j === i ? 'yes' : 'no'); }); put(offers[i].name); Snd.slap(); buzz([12, 30, 40]); if (!S3 || !s || s.dead) return finish(i); safety = setTimeout(() => finish(i), 2200); S3.choose(i); }

    let seen = -1, still = 0; wd = setInterval(() => { if (over) return; if (e.hidden) return finish(chosen); if (!s) return; if (s.dead) return flat(); if (document.hidden) { still = 0; return; } if (s.t === seen) { if (++still > 5) flat(); } else { still = 0; seen = s.t; } }, 500); // 다른 화면이 끼어들거나 그림이 멈춰도 보상은 남긴다
    try { S3 = stage(); } catch (x) { console.warn('Chest', x); flat(); }
    return me;

    /* ---------- 3D 무대 ---------- */
    function stage() {
      const cs = { x: 0, D: 1, ly: 0, el: .3 }, ct = { ...cs }; let phase = 0, side = false, H = 10, W = 5, first = true;
      const frame = () => { // 화면 비율에 맞춰 거리와 상자 자리를 정한다. 0 두드리기, 1 고르기
        const w = s.w || 1, h = s.h || 1, a = w / h; side = h < 560 && a > 1.2; const D0 = Math.max(6.5 / (2 * TAN * a), (side ? 8.2 : 9.2) / (2 * TAN)), m = phase ? side ? 1.3 : a > .8 ? 1.42 : 1.17 : 1; ct.D = D0 * m; H = 2 * ct.D * TAN; W = H * a; ct.el = phase ? .3 : .34; ct.ly = 1.7 + ((phase ? side ? .6 : a > .8 ? .79 : .815 : .6) - .5) * H; ct.x = phase && side ? W * .352 : 0; if (first) Object.assign(cs, ct);
        btn.forEach((b, i) => { const c = b.firstElementChild; P[i] && Object.assign(P[i], { px: row.offsetLeft + b.offsetLeft + c.offsetLeft + c.offsetWidth / 2, py: row.offsetTop + b.offsetTop + c.offsetTop + c.offsetHeight / 2, ps: Math.min(c.offsetWidth, c.offsetHeight) }); });
      };
      const P = []; s = Stage3D.open(q('.chS'), { fov: 32, update, resize() { if (s && P.length) frame(); } }); const { scene } = s; s.key.intensity = 1.25;
      const std = (metalness, roughness, envMapIntensity) => keep(new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness, envMapIntensity })), MP = std(.05, .42, .75), MM = std(.62, .27, 1.25), dim = MP.color.setScalar(.8), MG = keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      const mesh = k => { const g = new THREE.Group(); for (const [n, m] of [['p', MP], ['m', MM], ['g', MG]]) if (k[n].p.length) { const o = new THREE.Mesh(keep(k[n].geo()), m); g.add(n === 'g' ? o : inked(o)); } return g; };
      const add = (geo, mat, par = scene) => { const m = new THREE.Mesh(keep(geo), keep(mat)); par.add(m); return m; }, basic = (map, col = '#fff', o = {}) => new THREE.MeshBasicMaterial({ map: map && keep(map), color: col, transparent: true, depthWrite: false, toneMapped: false, ...o }), ADD = { blending: THREE.AdditiveBlending };
      // 도로 한 조각: 가장자리가 어둠으로 사라진다
      const road = add(new THREE.PlaneGeometry(30, 30).rotateX(-PI / 2), basic(canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#3a3f52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() < .5 ? '#0000001c' : '#ffffff14'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.save(); g.translate(w / 2, h / 2); g.rotate(-.42); g.fillStyle = '#f4b92a'; g.fillRect(-150, -h, 9, h * 2); g.fillRect(-132, -h, 9, h * 2); g.fillStyle = '#eef1f6'; for (let y = -900; y < 900; y += 150) g.fillRect(140, y, 13, 84); g.restore(); g.globalCompositeOperation = 'destination-in'; radial(g, w / 2, h / 2, w / 2, [[0, '#000'], [.3, '#000d'], [.62, '#0005'], [1, '#0000']]); g.fillRect(0, 0, w, h); }), '#8f95ad')); road.renderOrder = -3;
      const soft = canvas(128, 128, g => { radial(g, 64, 64, 64, [[0, '#ffff'], [.35, '#fff9'], [.7, '#fff2'], [1, '#fff0']]); g.fillRect(0, 0, 128, 128); });
      const shadow = add(new THREE.PlaneGeometry(7.4, 5.6).rotateX(-PI / 2), basic(soft, '#05040c')); shadow.position.y = .015; shadow.renderOrder = -2; const pool = add(new THREE.PlaneGeometry(17, 14).rotateX(-PI / 2), basic(null, S.li, { ...ADD, map: FM.glow() })); pool.position.y = .02; pool.renderOrder = -1; pool.material.opacity = 0;
      // 상자
      const parts = chestParts(grade), box = new THREE.Group(), lid = mesh(parts.L), lock = mesh(parts.K); box.add(mesh(parts.B), lid, lock); lid.position.set(0, BY + .06, -HZ2); lock.position.set(0, BY + .02, HZ2 + .42); scene.add(box); box.rotation.y = -.42;
      const inner = add(new THREE.PlaneGeometry(3.6, 2.3).rotateX(-PI / 2), basic(null, S.l2, { ...ADD, map: FM.glow() }), box); inner.position.y = BY - .02; inner.material.opacity = 0; const lamp = new THREE.PointLight(S.li, 0, 16, 1.6); lamp.position.set(0, 2.7, .3); box.add(lamp);
      // 틈으로 새는 빛: 상자 둘레를 따라 밖으로 퍼지는 띠
      const leak = add((() => { const g = new THREE.BufferGeometry(), p = [], u = [], ix = [], n = 72; for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), d = Math.sin(a), m = 1 / Math.max(Math.abs(c), Math.abs(d)), x = c * m, z = d * m; p.push(x * HX * .98, 0, z * HZ2 * .98, x * HX + c * 2.3, 2.5, z * HZ2 + d * 1.5); u.push(i / n, 0, i / n, 1); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })(), FM.pillar(S.li, { op: 0 }), box); leak.position.y = BY + .04; leak.renderOrder = 3;
      const pillar = add(new THREE.CylinderGeometry(3.3, 1.5, 15, 40, 1, true), FM.pillar(['#ffb54a', '#5accff', '#ffa62a'][grade], { op: 0 }), scene); pillar.position.y = 9.1; pillar.scale.z = .8; pillar.renderOrder = 4;
      const rays = add(new THREE.PlaneGeometry(22, 22), FM.rays(['#ff8a1e', '#2f8fff', '#ff5a2e'][grade], { op: 0 })); rays.position.set(0, 2.6, -2.4); rays.material.opacity = 0; rays.renderOrder = -1;
      // 코인 분수
      const D = new THREE.Object3D(), DN = low ? 9 : 16;
      const cb0 = new Build(); coinB(cb0, 0, 0, 0, 1, 0, 0, 0, 14); const CN = Math.round(S.n * (low || reduce ? .55 : 1)), coins = [], pile = new THREE.InstancedMesh(keep(cb0.geo()), MM, CN); pile.frustumCulled = false; pile.count = 0; scene.add(pile);
      // 상품 셋
      offers.forEach((o, i) => { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); let m; try { if (o.key === 'card') { m = Card3D.make(o.v); m.scale.setScalar(.56); } else { const k = kit(); (PROP[o.key] || PROP.coin)(k); m = mesh(k); } } catch (x) { console.warn(x); const k = kit(); PROP.coin(k); m = mesh(k); } body.add(m); const halo = add(new THREE.PlaneGeometry(4.2, 4.2), basic(null, KC[o.key] || S.li, { ...ADD, map: FM.glow(), opacity: .4 }), g); halo.position.z = -1.6; halo.renderOrder = -1; g.visible = false; scene.add(g); P.push({ g, body, m, halo, k: 0, z: 0, a: 0, off: 0, px: 0, py: 0, ps: 80, card: o.key === 'card' }); });
      frame(); first = false; Stage3D.ren.compile(scene, s.cam);

      const qc = new THREE.PerspectiveCamera(32, 1, .1, 200), v = new V3(), fw = new V3(), A = new V3(), slot = (x, y, dp, out) => { out.set(x / s.w * 2 - 1, 1 - y / s.h * 2, .5).unproject(qc).sub(qc.position).normalize(); return out.multiplyScalar(dp / out.dot(fw)).add(qc.position); };
      const sp = (k, c) => ({ x: 0, v: 0, to: 0, k, c, step(d) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * d; this.x += this.v * d; } }), rz = sp(420, 13), rx = sp(420, 13), sq = sp(520, 15), hop = { y: 0, v: 0 }, ld = sp(300, 14), lk = sp(260, 5); let alt = 40, lvl = 0, glow = 0, glowT = 0, n = 0, buf = 0, gap = 0, idle = 0, rattle = 0, pk = 0, pt = 0, ray = 0, push = 0, lf = null, spawn = 0;
      const puff = (c, r, v0) => { for (let i = 0; i < c; i++) { const a = (i + Math.random() * .6) / c * TAU; s.fx.emit('smoke', Math.cos(a) * r * 1.25, .3, Math.sin(a) * r, Math.cos(a) * v0 * 1.7, rnd(.5, 1.8), Math.sin(a) * v0 * 1.7, 0, rnd(.7, 1), rnd(.24, .36), '#b3a9bf', 1.9); } }; // 바닥을 훑는 먼지
      const P0 = new V3(0, 2.1, .2), up = () => new V3(0, BY + .3, HZ2 * .6).applyAxisAngle(new V3(0, 1, 0), box.rotation.y);

      // 1. 쿵 떨어진다
      const top = 11; alt = top; Snd.cast(0); s.tween(.4, k => { if (st === 'drop') alt = top * (1 - k); }, k => k * k).then(() => { alt = 0; sq.v = -9; rz.v = 2.2; ld.v = -5; lk.v = 9; s.shake(1 + grade * .15); puff(DN, 2.1, 6.5); s.burst(new V3(0, .3, 1.6), { n: 14, color: ['#ffdf9a', S.li], v: 6, up: 5, d: .6, size: .13, kind: 'spark' }); Snd.boom(1.1 + grade * .4); Snd.slap(); buzz(45); st = 'tap'; lvl = .16; glowT = .3; put(CHEST[grade].name); q('.chP').classList.add('in'); });
      // 2. 두드릴수록 세게
      function jolt() { n++; gap = .13; idle = 0; lvl = .3 + n * .25; glowT = .34 + n * .28; rattle = .3; const d = n % 2 ? 1 : -1; rz.v += d * (2.6 + n * 1.5); rx.v -= 1.4 + n * .8; sq.v -= 5 + n * 1.6; hop.v = 2.6 + n * 1.3; ld.v -= 3 + n * 2.6; lk.v += d * (9 + n * 5); push += .045; s.shake(.42 + n * .2); s.burst(up(), { n: 10 + n * 9, color: [S.li, S.l2, '#ffffff'], v: 5 + n * 1.6, up: 4, d: .7, size: .14 }); puff(5, 2.1, 3); Snd.slap(); Snd.reel(n * 2); Snd.hit(); buzz(14 + n * 12); pips(n); put(['', KE('한 번 더', 'One more'), KE('열린다!', `It's opening!`), ''][n] || ''); if (n === 2) Snd.charge(); if (n >= 3) fling(); }
      function tapS() { if (st === 'drop' || gap > 0) { buf = Math.min(3 - n, buf + 1); idle = 0; } else jolt(); }
      // 3. 웅크렸다가 터진다
      async function fling() {
        st = 'open'; q('.chP').classList.remove('in'); put(''); await s.wait(.1); sq.to = -.2; glowT = 1.35; lvl = 1.2; rattle = .3; await s.wait(.17);
        s.stop(reduce ? 0 : .05); sq.to = 0; sq.v = 12; hop.v = 7; ld.k = 95; ld.c = 7; ld.to = -1.92; ld.v = -20; lvl = 0; rattle = 0; lf = { v: new V3(2.6, 9, 7), r: new V3(9, 5, 7) }; scene.attach(lock); s.shake(1.1 + grade * .2); push = -.05; pt = 1; phase = 1; frame(); spawn = CN; puff(DN, 2, 5); if (!reduce) { const f = q('.chF'); f.classList.remove('fl'); void f.offsetWidth; f.classList.add('fl'); }
        s.burst(P0, { n: 60 + grade * 30, color: [S.li, S.l2, '#ffffff', S.gem], v: 9, up: 13, g: 13, d: 1.3, size: .2 }); Snd.boom(1); Snd.summon(1 + grade); Snd.coin(); buzz([50, 30, 80 + grade * 40]); for (let i = 1; i < 5; i++) s.wait(i * .1).then(() => Snd.coin());
        await s.wait(.16); await Promise.all(P.map(async (p, i) => { await s.wait([.09, 0, .18][i] || 0); p.g.visible = true; Snd.combo(i * 2 + 2); await s.tween(.58, k => p.k = k, Ease.lin); btn[i].classList.add('in'); buzz(8); })); if (st === 'open') arm();
      }
      // 4. 고른 것은 다가오고 나머지는 물러난다 → 빛으로 빨려 들어간다
      async function pickS(i) {
        const p = P[i]; p.off = 0; pt = .35; P.forEach((o, j) => { if (j !== i) s.tween(.24, k => o.a = k, Ease.in); }); Snd.flip(); s.burst(p.g.position, { n: 26, color: [KC[offers[i].key] || S.li, '#ffffff'], v: 3.4, up: 1, g: 2, d: .7, size: .08 });
        await s.tween(.36, k => p.z = k, Ease.back); await s.wait(.2); Snd.evolve(1); await s.tween(.2, k => p.a = k, Ease.in); s.shake(.35); s.burst(p.g.position, { n: 44, color: [KC[offers[i].key] || S.li, '#ffffff', S.l2], v: 6, up: 1, g: 3, d: .55, size: .1 }); buzz(35); e.classList.add('bye'); await s.wait(.2); finish(i);
      }

      function update(dt, t) {
        const d = Math.min(dt, .034), ease = 1 - Math.exp(-d * (phase ? 7 : 9)); push *= Math.exp(-d * (st === 'open' || phase ? 5 : .4)); for (const k in cs) cs[k] += (ct[k] - cs[k]) * ease;
        const DD = cs.D * (1 - push - glow * .02); s.look.set(cs.x, cs.ly, 0); s.base.set(cs.x, cs.ly + Math.sin(cs.el) * DD, Math.cos(cs.el) * DD); qc.aspect = s.w / s.h; qc.position.copy(s.base); qc.lookAt(s.look); qc.updateProjectionMatrix(); qc.updateMatrixWorld(); qc.getWorldDirection(fw);
        if (gap > 0) gap -= d; if (st === 'tap') { if (buf && gap <= 0) { buf--; jolt(); } else if (n < 3 && (idle += d) > 1.2) jolt(); if (st === 'tap' && n === 0 && idle > .5) put(KE('두드려서 열자', 'Tap to open')); }
        // 흔들림: 빛이 셀수록 자주 덜컹
        if (st === 'tap' && !reduce) { rattle -= d; if (rattle < -.42 + lvl * .3) rattle = .22; if (rattle > 0) { rz.v += rnd(-1, 1) * 26 * lvl * d * 6; ld.v -= Math.random() * 34 * lvl * d * 4; lk.v += rnd(-1, 1) * 150 * lvl * d; } }
        for (let i = 0; i < 2; i++) for (const o of [rz, rx, sq, ld, lk]) o.step(d / 2); if (st === 'tap' && ld.x < -.2) { ld.x = -.2; ld.v *= -.4; } if (ld.x > 0) { ld.x = 0; ld.v *= -.3; } if (st === 'tap') ld.to = -.045 * n - .02; hop.v -= 26 * d; hop.y = Math.max(0, hop.y + hop.v * d); if (!hop.y && hop.v < 0) hop.v = 0;
        const q1 = clamp(sq.x, -.3, .3), y = alt + hop.y; box.position.y = y; box.rotation.z = clamp(rz.x, -.2, .2); box.rotation.x = clamp(rx.x, -.2, .2); box.scale.set(1 - q1 * .45, 1 + q1, 1 - q1 * .45); lid.rotation.x = Math.max(-2.3, ld.x); if (lf) { lf.v.y -= 24 * d; lock.position.addScaledVector(lf.v, d); lock.rotation.x += lf.r.x * d; lock.rotation.y += lf.r.y * d; if (lock.position.y < .3 && lf.v.y < 0) { lf.v.y *= -.4; lf.v.x *= .6; lf.v.z *= .4; lf.r.multiplyScalar(.45); lock.position.y = .3; } } else lock.rotation.z = clamp(lk.x, -.9, .9);
        const near = clamp(1 - y / 10, 0, 1); shadow.scale.setScalar(.55 + near * .45); shadow.material.opacity = near * near * .92;
        glow += (glowT - glow) * (1 - Math.exp(-d * 12)); pk += (pt - pk) * (1 - Math.exp(-d * (pt > pk ? 9 : 5))); const fl = .92 + Math.sin(t * 23) * .05 + Math.sin(t * 37) * .03, sh = phase ? 0 : 1;
        leak.material.uniforms.k.value = glow * fl * sh * 1.5; leak.scale.set(1 + glow * .12, 1, 1 + glow * .16); inner.material.opacity = Math.min(1, glow) * (phase ? .42 : .95); lamp.intensity = (glow * .9 + pk * 2.4) * fl; pool.material.opacity = (glow * .26 + pk * .3) * fl; pillar.material.uniforms.k.value = pk * 1.05 * fl; pillar.scale.x = .55 + pk * .45; rays.material.opacity = Math.max(pk * .42, glow * .1) * fl; rays.quaternion.copy(qc.quaternion); rays.rotateZ(t * .16);
        // 코인 분수: 튀고 굴러 도로에 눕는다
        if (spawn > 0 && dt) { const m = Math.min(spawn, Math.ceil(CN * d / .45)); spawn -= m; for (let i = 0; i < m; i++) { const a = rnd(TAU), r = rnd(.6, 3.4); coins.push({ x: Math.cos(a) * .8, y: 2.1, z: Math.sin(a) * .5, vx: Math.cos(a) * r, vy: rnd(9, 15.5), vz: Math.sin(a) * r * .8 + .5, a: rnd(6), b: rnd(6), w: rnd(6, 14), s: rnd(.2, .3) }); } }
        for (let i = 0; i < coins.length; i++) { const o = coins[i]; if (!o.on) { o.vy -= 25 * d; o.x += o.vx * d; o.y += o.vy * d; o.z += o.vz * d; o.a += o.w * d; if (o.y < .06 && o.vy < 0) { o.y = .06; if (o.vy > -3.5) { o.on = 1; o.a = 0; } else { o.vy *= -.36; o.vx *= .62; o.vz *= .62; o.w *= .6; } } } D.position.set(o.x, o.y, o.z); D.rotation.set(o.a, o.b, 0, 'YXZ'); D.scale.setScalar(o.s); D.updateMatrix(); pile.setMatrixAt(i, D.matrix); } pile.count = coins.length; if (coins.length) pile.instanceMatrix.needsUpdate = true;
        // 상품: 상자 속에서 솟아 자기 버튼 위로
        const dp = cs.D * .6, wpp = 2 * dp * TAN / s.h; P.forEach((p, i) => { if (!p.g.visible) return; const k = p.k, m = Ease.out(k); slot(lerp(p.px, s.w * (side ? .62 : .5), p.z), lerp(p.py, s.h * (side ? .46 : .4), p.z) + Math.sin(t * 2.1 + i * 1.9) * p.ps * .025, dp, v); A.copy(P0); p.g.position.lerpVectors(A, v, m); p.g.position.y += Math.sin(k * PI) * 1.1; p.g.quaternion.copy(qc.quaternion);
          const big = 1 + p.z * (side ? .75 : 1.05), sc = p.ps * wpp / 2.080 * Math.max(.001, Ease.back(Math.min(1, k * 1.15))) * big * Math.max(.001, 1 - p.a); p.g.scale.setScalar(sc); p.body.rotation.set(p.card ? .04 : .16, Math.sin(t * 1.25 + i * 1.7) * (p.card ? .34 : .5) + (1 - m) * TAU + (p.z ? Ease.io(clamp(p.z, 0, 1)) * TAU : 0), Math.sin(t * 1.7 + i) * .05); p.halo.material.opacity = (.34 + p.z * .3) * Math.min(1, k * 2); if (p.card && p.m.userData.tick) p.m.userData.tick(t, dt); });
      }
      return { tap: tapS, choose: pickS };
    }
  }
  function open(grade, offers, cb) { dom(); if (cur) cur.finish(-1); modal('chest'); cur = null; const r = run(grade, offers, cb); if (!e.hidden) cur = r; }
  return { open, get cur() { return cur; } };
})();
