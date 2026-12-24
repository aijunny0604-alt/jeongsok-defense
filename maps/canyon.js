'use strict';
/* 협곡 고가: 붉은 벼랑을 세 층으로 오르며 깊은 골짜기를 두 다리로 오간다. 규칙과 도우미는 MAP_GUIDE.md */
addMap(() => {
  const { PI, C3, boatB } = MapKit;
  const z1 = x => 29.25 - x * .097, z2 = x => 6.25 - x * .069, z3 = x => -14.75 - x * .069; // 세 층의 길 가운데. 땅 식과 SPOT 은 좌우를 뒤집기 전 좌표로 적고, 쓸 때 x 부호를 바꾼다(산골과 겹쳐 보이지 않게)
  const Y1 = 11.2, Y2 = 19.8, Y3 = 27.8, FZ = -6.6, UZ = -28, UY = 22.6, TY = 40, cx = z => Math.sin(z * .11 + .5) * 1.5, mx = z => -cx(z); // FZ·UZ 아래·위 폭포, UY 윗물, cx 강 가운데
  // [x, z, 높이] 봉우리와 선반 위의 무기 자리. 적은 차례대로 열린다
  const SPOT = [[-8.6, 40, 12.5], [8.6, 38.4, 9], [-12.4, 18.4, 13.2], [8.6, 17, 15], [-.6, 40.8, 9], [12.4, -4.6, 22.5], [-6.7, -4.2, 23], [-13.5, -24.4, 31], [8.3, -25.4, 31], [19.6, 34.8, 12], [-17.8, 22.6, 17], [18.8, -1, 21], [26, 9, 20.3], [14.4, 37.4, 7.2], [-18.8, 13.4, 19], [22.6, -11.4, 29], [-7.8, -25.4, 28.8], [24.4, 29, 17], [-27, 35, 11.8], [-23.4, 28.4, 13], [17.2, -7, 25.5], [-9.4, 45.6, 10], [25, 35, 12.6], [-19, -20, 28.4]];
  const COL = ['#cf5b3a', '#b04432', '#e88a55', '#c04f38', '#f0aa74', '#963a34'];
  return {
    key: 'canyon', name: '협곡 고가', desc: '붉은 벼랑을 감아 오르는 아찔한 길', twist: '봉우리에서 내려다보고 쏜다', good: '협곡이 뚫렸다. 메아리마저 시원하게 달려간다', tone: ['#e2744a', '#f6bd84', '#35b3c9'], hp: 1.17, ease: .8, bhp: .88, relief: true,
    way: [[18, 49], [18, 31, 9.5], [-18, 27.5, 9.5], [-18, 5, 9.5], [18, 7.5, 9.5], [18, -13.5, 9.5], [-18, -16, 9.5], [-18, -47]],
    prof: [[[18, 49], 8], [[9, 30], 11.4], [[-9, 28.4], 12], [[-9, 6], 20.2], [[9, 6.9], 20.8], [[9, -14], 28.2], [[-9, -15.4], 28.6], [[-18, -44], 31]], smooth: 4, fill: 5, cut: 5,
    bridges: [{ type: 'truss', over: true, from: [11, 30.3], to: [-11, 28.3], gap: 10, col: { truss: '#1f8fa3', pier: '#e8d3b8', girder: '#19697a' } }, { type: 'arch', fall: 'front', from: [-12, 5.6], to: [12, 7.2], col: { arch: '#fff4e0', pier: '#f7e4cb', girder: '#d9b99a' } }, { type: 'beam', from: [8.6, -14.1], to: [-8.6, -15.4], gap: 20 }],
    bridgeCol: { deck: '#a08c88', edge: '#fbe9cf', girder: '#d9b99a', pier: '#f3dcc0', foot: '#b98a70' }, water: { y: 0, deep: '#1f94ac', mid: '#38bccb', shallow: '#92e6dc' }, cells: { list: SPOT.map(([x, z, y]) => [-x, z, y, { pier: true }]) }, open: [12, 19],
    env: { sky: '#ffdcae', fog: '#ffd3a6', hs: '#fff1de', hg: '#c98a86', sun: '#fff0cc', sp: [-40, 60, 34] }, pad: { base: '#8a5a4c', top: '#f0d3a8', a: '#ffc62b', b: '#5a3338', under: '#7a4a40', leg: '#b94a34', foot: '#9c3f35', walk: '#c98f55' }, road: { base: '#5d5a68', wall: '#efd9ba', top: '#ffb52e', rail: '#f4ead8', post: '#a5705a' }, gate: { name: '붉은바위 터널', bg: '#8f3b30', col: '#e59a68', arch: '#a84a36', light: '#ffd98a' }, signs: [[-24, '1차로는 추월차로', '추월 후 2차로로'], [-6, '협곡 바람 조심', '1차로 비우기']],
    strata: { cols: COL, h: 1.25, from: .26, wave: .8 },
    height(x, z, q, K) {
      x = -x;
      const n = K.noise(x * .33 + 7, z * .12) * 1.8 + K.noise(x * .9, z * .3 + 5) * .7, f = K.fbm(x * .06 + 3, z * .06, 3), T = e => sstep(-.45, .45, e - z);
      let h = lerp(7.4, 2.4 + f * 3, sstep(-13, -11, x + n)); h = lerp(h, Y1 - .5 + f * .8, T(z1(x) + 7 + n)); h = lerp(h, Y2 - .5 + f * .8, T(z2(x) + 7 + n)); h = lerp(h, Y3 - .4 + f * .8, T(z3(x) + 7 + n)); h = lerp(h, 34, T(-24.5 - n)); h = lerp(h, TY - .5, T(-27.4 - n * .5));
      const a = Math.abs(x); if (a > 26) h += K.terrace(sstep(26, 46, a) * (8 + f * 20) + 1.4, 4) * sstep(26, 27.5, a + n * .6 - .8) * (z > 34 ? sstep(60, 34, z) * .6 + .2 : 1);
      const c = Math.abs(x - cx(z)) + (K.noise(x * .5, z * .22) - .5) * 1.6; // 골짜기: 아래 폭포 앞은 깊고, 뒤는 얕은 윗물
      if (z > FZ) h = lerp(h, -6, K.gorge(c, 9.2 + sstep(-2, 4, z) * 2 + sstep(36, 54, z) * 3, 1.5) * sstep(FZ, FZ + .6, z)); else h = lerp(h, z < UZ ? TY - 1 : UY - .9, K.gorge(c, z < UZ ? 4 : 5.2, 1));
      for (const s of SPOT) { const e = Math.hypot(x - s[0], z - s[1]); if (e < 5) h = lerp(h, s[2] - .55, 1 - sstep(2.7, 3.5 + K.noise(x * .8, z * .8) * .7, e)); }
      return K.hill(h, q, 10, 6, 10, 15);
    },
    paint(P, K) { const a = P('#f9cd92'), b = P('#f0ae72'), g = P('#a3b45a'), s = P('#ffe0ae'); return (C, x, y, z, f, st, q) => C.copy(a).lerp(b, sstep(.42, .56, f)).lerp(g, sstep(.5, .58, K.fbm(x * .11 + 20, z * .11)) * .75 * sstep(7.4, 9, q.d)).lerp(s, sstep(3.4, 1, y)); },
    props(K) {
      const { R } = K, H = K.height, b = new Build(), pick = () => COL[Math.floor(R() * 6)];
      /* 물 */
      K.fall(mx(FZ) + .2, FZ + .5, 9, UY, 0, 0, { speed: 1.1 }); K.stream([[mx(UZ), UY, UZ + 1, 9], [mx(-22), UY, -22, 9.6], [mx(-15), UY, -15, 9.6], [mx(-10), UY, -10, 9.4], [mx(FZ) + .2, UY + .06, FZ, 9]], { speed: .5 });
      K.fall(mx(UZ), UZ + .4, 6.4, TY - .3, UY, 0, { speed: 1.2 }); K.stream([[mx(-60), TY - .3, -60, 6], [mx(-44), TY - .3, -44, 6], [mx(UZ), TY - .3, UZ, 6.4]], { speed: .5 });
      /* 바위 문: 길을 덮은 붉은 바위. 층층이 쌓은 덩이로 만든다 */
      const gw = 107, p = roadAt(gw), ga = -Math.atan2(p.dz, p.dx), G = (u, v) => [p.x + p.dx * u + p.dz * v, p.z + p.dz * u - p.dx * v], rock = (u, v, y, l, h, d, c, n = 7) => { const q = G(u, v), g = new C3.CylinderGeometry(.46, .5, 1, n), a = g.attributes.position; b.add(g, c, q[0], p.y + y, q[1], (R() - .5) * .07, ga + R() * .5 - .25, (R() - .5) * .07, l, h, d); g.dispose(); };
      for (let i = 0; i < 6; i++) { rock(0, 8.1 - Math.max(0, i - 3) * .25, -1 + i * 1.15, 3.6 + R() * .8, 1.25, 2.1 + Math.max(0, i - 2) * .5, COL[i]); rock(0, -9.3 + Math.max(0, i - 3) * .3, -1 + i * 1.15, 4.6 + R() * .8, 1.25, 4.6 + R() * .7, COL[i]); }
      [[-7.6, 1.6], [-3.6, .5], [.4, .1], [4, .5], [6.9, 1.2]].forEach(([v, k], i) => { rock(0, v, 6.2 - k * .2, 3.2 + R() * .5, 1.5, 5, COL[1]); rock(.1, v, 7.2 - k * .1 + (i % 2) * .15, 3.3 + R() * .5, 1, 5, COL[2 + i % 2 * 2]); }); rock(-.2, -6.2, 8.2, 2.9, 1.1, 5.4, COL[0]); rock(-.2, -6.4, 9.1, 2.5, .8, 4.6, COL[4]); rock(0, 3, 8, 2.4, .7, 4, COL[4]);
      /* 흔들다리: 양쪽 벼랑에서 가운데 봉우리로 */
      const rope = (A, B) => { const n = Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) / .62), a = -Math.atan2(B[2] - A[2], B[0] - A[0]), at = k => [lerp(A[0], B[0], k), lerp(A[1], B[1], k) - Math.sin(k * PI) * 2.2, lerp(A[2], B[2], k)]; let pv = null; for (let i = 0; i <= n; i++) { const v = at(i / n); b.box(v[0], v[1], v[2], .44, .16, 1.7, i % 3 ? '#b9783f' : '#d99a58', 0, a, 0); if (pv) for (const s of [-.85, .85]) for (const y of [.08, 1.1]) { const dx = v[0] - pv[0], dy = v[1] - pv[1], dz = v[2] - pv[2], L = Math.hypot(dx, dy, dz), X = Math.sin(a) * s, Z = Math.cos(a) * s; b.box((v[0] + pv[0]) / 2 + X, (v[1] + pv[1]) / 2 + y, (v[2] + pv[2]) / 2 + Z, L + .05, .13, .13, '#fff0cf', 0, a, Math.asin(dy / L)); } pv = v; } for (const E of [A, B]) for (const s of [-.95, .95]) b.cyl(E[0] + Math.sin(a) * s, E[1] + .5, E[2] + Math.cos(a) * s, .16, .13, 2, '#7a4a2c', 'y', 6); };
      rope([9.8, 13, 18.1], [-6.2, 14.7, 17.1]);
      /* 광산 수레 길 */
      const my = H(-17, 46.5) + 1.2; for (let x = 10; x < 34; x += .9) b.box(-x, my, 46.5, .34, .14, 2, '#8a5a34'); for (const e of [-.65, .65]) b.box(-22, my + .16, 46.5 + e, 24, .16, .14, '#d8d3cf'); for (let x = 11; x < 34; x += 3) { const g = H(-x, 46.5); for (const e of [-.7, .7]) b.box(-x, (g + my) / 2 - .2, 46.5 + e, .26, my - g + .4, .26, '#6b4030'); }
      const cart = inked(K.solo(new Build().ext([[-1.1, 0], [-1.4, 1.2], [1.4, 1.2], [1.1, 0]], 1.5, '#5b6280', 0, .08).box(0, 1.24, 0, 2.7, .14, 1.6, '#aeb6c8').ball(-.5, 1.3, 0, .55, '#ffc62b').ball(.4, 1.35, .15, .5, '#ffdf6a').ball(.1, 1.3, -.4, .45, '#35d0d8').cyl(-.75, -.05, 0, .32, .32, 1.7, '#2b2a36', 'z', 10).cyl(.75, -.05, 0, .32, .32, 1.7, '#2b2a36', 'z', 10))); K.root.add(cart);
      inked(K.mesh(b)); K.crags({ n: 120, cols: COL, box: [-44, 46, -46, 50], ok: (x, y, z) => z > -1 || Math.abs(x - mx(z)) > 8 });
      /* 선인장, 덤불, 얹힌 바위 */
      const ico = new C3.IcosahedronGeometry(1, 1), cac = new Build().cyl(0, 1.3, 0, .36, .34, 2.6, '#ffffff', 'y', 8).add(ico, '#ffffff', 0, 2.6, 0, 0, 0, 0, .34, .34, .34).cyl(.55, 1.2, 0, .2, .2, .8, '#ffffff', 'x', 7).cyl(.9, 1.7, 0, .21, .15, 1.2, '#ffffff', 'y', 7).cyl(-.5, 1.6, 0, .18, .18, .7, '#ffffff', 'x', 7).cyl(-.8, 2.05, 0, .19, .13, 1, '#ffffff', 'y', 7).add(ico, '#ff8fa8', .06, 2.95, .05, 0, 0, 0, .2, .2, .2);
      const bush = new Build(); [[0, .3, 0, .6], [.55, .2, .2, .42], [-.45, .2, .25, .4]].forEach(([x, y, z, r]) => bush.add(ico, '#ffffff', x, y, z, 0, 0, 0, r, r * .7, r)); ico.dispose();
      const flat = (x, z) => Math.abs(H(x + .8, z) - H(x - .8, z)) + Math.abs(H(x, z + .8) - H(x, z - .8)) < .8 && H(x, z) > 1.2 && !(z < -6 && Math.abs(x - mx(z)) < 5.6);
      K.inst(cac, K.scatter(K.LOW ? 70 : 130, [-72, 74, -64, 56], (x, z) => flat(x, z) && !(x < -6 && Math.abs(z - 46) < 3) && !(z > 54 && x < -13 && x > -26) && K.free(x, z, .7, 2.6)).map(([x, z]) => [x, H(x, z) - .1, z, .75 + R() * .5, R() * 6, ['#4f9a5b', '#5fae62', '#3f8a5a'][Math.floor(R() * 3)]]));
      K.inst(bush, K.scatter(K.LOW ? 120 : 240, [-72, 74, -64, 56], (x, z) => flat(x, z) && K.gap(x, z) > 7.6 && !(z > 54 && x < -13 && x > -26)).map(([x, z]) => [x, H(x, z), z, .6 + R() * .6, R() * 6, ['#8fa04a', '#b0b45a', '#c99a4a'][Math.floor(R() * 3)]]));
      const hoo = new Build().cyl(0, 1, 0, 1.1, .8, 2.2, COL[0], 'y', 7).cyl(0, 2.5, 0, .85, .7, 1, COL[4], 'y', 7).cyl(0, 3.6, 0, .75, .6, 1.4, COL[1], 'y', 7).cyl(0, 4.9, 0, 1.3, 1.15, 1.2, COL[2], 'y', 7); K.inst(hoo, K.scatter(K.LOW ? 16 : 30, [-68, 70, -60, 54], (x, z) => flat(x, z) && !(x < -6 && Math.abs(z - 48) < 9) && K.free(x, z, 1.6, 5)).map(([x, z]) => [x, H(x, z) - .3, z, .8 + R() * .7, R() * 6]));
      /* 물가 야영장 */
      { const cb = new Build(), cone = new C3.ConeGeometry(1, 1, 4, 1).rotateY(PI / 4); for (const [x, z, c, s] of [[-19.5, 58, '#ffb52e', 1], [-22, 64, '#35b3c9', 1.1], [-17.6, 68, '#ff7a5a', .95]]) { const y = H(x, z); cb.add(cone, c, x, y + 1.5 * s, z, 0, .3, 0, 2.5 * s, 3.2 * s, 2.5 * s).box(x + .5 * s, y + .75 * s, z + 1.5 * s, .9 * s, 1.5 * s, .1, '#5a3338', -.45, .3, 0); } { const x = -17.4, z = 62, y = H(x, z); for (let i = 0; i < 7; i++) cb.ball(x + Math.cos(i * .9) * .9, y + .15, z + Math.sin(i * .9) * .9, .3, '#8f7a74', .8); cb.add(new C3.ConeGeometry(.55, 1.3, 7), '#ff8a2b', x, y + .8, z).add(new C3.ConeGeometry(.3, .8, 6), '#ffe14d', x, y + .7, z + .3); } cone.dispose(); inked(K.mesh(cb)); }
      /* 독수리 둘, 뗏목 */
      const eg = [[0, 40, -25, 7, .4], [0, 23, 17, 5.5, -.5]].map(([x, y, z, r, v]) => { const e = new Build().ext([[-1, 0], [-.6, .2], [.6, .22], [1, 0], [.6, -.18], [-.6, -.14]], .5, '#6b4030', 0, .08).ball(1, .1, 0, .3, '#ffffff').box(1.34, .04, 0, .3, .14, .14, '#ffb52e'), T = (P, c) => { const a = new C3.Shape(P.map(q => new C3.Vector2(...q))), g = new C3.ExtrudeGeometry(a, { depth: .1, bevelEnabled: false }); g.rotateX(PI / 2); e.add(g, c, 0, .16, 0); g.dispose(); }; T([[-1, -.25], [-1.9, -.6], [-1.9, .6], [-1, .25]], '#ffffff'); for (const s of [-1, 1]) { T([[.5, 0], [.7, s * 1.3], [.1, s * 2.9], [-.35, s * 2.7], [-.5, s * 1.3], [-.6, 0]], '#7a4a34'); T([[.12, s * 2.6], [0, s * 3.4], [-.3, s * 3.1], [-.5, s * 2.9], [-.55, s * 2.2]], '#3f2722'); } const m = inked(K.solo(e)); m.castShadow = false; K.root.add(m); return { m, x, y, z, r, v }; });
      const raft = inked(K.solo(boatB('sail', '#ffb52e'))); raft.castShadow = cart.castShadow = false; K.root.add(raft);
      K.anim(t => { if (reduce) t *= .4; eg.forEach((e, i) => { const a = t * e.v + i * 2; e.m.position.set(e.x + Math.cos(a) * e.r, e.y + Math.sin(t * .7 + i) * 1.2, e.z + Math.sin(a) * e.r * .7); e.m.rotation.set(e.v > 0 ? .3 : -.3, -a - (e.v > 0 ? PI / 2 : -PI / 2), 0, 'YXZ'); e.m.scale.set(.7, .7, .7 - Math.max(0, Math.sin(t * .8 + i * 2)) * (.5 + .5 * Math.sin(t * 9)) * .4); }); cart.position.set(-20 + Math.sin(t * .35) * 8, my + .65, 46.5); const k = (t * .02) % 1, z = lerp(-3, 74, k); raft.position.set(mx(z), .35 + Math.sin(t * 1.6) * .12, z); raft.rotation.set(Math.sin(t * 1.3) * .07, -PI / 2, 0); });
      K.weather({ n: 90, col: ['#ffe6bd', '#f7c48c'], size: .5, fall: .4, wind: 3.4, sway: 1.8 });
    }
  };
});
