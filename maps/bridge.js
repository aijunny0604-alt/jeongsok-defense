'use strict';
/* 바다 대교: 벼랑 곶 -> 큰 사장교 -> 등대 섬 -> 아치 다리 -> 육지 벼랑길과 터널. 바다는 y 0, 상판은 14~19. 규칙과 도우미는 MAP_GUIDE.md */
addMap(() => {
  const { PI, C3, pineB, rockB, boatB } = MapKit;
  /* 두 다리의 곧은 줄. on(줄, 진행 s, 옆 o) → [x, z]. o 가 + 면 3차로 쪽 */
  const line = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; }, L1 = line([-19, 38], [20, 10]), L2 = line([20, -10], [-19, -26]);
  const on = (L, s, o) => [L.a[0] + L.ux * s - L.uz * o, L.a[1] + L.uz * s + L.ux * o], along = (L, x, z) => (x - L.a[0]) * L.ux + (z - L.a[1]) * L.uz;
  const side = (x, z, y) => [x, z, y, { hang: true }], hang = (L, s, o, y) => [...on(L, s, o), y, { hang: true }];
  const LIST = [ // 여는 차례대로. 주탑·아치 뒤와 위쪽 단추 밑은 비워 둔다
    [...on(L1, 5, 11), 13.8], [11, -3], hang(L1, 22.6, 11, 17.3), [-6.5, -34.5], side(6, 7, 16.4), side(-5, 40, 15.5), side(0, -30, 16.8), [18.7, 24.4], hang(L2, 25, -11, 16.6), side(-5, 16, 17.3), hang(L1, 28, 11, 17),
    side(6, -5, 16.1), hang(L1, 17.2, 11, 16.8), hang(L2, 18, -11, 16.4), side(-16, 24, 15.6), hang(L2, 32, -11, 16.4), side(6, -27, 16.8),
    side(17, -22, 15.8), [-21, -18], [8.5, -35], [-21, 27], [15.5, -41], side(22, -19, 15.4)
  ];
  const isle = (x, z, K, cx, cz, rx, rz) => { const a = Math.atan2(z - cz, x - cx), r = 1 + (K.noise(Math.cos(a) * 1.7 + cx, Math.sin(a) * 1.7 + cz) - .5) * .22; return (r - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz); }; // 섬 물가에서 안쪽으로 들어온 거리
  const STACK = [[-47, 4, 6, 7, 11], [-55, -8, 4, 4, 7], [52, 30, 7, 6, 10], [60, 6, 4, 5, 14], [-36, -4, 2.2, 2.4, 5], [46, -14, 3, 3, 8]]; // 먼 바위섬 [x, z, 반지름, 반지름, 높이]
  return {
    key: 'bridge', name: '바다 대교', desc: '아침 바다 위를 높이 건너 등대 섬을 지나는 길', twist: '부서진 차는 바다로 풍덩! 코인 +15%', good: '다리 위가 시원하게 뚫렸다. 뱃고동까지 울려 준다', tone: ['#ffc9a0', '#2f86b8', '#f0573f'], coin: 1.15, hp: .82, ease: .8, bhp: .85, relief: true,
    way: [[-19, 56, 0, 13], [-19, 38, 12, 14], [.5, 24, 0, 18.4], [20, 10, 11, 15.6], [20, -10, 11, 15.2], [.5, -18, 0, 17.6], [-19, -26, 10, 16], [-19, -44, 9.5, 18], [6, -44, 10, 19], [6, -68, 0, 19]],
    bridges: [{ type: 'cable', from: on(L1, 4, 0), to: on(L1, 40, 0), h: 19, towers: [.25, .75], step: 2.15, shadow: false, col: { tower: '#f2583e', edge: '#fff3e2', cable: '#fffaf0' } }, { type: 'arch', over: true, rise: 11, shadow: false, from: on(L2, 8, 0), to: on(L2, 34, 0), col: { arch: '#2f8fd8', edge: '#fff3e2', cable: '#ffffff' } }],
    water: { y: 0, deep: '#2a6fae', mid: '#3fa3c9', shallow: '#93e0d2', foam: '#fff4e2', reach: 1.3 },
    cells: { list: LIST }, open: [11, 18], fill: 3.2, cut: 1.6,
    env: { sky: '#ffd9bd', fog: '#ffd6bf', fogN: 40, fogF: 210, hs: '#ffe2d6', hg: '#9a8fc4', hi: .6, sun: '#ffd9a6', si: .68, sp: [50, 46, 30] },
    road: { base: '#646072', wall: '#fff1df', top: '#f2583e', rail: '#ffffff', post: '#8fa6bd' }, pad: { base: '#7f86a0', top: '#fff0da', a: '#f2583e', b: '#ffffff', arm: '#f2583e', brace: '#fff3e2' }, gate: { name: '갈매기 터널', bg: '#1f6fa5', col: '#e6cdb8', arch: '#f2583e' },
    signs: [[-34, '1차로는 추월차로', '추월 후 2차로로'], [-7, '바다 대교', '1차로 비우기']],
    strata: { cols: ['#d8a98f', '#b98678', '#edc6a4', '#a37580', '#cf9a86'], h: 1.7, from: .3, wave: .8 },
    height(x, z, q, K) {
      const n = (K.noise(x * .17, z * .17) - .5) * 4, n2 = K.fbm(x * .06, z * .06, 3); let h = -8;
      const cliff = (d, top) => { if (d > -1.5) h = Math.max(h, d < 3.2 ? lerp(-8, 1.3 + n * .3, sstep(-1.5, .6, d)) : lerp(1.3 + n * .3, top, sstep(3.2, 5.4, d))); }; // 물가 바위턱 하나를 두고 벼랑이 선다
      cliff(Math.min(9.5 - along(L1, x, z) + n * .5, z - 15 + n), 13.4 + n2 * 2 * sstep(9, 20, q.d)); // 곶
      const c = lerp(-13, -28.5, sstep(-15, -6, x)) - sstep(-28, -56, x) * 20 + sstep(26, 60, x) * 10; cliff(c - z + n * .8, 16.6 + (K.terrace(n2 * 26, 3.4) * .8 + sstep(-60, -110, z) * 10) * sstep(10, 26, q.d)); // 육지
      const e = isle(x, z, K, 18, 4, 17, 23); if (e > -2) h = Math.max(h, e < 1 ? lerp(-8, 2.6, sstep(-2, .4, e)) : e < 4 ? lerp(2.6, 8.8, sstep(1.4, 2.6, e)) : lerp(8.8, 14.9, sstep(4.6, 5.8, e))); // 등대 섬: 계단 세 층
      for (const [a, b, r, s, t] of STACK) { const e = isle(x, z, K, a, b, r, s); if (e > -1) h = Math.max(h, lerp(-8, t + n, sstep(-1, 1.4, e))); }
      return K.hill(h, q, 9.5, 4, 11, 17);
    },
    paint(P, K) {
      const g = P('#a8d468'), g2 = P('#74b85c'), g3 = P('#d8e07c'), sand = P('#f6dcae'), rock = P('#c99a86'); return (C, x, y, z, f, st) => { C.copy(g).lerp(g2, sstep(.42, .56, f)).lerp(g3, sstep(.62, .7, K.fbm(x * .16 + 9, z * .16, 2))); if (y < 4) C.copy(sand).lerp(rock, sstep(.2, .5, st)); };
    },
    props(K) {
      const { R, height: H, root } = K, D = new C3.Object3D(), V = new C3.Vector3(), W = new C3.Vector3(), b = new Build();
      /* 등대 */
      const lx = 24.6, lz = 21.5, ly = H(lx, lz); b.cyl(lx, ly + .3, lz, 2.5, 2.2, 1.2, '#e9d9c4', 'y', 16); for (let i = 0; i < 5; i++) b.cyl(lx, ly + 1.8 + i * 1.75, lz, 1.7 - i * .14, 1.56 - i * .14, 1.77, i % 2 ? '#f2583e' : '#fffaf0', 'y', 18); b.cyl(lx, ly + 9.9, lz, 1.55, 1.55, .3, '#3d4a66', 'y', 18).cyl(lx, ly + 11.5, lz, 1.05, 1.05, .2, '#3d4a66', 'y', 14).add(new C3.ConeGeometry(1.35, 1.2, 16), '#f2583e', lx, ly + 12.1, lz).ball(lx, ly + 12.8, lz, .2, '#ffd21f');
      /* 집: 섬의 등대지기 집, 육지 벼랑 마을 */
      const house = (x, z, w, d, c, a = 0) => { const y = H(x, z); b.box(x, y + 1.2, z, w, 3, d, '#fff6e6', 0, a, 0); const r = Math.max(w, d) * .5; b.add(new C3.CylinderGeometry(.01, 1, 1, 4, 1).rotateY(PI / 4), c, x, y + 3.45, z, 0, a, 0, w * .82, 1.6, d * .82); const s = Math.sin(a), k = Math.cos(a), f = (u, h, ww, hh, col) => b.box(x + u * k + s * (d / 2 + .03), y + h, z - u * s + k * (d / 2 + .03), ww, hh, .08, col, 0, a, 0); f(0, .75, .8, 1.5, '#2f6f9f'); f(-w * .32, 1.7, .6, .7, '#8fd4e8'); f(w * .32, 1.7, .6, .7, '#8fd4e8'); };
      [[24, -45, '#f2583e'], [29, -41, '#2f8fd8'], [33, -47, '#ffb63a'], [23, -53, '#2fa89a'], [30, -55, '#f2583e'], [39, -40, '#2fa89a'], [-34, -30, '#f2583e'], [-40, -38, '#2f8fd8'], [-34, 34, '#2fa89a'], [-41, 40, '#f2583e'], [30, 4, '#2f8fd8']].forEach(([x, z, c], i) => K.free(x, z, 2, 4) && H(x, z) > 6 && house(x, z, 3.4 + i % 3 * .4, 3, c, (i % 3 - 1) * .25));
      /* 곶 전망 주차장 */
      { const y = H(-6, 56); b.box(-6, y + .06, 56, 9, .14, 7, '#8a8698'); for (let i = 0; i < 4; i++) b.box(-9.6 + i * 2.4, y + .15, 56, .14, .06, 5.6, '#ffffff'); [['#ffb63a', -8.4], ['#ff8fa8', -3.6]].forEach(([c, x]) => MapKit.car(b, x, y + .1, 56, PI / 2, c)); }
      /* 곶 앞쪽 쉼터: 줄무늬 차양 가게와 꽃밭 */
      { const x = -2, z = 65, y = H(x, z); b.rb(x, y + 1.3, z, 6, 2.8, 3.2, '#fff6e6', .08).box(x, y + 1.5, z + 1.63, 4.6, 1.3, .1, '#2a5f8f').box(x, y + 2.9, z, 6.5, .35, 3.7, '#f2583e'); for (let i = 0; i < 6; i++) b.box(x - 2.5 + i, y + 2.55, z + 2.3, 1, .16, 1.7, i % 2 ? '#fffaf0' : '#f2583e', .35); for (const [u, v, c] of [[-10.4, 63, '#ff9db0'], [-10.4, 66, '#ffd25a'], [4.6, 66, '#fffaf0']]) { const g = H(u, v); b.box(u, g + .1, v, 3.6, .5, 1.5, '#c99a86'); for (let i = 0; i < 7; i++) b.ball(u - 1.4 + i * .46, g + .6, v + (i % 2 - .5) * .6, .42, i % 3 ? c : '#7cc06a', .8); } }
      /* 섬 밑 작은 부두 */
      for (let i = 0; i < 9; i++) b.box(.6 - i * .95, .75, 1.5, .8, .22, 2.2, i % 2 ? '#c98f55' : '#dda86c'); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cyl(-.5 - i * 2.2, 0, 1.5 + s, .17, .17, 2.4, '#7d5434', 'y', 6);
      K.lamps(b, 13, '#ffffff'); b.cyl(lx, ly + 10.7, lz, .8, .8, 1.4, '#ffe88a', 'y', 12); inked(K.mesh(b));
      /* 나무, 꽃덤불, 바위 */
      const land = (x, z, r, h) => K.free(x, z, r, h) && H(x, z) > 7; const T = K.scatter(K.LOW ? 80 : 140, [-62, 66, -100, 88], (x, z) => land(x, z, 1.3, 4.5) && !(z > 60 && x > -14 && x < 8) && Math.hypot(x - lx, z - lz) > 4 && Math.abs(H(x + 1, z) - H(x - 1, z)) < 1.5); K.inst(pineB(), T.map(([x, z], i) => [x, H(x, z) - .1, z, .75 + R() * .4, R() * 6, ['#3f9a68', '#58ad62', '#2f8a6c'][i % 3]]));
      const bush = new Build().ball(0, .4, 0, .8, '#ffffff', .75).ball(.8, .3, .3, .55, '#ffffff', .8).ball(-.6, .25, .5, .5, '#ffffff', .8); K.inst(bush, K.scatter(K.LOW ? 70 : 130, [-40, 44, -64, 86], (x, z) => land(x, z, .6, 1.4) && Math.hypot(x - lx, z - lz) > 3 && !(z > 60 && x > -13 && x < 8)).map(([x, z], i) => [x, H(x, z) - .1, z, .7 + R() * .5, R() * 6, ['#ff9db0', '#ffd0d8', '#7cc06a', '#ffb58a'][i % 4]]), { cast: false });
      K.crags({ n: 80, box: [-34, 42, -46, 48] }); const cs = ['#c99a86', '#b98678', '#dcb096']; K.inst(rockB('#ffffff'), K.scatter(K.LOW ? 40 : 70, [-60, 62, -50, 50], (x, z) => { const h = H(x, z); return h < .6 && h > -6 && K.gap(x, z) > 3; }, 6000).map(([x, z], i) => { const s = .5 + R() * 1.2; return [x, .1, z, 1, R() * 6, cs[i % 3], [s * 1.3, s, s]]; }), { cast: false, ink: false });
      K.stream([[24, H(24, -62) + .2, -62, 2], [21, H(21, -46) + .2, -46, 3], [19.5, H(19.5, -36) + .2, -36, 3.6]], { speed: .8 }); K.fall(19.5, -34, 4, H(19.5, -36), 0, 0);
      /* 배: 여객선과 화물선이 큰 다리 밑을 지나간다 */
      const ferry = new Build().ext([[-7, .9], [-6.6, -.9], [5.6, -.9], [8, 1.3]], 4.4, '#ffffff', 0, .2).box(-.4, .1, 0, 13, .5, 4.5, '#f2583e').rb(-1, 2, 0, 10.5, 1.8, 3.9, '#fffaf0', .15).box(-1, 2.1, 0, 10.6, .6, 3.95, '#2a5f8f').rb(-1.6, 3.7, 0, 8, 1.5, 3.4, '#fffaf0', .15).box(-1.6, 3.8, 0, 8.1, .5, 3.45, '#2a5f8f').rb(1.6, 5, 0, 2.2, 1.2, 3, '#fffaf0', .12).box(1.9, 5.1, 0, 1.75, .5, 3.05, '#2a5f8f').cyl(-3.4, 5.4, 0, .75, .65, 2.2, '#f2583e', 'y', 12).cyl(-3.4, 6.5, 0, .7, .7, .4, '#2f3850', 'y', 12); for (let i = 0; i < 4; i++) for (const s of [-1.8, 1.8]) ferry.box(-5 + i * 1.6, 3.1, s, .9, .4, .4, '#ff9d3a');
      const cargo = new Build().ext([[-9.5, 1.4], [-9, -1], [7.8, -1], [10.5, 2]], 4.8, '#2f5f9e', 0, .2).box(-.4, -.1, 0, 17.6, .5, 4.9, '#c8433a').rb(-7.2, 3.6, 0, 2.6, 4.6, 4, '#fff6e6', .12).box(-7, 5, 0, 2.7, .7, 4.05, '#26475c').cyl(-8.2, 6.6, 0, .5, .45, 1.6, '#ffb63a', 'y', 10); const cc = ['#f2583e', '#ffb63a', '#2fa89a', '#fffaf0', '#4aa3e0', '#e87aa0']; for (let i = 0; i < 5; i++) for (let j = -1; j < 2; j++) for (let k = 0, n = 1 + (i * 7 + j * 5 + 9) % 3; k < n; k++) cargo.box(-4.2 + i * 2.55, 2.1 + k * 1.25, j * 1.5, 2.4, 1.2, 1.42, cc[(i * 5 + j * 2 + k * 3 + 12) % 6]);
      const wm = new C3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float t;float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float x=1.-u.x,y=abs(u.y-.5)*2.,r=n(vec2(x*16.-t*2.2,u.y*9.)),e=.16+x*.78,a=smoothstep(.13,.08,abs(y-e)+(r-.5)*.1);a=max(a,step(.52+x*.4,r)*step(y,.2+x*.42));gl_FragColor=vec4(1.,.97,.9,a*smoothstep(1.,.45,x)*.9);\n#include <encodings_fragment>\n}` });
      const wake = (l, w) => { const g = new C3.PlaneGeometry(l, w).rotateX(-PI / 2).translate(-l / 2 + 7, .14, 0), m = new C3.Mesh(g, wm); m.renderOrder = 2; return m; };
      const P1 = new C3.CatmullRomCurve3([[-110, 6], [-60, 0], [-28, 4], [-11, 9.5], [-1, 25], [9, 40], [30, 62], [60, 96]].map(([x, z]) => new C3.Vector3(x, 0, z))), P2 = new C3.CatmullRomCurve3([[110, -6], [58, -20], [34, -25], [14, -22.5], [0, -17], [-14, -5], [-34, 12], [-70, 24], [-110, 30]].map(([x, z]) => new C3.Vector3(x, 0, z)));
      const speed = new Build().ext([[-2.2, .5], [-2, -.4], [1.4, -.4], [2.6, .7]], 1.5, '#ffffff', 0, .12).box(-.2, .1, 0, 3.6, .25, 1.56, '#ffb63a').box(.3, .95, 0, .3, .6, 1.2, '#2a5f8f', 0, 0, -.4).box(-1.9, .7, 0, .5, .7, .6, '#2f3850');
      const ships = [[ferry, P1, 84, .47, 24, 9, 1], [cargo, P1, 84, .97, 30, 10, 1], [speed, P2, 46, .4, 15, 5, 1.15]].map(([b, c, T, o, l, w, s]) => { const m = b === speed ? K.solo(b) : inked(K.solo(b)); m.castShadow = b !== speed; m.scale.setScalar(s); m.add(wake(l, w)); root.add(m); return { m, c, T, o }; });
      const SB = [[-19, 13, .5, '#ffffff'], [-9, -3, -.4, '#ffe2a8'], [-15.5, 3.5, 1.2, '#ffc4b4'], [25, 38, .3, '#ffffff'], [-40, 14, .9, '#ffe2a8'], [44, 16, -.6, '#ffc4b4'], [-6, 1.5, 2.9, '#ffffff']], sb = K.inst(boatB('sail', '#ff8a6a'), SB.map(([x, z, a, c]) => [x, .3, z, 1, a, c]));
      /* 갈매기: 상판보다 낮게도 난다 */
      const gb = new Build(); for (const s of [-1, 1]) gb.add(G0.box, '#ffffff', 0, .2, s * .66, s * -.3, s * .22, 0, .62, .09, 1.2).add(G0.box, '#7f95a3', -.3, .3, s * 1.62, s * .1, s * .5, 0, .42, .08, .95); gb.add(new C3.SphereGeometry(.34, 10, 8), '#ffffff', 0, 0, 0, 0, 0, 0, 1.9, .85, .9).box(.74, .05, 0, .34, .14, .16, '#ff9d2b').box(-.75, .04, 0, .5, .06, .5, '#ffffff');
      const N = 12, gl = K.inst(gb, Array.from({ length: N }, () => [0, 0, 0]), { cast: false, ink: false }), seat = Array.from({ length: N }, (_, i) => i < 9 ? { x: -9 + R() * 8, z: 2 + R() * 12, r: 5 + R() * 11, y: 6 + R() * 7 } : { x: 24, z: 20, r: 4 + R() * 3, y: 20 + R() * 4 }).map((g, i) => ({ ...g, v: (.16 + R() * .14) * (i % 2 ? 1 : -1), p: R() * 6 })); gl.frustumCulled = false;
      /* 아침 햇살이 부서지는 물결과 바다 안개 */
      const gm = new C3.ShaderMaterial({ transparent: true, depthWrite: false, blending: C3.AdditiveBlending, uniforms: { t: wm.uniforms.t }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float t;float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float k=smoothstep(34.,0.,abs(p.x+p.y*.55-10.+n(p*.12)*8.)),a=n(p*vec2(.9,2.6)+vec2(t*.6,-t*.3))*n(p*vec2(.45,1.3)-vec2(t*.35,0.));float s=smoothstep(.5-k*.14,.54-k*.14,a);gl_FragColor=vec4(1.,.72,.42,k*.19+s*k*.66);\n#include <encodings_fragment>\n}` });
      const gp = new C3.Mesh(new C3.PlaneGeometry(190, 170).rotateX(-PI / 2), gm); gp.position.set(4, .1, -10); gp.renderOrder = 1; root.add(gp);
      const fg = new C3.PlaneGeometry(170, 130, 85, 65).rotateX(-PI / 2).translate(0, 0, -6), fp = fg.attributes.position, al = new Float32Array(fp.count); for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), h = H(x, z); al[i] = sstep(-1, -7, h) * sstep(85, 60, Math.abs(x)) * sstep(65, 48, Math.abs(z + 6)); } fg.setAttribute('al', new C3.BufferAttribute(al, 1));
      const fm = new C3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: wm.uniforms.t }, vertexShader: 'attribute float al;varying vec2 p;varying float a;void main(){p=position.xz;a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;varying float a;uniform float t;float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 q=p*vec2(.045,.1)+vec2(t*.03,0.);float v=n(q)*.6+n(q*2.3+4.)*.28+n(q*5.1-vec2(t*.05,0.))*.12;gl_FragColor=vec4(1.,.95,.92,smoothstep(.52,.72,v)*a*.62);\n#include <encodings_fragment>\n}` }), fog = new C3.Mesh(fg, fm); fog.position.y = 5; fog.renderOrder = 3; root.add(fog);
      K.anim(t => { if (reduce) t *= .35; wm.uniforms.t.value = t; for (const s of ships) { const k = (t / s.T + s.o) % 1; s.c.getPointAt(k, V); s.c.getTangentAt(k, W); s.m.position.set(V.x, .5 + Math.sin(t * 1.1 + s.o * 9) * .12, V.z); s.m.rotation.set(Math.sin(t * .9 + s.o * 7) * .025, -Math.atan2(W.z, W.x), 0); }
        SB.forEach(([x, z, a], i) => { D.position.set(x + Math.sin(t * .12 + i * 2) * 1.8, .35 + Math.sin(t * 1.3 + i * 2) * .14, z); D.rotation.set(Math.sin(t + i) * .07, a + Math.sin(t * .2 + i) * .15, 0); D.scale.setScalar(1); D.updateMatrix(); sb.setMatrixAt(i, D.matrix); }); sb.instanceMatrix.needsUpdate = true;
        seat.forEach((g, i) => { const a = g.p + t * g.v; D.position.set(g.x + Math.cos(a) * g.r, g.y + Math.sin(t + i) * .5, g.z + Math.sin(a) * g.r * .7); D.rotation.set(0, -a - PI / 2 * Math.sign(g.v), 0); D.scale.set(1.1, 1.05 + Math.sin(t * 7 + i * 2) * (Math.sin(t * .5 + i) > -.2 ? .9 : .1), 1.1); D.updateMatrix(); gl.setMatrixAt(i, D.matrix); }); gl.instanceMatrix.needsUpdate = true; });
    }
  };
});
