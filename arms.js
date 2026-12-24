// 무기 동작: 준비(긴장) → 발사(반동) → 되돌아옴(이완) → 재장전 → 준비 완료
// 무기 한 대는 관절 달린 도형 하나(models.js의 Models.rig)라 부품이 아무리 움직여도 한 번에 그린다.
// 자세는 u.cd(다음 발사까지 남은 시간)에서 바로 계산한다. 그래서 배속·연사 강화·춤추기에도 다음 발사와 늘 맞물린다.
// 바깥에서 부르는 것: fire(쏘는 순간) launch(탄 한 발이 떠남) stepOf(연발 간격) draw(몸체) truck·blade·drone·hook·lob(날아가는 것)
const Arms = (() => {
  const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), REST = .9; // REST: 재장전이 끝난 준비 자세의 위상
  const A = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P0 = V(), S0 = V(), W0 = V(), I = new THREE.Matrix4(), YA = new THREE.Matrix4(), YB = new THREE.Matrix4();
  const ss = sstep, eo = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3), back = x => { x = clamp(x, 0, 1) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }, hop = x => x > 0 && x < 1 ? Math.sin(x * PI) : 0, wob = (e, f, d) => Math.exp(-e * d) * Math.cos(e * f), fx = (k, ...a) => { if (window.Fx && Fx[k]) Fx[k](...a); };

  /* ---------- 재질: 관절 행렬 하나만 따라가고, 행렬의 남는 줄에 달아오른 색을 실어 보낸다 ---------- */
  let mat = null, all = [], specs = {}, pools = {}, ropeM;
  const skin = (m, glow) => {
    const old = m.onBeforeCompile, key = (m.customProgramCacheKey ? m.customProgramCacheKey() : '') + '|rig' + (glow ? 1 : 0);
    m.onBeforeCompile = h => { old.call(m, h); h.vertexShader = (glow ? 'varying vec3 vHot;\n' : '') + h.vertexShader.replace('#include <skinbase_vertex>', 'mat4 B1 = getBoneMatrix(skinIndex.x);' + (glow ? 'vHot = vec3(B1[0][3], B1[1][3], B1[2][3]);' : '')).replace('#include <skinnormal_vertex>', 'objectNormal = mat3(B1) * objectNormal;').replace('#include <skinning_vertex>', 'transformed = (B1 * vec4(transformed, 1.)).xyz;');
      if (glow) h.fragmentShader = 'varying vec3 vHot;\n' + h.fragmentShader.replace('#include <output_fragment>', 'outgoingLight = max(vec3(0.), outgoingLight + vHot);\n#include <output_fragment>'); };
    m.customProgramCacheKey = () => key; return m;
  };
  function mats() {
    const lum = new THREE.MeshBasicMaterial({ vertexColors: true }), ink = INKM.clone(); ink.uniforms = INKM.uniforms;
    ink.vertexShader = 'attribute vec3 on;uniform float w;\n#include <skinning_pars_vertex>\nvoid main(){mat4 B=getBoneMatrix(skinIndex.x);vec4 v=modelViewMatrix*vec4((B*vec4(position,1.)).xyz,1.);vec3 n=normalMatrix*(mat3(B)*on);float l=length(n);v.xyz+=(l>1e-5?n/l:vec3(0.))*w*-v.z;gl_Position=projectionMatrix*v;}';
    mat = { gun: skin(World.std({ shine: .4, roughness: .42, metalness: .3 }), 1), hit: skin(new THREE.MeshBasicMaterial({ color: '#fff' })), depth: skin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })), lum: skin(lum, 1), ink }; ropeM = World.std({ roughness: .6 });
  }

  /* ---------- 무기 종류별 뼈대 ---------- */
  function spec(id, f) {
    const key = id + '|' + f; if (specs[key]) return specs[key]; const r = Models.rig(id, f), n = r.N.length, B = {}, S = specs[key] = { id, f, n, geo: r.geo, lum: r.lum, B, par: [], piv: [], ry: [], t: new Float32Array(n * 3), r: new Float32Array(n * 3), s: new Float32Array(n * 3), hot: new Float32Array(n * 3), W: [], slot: {}, bone: [] };
    r.N.forEach((k, i) => { const j = r.J[k]; B[k] = i; S.par.push(j.p ? r.N.indexOf(j.p) : -1); S.piv.push([j.x, j.y, j.z]); S.ry.push(j.ry || 0); S.W.push(new THREE.Matrix4()); S.bone.push(new THREE.Bone()); if (j.slot) { const c = Math.cos(j.slot.rz); S.slot[k] = { ...j.slot, i, ax: [c * Math.cos(j.slot.ry), Math.sin(j.slot.rz), -c * Math.sin(j.slot.ry)] }; } });
    softN(S.geo); return S;
  }
  let S = null; // 지금 자세를 잡는 뼈대
  const mv = (n, x, y = 0, z = 0) => { const i = S.B[n] * 3; if (i >= 0) { S.t[i] += x; S.t[i + 1] += y; S.t[i + 2] += z; } }, ro = (n, x, y = 0, z = 0) => { const i = S.B[n] * 3; if (i >= 0) { S.r[i] += x; S.r[i + 1] += y; S.r[i + 2] += z; } }, sc = (n, x, y = x, z = x) => { const i = S.B[n] * 3; if (i >= 0) { S.s[i] *= x; S.s[i + 1] *= y; S.s[i + 2] *= z; } }, hot = (n, r, g = r, b = r) => { const i = S.B[n] * 3; if (i >= 0) { S.hot[i] += r; S.hot[i + 1] += g; S.hot[i + 2] += b; } };
  const sld = (n, d) => { const a = S.slot[n]; if (a) mv(n, a.ax[0] * d, a.ax[1] * d, a.ax[2] * d); }, hide = n => sc(n, 0);
  function bake() {
    for (let i = 0; i < S.n; i++) {
      const q = i * 3, p = S.piv[i], y = S.ry[i], m = S.W[i], e = m.elements; E.set(S.r[q], S.r[q + 1], S.r[q + 2]); Q.setFromEuler(E); P0.set(p[0] + S.t[q], p[1] + S.t[q + 1], p[2] + S.t[q + 2]); S0.set(S.s[q], S.s[q + 1], S.s[q + 2]); m.compose(P0, Q, S0); if (y) { m.setPosition(0, 0, 0); m.premultiply(YA.makeRotationY(y)).multiply(YB.makeRotationY(-y)); m.setPosition(P0); }
      const [a, b, c] = p; e[12] -= e[0] * a + e[4] * b + e[8] * c; e[13] -= e[1] * a + e[5] * b + e[9] * c; e[14] -= e[2] * a + e[6] * b + e[10] * c; if (S.par[i] >= 0) m.premultiply(S.W[S.par[i]]);
    }
  }

  /* ---------- 발사구: 0~13 본체, 14~19 등급 장식, 20~26 탄두 추가로 덧댄 것 ---------- */
  const MAIN = { msl1: 1, msl2: 2, msl6: 6, heli: 4, nuke: 1, lord: 14, drone: 5, cone: 1 }, ORD = { msl6: [0, 5, 2, 3, 1, 4], heli: [0, 1, 2, 3], lord: [3, 9, 5, 11, 1, 7, 13, 2, 10, 4, 8, 6, 12, 0], drone: [0, 2, 4, 1, 3] };
  const nm = i => i < 14 ? 's' + i : i < 20 ? 'k' + (i - 14) : 'x' + (i - 20), exN = id => id === 'drone' ? 7 : 4;
  const kitSlots = (u, D) => u.f && D.kind === 'missile' ? u.f * 2 : 0, kitAt = (u, j) => { const k = (j + (u.sn % 2) * u.f) % (2 * u.f); return 14 + (k % 2) * u.f + (k >> 1); };
  function slotOf(u, i, D) { // 이번에 쏠 i번째 탄이 꽂힌 자리
    const b = MAIN[u.id] || 1, e = exN(u.id); if (i < b) return ORD[u.id] ? ORD[u.id][i] : i; let j = i - b;
    if (u.id === 'nuke') { if (j < e) return 20 + j; return u.f ? kitAt(u, j - e) : 0; } if (kitSlots(u, D)) { if (j < u.f) return kitAt(u, j); j -= u.f; } return j < e ? 20 + j : ORD[u.id] ? ORD[u.id][j % b] : j % b;
  }
  const extras = (u, D) => D.n ? clamp(D.n + P('multi') - (MAIN[u.id] || 1) - (u.id !== 'nuke' && kitSlots(u, D) ? u.f : 0), 0, exN(u.id)) : 0;
  const stepOf = (u, D, n, d = .045) => Math.min(d, .3 / D.rate / speed() / Math.max(1, n)); // 연발은 다음 발사까지 시간의 30% 안에 끝낸다

  /* ---------- 자세 계산에 쓰는 값 ---------- */
  const C = { p: 1, pr: 1, e: 9, ch: 0, k: 0, sn: 0, t: 0, ht: 0, sh: 0, gap: 1, u: null, D: null };
  function sense(u) {
    const D = stat(u), g = 1 / D.rate, f = u.sn > 0; C.u = u; C.D = D; C.gap = g; C.sn = u.sn | 0; C.p = f ? clamp(1 - u.cd / g, 0, 1) : 1; C.pr = f ? Math.max(C.p, Math.min(REST, C.p + (u.ix || 0))) : REST; C.e = f ? C.p * g : 9; C.ch = u.ch; C.k = u.k; C.t = G.t; C.ht = u.ht || 0; C.sh = reduce ? .25 : 1; return C;
  }
  const load = (i, a = .42, w = C.u.vn > 2 ? .28 : .08, d = C.u.vn > 2 ? .17 : .37) => { const v = C.u.sl && C.u.sl[i]; return v ? (C.pr - a - w * (v - 1)) / d : 1; }; // 0 미만: 빈자리, 0~1: 장전 중, 1: 꽂힘
  function slots(id, f) { // 유도탄류 공통: 쏜 자리는 비고 새 탄이 들어온다
    const n = MAIN[id], x = extras(C.u, C.D); for (let i = 0; i < n; i++) { const q = load(i); if (q < 0) hide('s' + i); else if (q < 1) f('s' + i, q, i); }
    for (let i = 0; i < C.u.f * 2; i++) { const q = load(14 + i), k = 'k' + i; if (q < 0) hide(k); else if (q < 1) sld(k, -1.25 * (1 - back(q))); }
    for (let i = 0; i < exN(id); i++) { const k = 'x' + i; if (i >= x) { hide(k); hide('y' + i); } else { const q = load(20 + i); if (q < 0) hide(k); else if (q < 1) { sc(k, .3 + .7 * eo(q)); sld(k, -1.1 * (1 - back(q))); } } }
  }
  const lift = (a, b) => Math.max(ss(.2, .9, C.ch), C.sn ? 1 - ss(a, b, C.pr) : 0); // 발사대 각도: 쏘기 직전 세워지고 쏜 뒤 눕는다
  function rail(k, q, ld) { // 레일 발사대: 뒤에서 올라온 유도탄을 장전 팔이 밀어 넣는다
    const a = eo(q / .5), b = back((q - .5) / .5), d = -1.55 * (1 - b); sc(k, .35 + .65 * a); mv(k, 0, -1.5 * (1 - a), 0); sld(k, d); mv(ld, q < .5 ? -1.5 * eo(q / .3) : d, 0, 0);
  }

  /* ---------- 무기별 자세 ---------- */
  const POSE = {
    horn() { const { e, ch, t, pr, sh } = C, b = Math.exp(-e * 6) * (1 - Math.exp(-e * 90)), w = wob(e, 36, 6), pu = Math.abs(Math.sin(clamp((pr - .3) / .55, 0, 1) * PI * 3)) * (pr < .86 ? 1 : 0); sc('bg', 1 + .16 * ch - .2 * pu, 1 + .42 * ch - .4 * b + .12 * pu, 1 + .42 * ch - .4 * b + .12 * pu); for (let i = 0; i < 2; i++) { const j = ch * .07 * Math.sin(t * 95 + i * 2) * sh, z = 1 + .34 * ch + j + .5 * b * (.6 + .4 * w); sc('r' + i, 1 - .3 * ch + .6 * b + .12 * w * b, z, z); hot('r' + i, .5 * b, .3 * b, 0); } },
    beam() { const { e, p, pr, ch, sn } = C, a = (sn + 1) % 2; for (let i = 0; i < 2; i++) { const act = sn && i === a, o = act ? 1 - ss(.4, .7, p) : ss(.42, .82, Math.max(pr, ch)), f = act ? Math.exp(-e * 13) : 0; ro('l' + i, 0, 0, -2.1 * o); mv('r' + i, -.42 * f + (act ? 0 : .1 * ch), 0, 0); const q = f * 1.2 - (act ? .55 * (1 - f) : .55 * (1 - o)); hot('e' + i, q * 1.05, q, q * .66); } },
    cone() { const { e, ch, pr, sn } = C, sw = ss(.72, 1, ch), a = -.2 * ss(0, .7, ch) * (1 - sw) + 1.62 * sw, f = sn ? e < .5 || pr < .5 ? (1.62 + .75 * (1 - Math.exp(-e * 22)) + .12 * wob(e, 34, 9) - .12) * (1 - ss(.22, .46, pr)) : 0 : 0; ro('arm', 0, 0, -(ch > 0 && !(sn && pr < .46) ? a : Math.max(f, a))); const q = load(0, .5, 0, .3); if (q < 0) hide('s0'); else if (q < 1) { mv('s0', 0, -1.9 * (1 - back(q)), 0); sc('s0', .55 + .45 * eo(q)); ro('s0', 0, 5 * (1 - eo(q)), 0); } },
    msl1() { ro('rk', 0, 0, .8 * lift(.3, .42)); slots('msl1', (k, q) => rail(k, q, 'ld')); },
    msl2() { ro('rk', 0, 0, .82 * lift(.3, .42)); slots('msl2', (k, q, i) => rail(k, q, 'ld' + i)); },
    msl6() { ro('rk', 0, 0, .62 * lift(.32, .44)); ro('hd', 0, 0, -1.7 * (C.sn ? ss(.34, .43, C.pr) * (1 - ss(.84, .9, C.pr)) : 0)); slots('msl6', (k, q) => { sld(k, -1.6 * (1 - back(q))); }); },
    heli() { const { ch, t, pr, e } = C; ro('h', .1 * Math.sin(t * 1.7), 0, .16 * ch + .1 * wob(e, 11, 3)); mv('h', 0, .25 * hop(pr), 0); slots('heli', (k, q) => { const z = S.piv[S.B[k]][2], y = 1 - back(q); mv(k, 0, .35 * y, -z * .86 * y); sc(k, .5 + .5 * eo(q)); }); },
    lord() { const { ch, k } = C; for (let i = 0; i < 7; i++) { const a = load(i), b = load(i + 7), d = C.u.lk ? Math.exp(-(G.t - C.u.lk[i]) * 9) : 0; ro('q' + i, 0, 0, .5 * lift(.3, .5) + .06 * d); mv('q' + i, 0, -.3 * d, 0); if (Math.min(a, b) < 1 && Math.max(a, b) > 0) mv('q' + i, 0, .12 * hop(Math.max(0, Math.min(a, b))), 0); } slots('lord', (s, q) => sld(s, -1.5 * (1 - back(q)))); ro('s', 0, C.u.sp || 0, 0); sc('s', 1 + .18 * ch, 1, 1 + .18 * ch); mv('s', 0, .9 * ch, 0); },
    nuke() { // 눕는다 → 문이 열리고 새 탄이 올라온다 → 세워진다 → 집게가 풀리고 점화
      const { ch, pr, sn, e, t, sh } = C, up = Math.max(ss(.05, .62, ch), sn ? 1 - ss(.28, .42, pr) : 0), op = sn ? ss(.34, .42, pr) * (1 - ss(.74, .82, pr)) : 0, fl = Math.max(ss(.6, .8, ch), sn ? 1 - ss(.2, .32, pr) : 0), grip = Math.max(ss(.68, .85, ch), sn ? 1 - ss(.66, .76, pr) : 0), ig = ss(.78, 1, ch), burn = sn ? Math.exp(-e * 2.2) : 0; ro('er', 0, 0, .56 * (1 - up)); ro('c0', 0, 1.15 * grip, 0); ro('c1', 0, -1.15 * grip, 0); const d = 1.05 * Math.max(op, fl); mv('d0', d, 0, 0); mv('d1', -d, 0, 0); ro('d0', 0, 0, -.25 * d); ro('d1', 0, 0, .25 * d); const g = Math.max(ig, burn); hot('gl', g - .85, g * .7 - .6, g * .3 - .3); hot('er', .5 * burn, .16 * burn, 0); hot('m', .3 * g, .1 * g, 0); mv('s0', .05 * ig * sh * Math.sin(t * 97), .1 * ig, .05 * ig * sh * Math.cos(t * 83));
      const x = extras(C.u, C.D), q = load(0, .42, 0, .3); if (q < 0) hide('s0'); else if (q < 1) { sld('s0', -4.2 * (1 - eo(q))); sc('s0', .45 + .55 * eo(q)); } for (let i = 0; i < C.u.f * 2; i++) { const q = load(14 + i), k = 'k' + i; if (q < 0) hide(k); else if (q < 1) sld(k, -1.25 * (1 - back(q))); } for (let i = 0; i < 4; i++) if (i >= x) { hide('x' + i); hide('y' + i); } else { const q = load(20 + i); if (q < 0) hide('x' + i); else if (q < 1) sld('x' + i, -1.6 * (1 - back(q))); } },
    cop() { const { p, sn, t, ht } = C, a = (sn + 1) % 2; for (let i = 0; i < 2; i++) { const x = sn ? (i === a ? p : 1 + p) : 9, r = Math.exp(-x * 3.4); mv('r' + i, -.75 * r, 0, 0); hot('r' + i, .5 * ht * ht + .3 * (i === a ? Math.exp(-p * 7) : 0), .1 * ht * ht, 0); } mv('bt', .22 * ss(0, .7, p), 0, 0); if (sn) mv('h', 0, .05 * Math.exp(-p * 5), 0); const b = Math.sin(t * 13) > 0; hot('g0', b ? .5 : -.45, b ? .1 : -.1, 0); hot('g1', b ? -.1 : 0, b ? -.25 : .15, b ? -.55 : .5); },
    cam() { const { e, ch, pr, sn, t } = C, sq = sn ? ss(0, .05, e) * (1 - ss(.12, .34, e)) : 0, c = Math.max(sq, .42 * ch), f = sn ? Math.exp(-e * 9) : 0; mv('r', .5 * ch - .35 * Math.exp(-e * 8) * (sn ? 1 : 0), 0, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; mv('i' + i, 0, -Math.cos(a) * .52 * c, -Math.sin(a) * .52 * c); sc('i' + i, .12 + .88 * Math.min(1, c * 1.6)); } ro('fl', 0, 0, 1.35 * (1 - Math.max(ss(0, .5, ch), sn ? 1 - ss(.24, .4, pr) : 0))); const v = 1.6 * f + (sn ? ss(.4, .88, pr) - 1 : 0) * .6; hot('fg', v, v, v); hot('fl', .5 * f); if (sn) ro('h', 0, 0, .12 * Math.exp(-e * 9)); },
    fire() { const { ht, t, p, sh } = C, on = ss(0, .3, ht), h2 = ht * ht; for (let i = 0; i < 2; i++) { const j = on * .055 * sh; mv('r' + i, -.16 * Math.exp(-p * 4) * on, j * Math.sin(t * 88 + i * 2), j * Math.cos(t * 71 + i)); hot('r' + i, 1.05 * h2, .24 * h2 + .05 * h2 * Math.sin(t * 21 + i), .02 * h2); ro('f' + i, 0, 0, -on * (1.9 + .25 * Math.sin(t * 47 + i * 1.7) * sh)); } sc('tk', 1, 1 + .06 * on * Math.sin(t * 30) * sh, 1 + .06 * on * Math.sin(t * 30) * sh); },
    tow() { const { ch, e, t, sn, pr } = C, u = C.u, out = sn && u.hk, w = ss(0, .8, ch), sn2 = sn ? Math.exp(-e * 5) : 0; ro('bm', 0, 0, .5 * w - .24 * sn2 * Math.cos(e * 6) - (out ? .05 + .05 * Math.sin(t * 60) * C.sh : 0)); if (out) { hide('cb'); ro('h', 0, 0, -.13 * Math.exp(-e * 4)); } else ro('cb', 0, 0, -.5 * w + .24 * sn2 * Math.cos(e * 6) + .5 * (u.hr ? wob(G.t - u.hr, 9, 2.2) : 0) + .08 * Math.sin(t * 2)); ro('dw', 0, 0, u.dw || 0); },
    zap() { const { pr, ch, e, sn, t, sh } = C, s = Math.max(sn ? ss(.05, .85, pr) * 5 : 3.4, 5 * ch), f = sn ? Math.exp(-e * 8) : 0; for (let i = 0; i < 5; i++) { const o = clamp(s - i, 0, 1), z = o * (1 + .1 * Math.sin(t * 34 + i) * sh + .16 * hop(o)); sc('c' + i, z, o ? 1 : 0, z); hot('c' + i, .35 * ch, .35 * ch, .3 * ch); mv('c' + i, 0, (4 - i) * .38 * f, 0); } const o = (sn ? .5 + .5 * ss(0, .85, pr) : 1) + .32 * ch + .5 * f; sc('o', o); hot('o', .7 * f, .5 * f, .3 * f); ro('s', 0, u0sp(), 0); sc('s', 1 - .24 * ch + .3 * f, 1, 1 - .24 * ch + .3 * f); },
    rail() { const { ch, e, pr, sn, t, sh } = C, r = sn ? (1 - Math.exp(-e * 55)) * Math.exp(-e * 2.8) : 0, op = .4 * ss(0, .85, ch) + .4 * (sn ? Math.exp(-e * 22) : 0), j = ch * .04 * sh; mv('sl', -1.9 * r + .2 * ch, 0, 0); ro('sl', 0, 0, .13 * r); for (let i = 0; i < 2; i++) { const z = i ? 1 : -1; mv('r' + i, 0, j * Math.sin(t * 90 + i), z * op); hot('r' + i, (sn ? .85 * Math.exp(-e * 2.1) : 0), (sn ? .3 * Math.exp(-e * 2.6) : 0), .12 * ch); } for (let i = 0; i < 4; i++) { const o = sn ? ss(.45 + i * .1, .55 + i * .1, pr) : 1, k = 1 - o; hot('g' + i, .4 * ch - .02 * k, .3 * ch - .3 * k, .3 * ch - .22 * k); sc('g' + i, 1, 1 + .2 * ch, 1 + op * 1.1); } hot('gl', -.45 * (1 - ch), -.45 * (1 - ch), -.4 * (1 - ch)); sc('gl', 1, 1 + 1.6 * ch, 1 + 1.6 * ch); const a = sn ? ss(.16, .36, pr) : 0, b = sn ? ss(.44, .6, pr) : 1; if (sn && b <= 0) { mv('cp', -1.3 * a, 2.5 * hop(a * .75), 0); ro('cp', 0, 0, 4 * a); sc('cp', 1 - ss(.8, 1, a)); } else if (sn) { mv('cp', 0, 1.7 * (1 - back(b)), 0); sc('cp', .3 + .7 * eo(b * 2)); hot('cp', 0, .3 * hop(b), .25 * hop(b)); } },
    saw() { const { ch, pr, sn } = C, q = sn ? (pr - .44) / .3 : 1, l = sn ? ss(.3, .42, pr) * (1 - ss(.74, .82, pr)) : 0; ro('cl', 0, 0, .75 * Math.max(l, ss(.75, 1, ch) * .8, sn ? 1 - ss(.1, .3, pr) : 0)); ro('s', 0, u0sp(), 0); if (q < 0) hide('s'); else if (q < 1) { mv('s', 0, -1.7 * (1 - back(q)), 0); sc('s', .5 + .5 * eo(q)); } mv('s', .5 * ch, .12 * ch, 0); },
    laser() { const { ht, p, t, ch, sh } = C, h2 = ht * ht; mv('r', -.2 * Math.exp(-p * 3) * (ht > .02 ? 1 : 0), .02 * ht * sh * Math.sin(t * 80), 0); hot('r', .95 * h2, .16 * h2, .1 * h2); ro('pr', u0sp(), 0, 0); sc('pr', 1, 1 - .2 * ht, 1 - .2 * ht); const l = .75 + .25 * ch + .5 * ht + .12 * Math.sin(t * 40) * ht * sh; sc('ln', l); hot('ln', .3 * ht, .3 * ht, .3 * ht); for (let i = 0; i < 3; i++) { const o = Math.max(0, Math.sin(t * 16 - i * 1.4)) * ht; hot('g' + i, .4 * o - .25 * (1 - ht), .3 * o, .3 * o); } ro('f0', -.95 * ss(.3, .9, ht), 0, 0); ro('f1', .95 * ss(.3, .9, ht), 0, 0); hot('f0', .3 * h2, .08 * h2, 0); hot('f1', .3 * h2, .08 * h2, 0); },
    dump() { const { ch, sn, pr, t, sh } = C, a = sn ? clamp((pr - .5) / .13, 0, 1) : 1; if (a <= 0) return hide('tr'); const b = sn ? pr * C.gap - .63 * C.gap : 9, sq = b > 0 && b < 1.4 ? wob(b, 17, 4.5) : 0; mv('tr', 0, 15 * (1 - a * a), 0); ro('tr', 0, 0, .1 * (1 - a) + .3 * ss(.55, 1, ch) + .02 * ch * sh * Math.sin(t * 60)); mv('tr', -.7 * ss(.1, .7, ch), .04 * ch * sh * Math.sin(t * 75), 0); sc('tr', 1 + .1 * sq, 1 - .24 * sq, 1 + .1 * sq); const c = sn ? clamp((pr - .69) / .12, 0, 1) : 1; if (c <= 0) hide('bd'); else if (c < 1) { mv('bd', 0, 7 * (1 - c * c), 0); sc('bd', .8 + .2 * c); } const v = ch * (.5 + .5 * Math.sin(t * 40)); hot('tr', .06 * v, .04 * v, 0); },
    drone() { const { t, sn, ch, pr, sh } = C, u = C.u, x = extras(u, C.D); for (let i = 0; i < 12; i++) { const m = i < 5, k = m ? 's' + i : 'x' + (i - 5); if (!m && i - 5 >= x) { hide(k); hide('y' + (i - 5)); continue; } const q = load(m ? i : 15 + i); if (q < 0) { hide(k); if (m) hot('g' + i, .35, -.6, -.3); continue; } if (q < 1) { const o = back(q); if (m) { const p = S.piv[S.B[k]]; mv(k, -p[0] * .85 * (1 - o), .7 * hop(q), -p[2] * .85 * (1 - o)); hot('g' + i, .25, -.1, -.35); } sc(k, .15 + .85 * eo(q)); } else mv(k, .03 * sh * Math.sin(t * 50 + i) * ch, (.22 + .1 * Math.sin(t * 9 + i)) * ch, 0); } ro('s', 0, t * 2.4, 0); },
    sat() { const { ch, sn, pr, e, t } = C, aim = hop(clamp(ch / .8, 0, 1)), r = sn ? Math.exp(-e * 7) * (1 - Math.exp(-e * 60)) : 0, o = sn ? ss(.32, .82, pr) : 1; ro('s', 0, (1 - ss(0, .3, ch)) * Math.sin(t * .9) * .9, -1.05 * aim - (1 - ss(0, .2, ch)) * .38); mv('s', 0, .7 * ss(.55, 1, ch) - .5 * r, 0); sc('s', 1 + .16 * r, 1 - .3 * r, 1 + .16 * r); for (let i = 0; i < 2; i++) { const z = i ? 1 : -1; ro('p' + i, z * -1.15 * (1 - o), 0, 0); const v = (.16 + .12 * Math.sin(t * 12)) * (sn ? hop((pr - .4) / .5) : 0) + .1 * ch; hot('p' + i, .1 * v, .6 * v, 1.4 * v); } sc('o', .55 + .45 * o + .9 * ch + 1.2 * r); hot('o', ch * .4 + r, ch * .3 + r, ch * .2 + r); }
  };
  const u0sp = () => C.u.sp || 0;

  /* 몸통: 움츠릴 때 낮고 넓어지며 뒤로 당기고, 쏘면 뒤로 밀리며 길쭉해진다. h: 땅 위 높이(논리), fly: 떠 있는 만큼 */
  const X = { x: 0, y: 0, h: 0 };
  const FLY = (u, t) => u.id === 'heli' ? (u.hl || 0) + 9 + Math.sin(t * 2.4) * 3 + 62 * ss(0, 60, Math.hypot(u.ox || 0, u.oy || 0)) : 0; // 자리를 떠나면 차 위로 높이 뜬다
  function roam(u, dt) { // 헬기는 쏘는 목표 쪽으로 날아가고, 칠 차가 없으면 자리로 돌아온다
    const on = u.gx !== undefined && u.drop <= 0 && !(u.evo > 0) && !(drag.on && drag.from === u.cell) && u.cd < 1.6 && target(u, 0), k = Math.min(1, dt * (on ? 2.2 : 3)), w = on ? .72 : 0, a = G.t * 1.1 + u.cell; if (!on && !u.ox && !u.oy) return; u.ox = (u.ox || 0) + (((u.gx - u.x) * w + (on ? Math.cos(a) * 16 : 0)) - (u.ox || 0)) * k; u.oy = (u.oy || 0) + (((u.gy - u.y) * w + (on ? Math.sin(a) * 12 : 0)) - (u.oy || 0)) * k; if (!on && Math.hypot(u.ox, u.oy) < .5) u.ox = u.oy = 0;
  }
  function body(u, big, sq, wd, bk, jx, jy, pitch, yaw, fly) {
    const n = S.n; S.t.fill(0); S.r.fill(0); S.s.fill(1); S.hot.fill(0); const ca = Math.cos(u.aim), sa = Math.sin(u.aim), h = S.B.h * 3;
    POSE[u.id](); const px = S.t[h], py = S.t[h + 1]; S.t[h] = (jx - ca * bk) / 10 + ca * px * wd; S.t[h + 1] = py * sq; S.t[h + 2] = (jy - sa * bk) / 10 + sa * px * wd; S.r[h + 1] += yaw; S.r[h + 2] += pitch; S.s[h] *= wd; S.s[h + 1] *= sq; S.s[h + 2] *= wd; // 뿌리만 무기 전체 크기와 방향을 갖는다
    sc('m', big); sc('p', big); mv('p', -(u.ox || 0) / 10, gz(u.x, u.y) - gz(u.x + (u.ox || 0), u.y + (u.oy || 0)) - fly / 10, -(u.oy || 0) / 10); mv('kb', -Math.max(0, C.k) * .9 - C.ch * .3, 0, 0); bake();
  }
  function solve(u) { // 그리지 않고 지금 자세만 계산한다(발사 순간의 위치용)
    const d = typeof drag !== 'undefined' && drag.on && drag.from === u.cell, F = u.f, big = 1.12 * (1 + F * .06), sq = (1 - u.ch * .17 + clamp(u.k * .3, -.24, .3)) * big; X.x = d ? drag.x : u.x + (u.ox || 0); X.y = d ? drag.y : u.y + (u.oy || 0); const fly = FLY(u, G.t); X.h = 4 + cz(u.cell) + fly + (d ? 16 : 0); S = spec(u.id, F); sense(u); body(u, big, sq, big / Math.sqrt(sq / big), u.ch * 3.2 + u.k * 5, 0, 0, clamp(-u.ch * .1 + u.k * .3, -.3, .5), -u.aim + (u.dance > 0 ? Math.sin(G.t * 9 + u.cell) * .7 : 0), fly);
  }
  const at = (n, x, y, z, o) => { W0.set(x, y, z).applyMatrix4(S.W[S.B[n]]); o.x = X.x + W0.x * 10; o.y = X.y + W0.z * 10; o.z = (gz(X.x, X.y) - gz(o.x, o.y) + W0.y) * 10 + X.h; return o; }; // 무기 안의 점 → 논리 좌표
  function slotAt(k) { const a = S.slot[k], e = S.W[a.i].elements, p = S.piv[a.i], o = at(k, p[0], p[1], p[2], {}); W0.set(a.ax[0], a.ax[1], a.ax[2]).transformDirection(S.W[a.i]); o.dx = W0.x; o.dy = W0.z; o.dz = W0.y; o.sc = Math.hypot(e[0], e[1], e[2]) * a.k; o.key = 'shot|' + a.id + (S.f && a.id === 'nuke' ? '|' + S.f : ''); return o; }

  /* ---------- 발사 순간 ---------- */
  const MZ = { horn: ['h', 2.2, 2.1, 0], beam: 1, cone: 1, cop: 1, cam: ['r', 1.5, 3.4, 0], fire: ['h', 2.45, 2.1, 0], tow: ['bm', 1.08, 3.2, 0], zap: ['o', 0, 3.85, 0], rail: ['sl', 3.2, 2.3, 0], laser: ['ln', 2.5, 2.4, 0], saw: ['s', 0, 2.7, 0], dump: ['tr', 0, .6, 0], sat: ['o', 0, 6, 0] }, M = { x: 0, y: 0, z: 0 };
  function fire(u, a, D) { // 총구 위치(공용 객체)를 돌려준다. 이 뒤로 u.cd가 줄어드는 동안 되돌아오고 재장전한다
    u.sn = (u.sn | 0) + 1; u.ft = G.t; u.ix = 0; (u.sl || (u.sl = new Float32Array(28))).fill(0); u.ht = Math.min(1, (u.ht || 0) + (D.rate > 5 ? .075 : .3)); if (!MZ[u.id]) { M.x = u.x; M.y = u.y; M.z = 30 + cz(u.cell); return M; }
    solve(u); const i = (u.sn + 1) % 2, m = MZ[u.id]; if (u.id === 'beam') at('r' + i, 1.1, 2.15, i ? .8 : -.8, M); else if (u.id === 'cop') at('r' + i, 2.3, 2.02, i ? .5 : -.5, M); else if (u.id === 'cone') { Object.assign(M, slotAt('s0')); u.sl[0] = 1; } else at(m[0], m[1], m[2], m[3], M);
    if (G.demo && u.id !== 'cop') return M; const { x, y, z } = M, q = World.q < 2;
    switch (u.id) {
      case 'horn': fx('muzzle', x, y, z, a, 1.3, 'shock'); break; case 'cop': fx('muzzle', x, y, z, a, .7, 'gun'); if (q) { at('h', .1, 2.3, i ? .8 : -.8, W1); fx('casing', W1.x, W1.y, W1.z, a + (i ? PI / 2 : -PI / 2)); } break; case 'cam': at('fl', .1, 4.7, 0, W1); fx('hit', W1.x, W1.y, W1.z, '#ffffff', 2.2); break;
      case 'fire': if (u.sn % 2) fx('muzzle', x, y, z, a, 1, 'flame'); break; case 'rail': fx('muzzle', x, y, z, a, 2, 'rail'); at('sl', -2.2, 2.2, 0, W1); fx('backblast', W1.x, W1.y, W1.z, a + PI, 1); break; case 'zap': fx('hit', x, y, z, '#8ff0ff', 1.6); break; case 'laser': if (u.sn % 3 === 1) fx('hit', x, y, z, '#ff5a7a', .8); break;
      case 'cone': fx('dust', u.x, u.y, 1); break; case 'saw': fx('spark', x, y, z, 7, '#ffd98a', 1); break; case 'dump': fx('backblast', u.x, u.y, 8 + cz(u.cell), a + PI, 1.8); break; case 'sat': fx('ray', x, y, z, x, y, z + 520, 7, '#7fd4ff', .35); fx('hit', x, y, z, '#bfeaff', 2); break;
    } return M;
  }
  const W1 = { x: 0, y: 0, z: 0 };
  function launch(u, i, a, n) { // 꽂혀 있던 탄이 그 자리·방향·크기 그대로 떠난다. 돌려준 값은 missile()과 드론이 그대로 쓴다
    const D = stat(u), j = slotOf(u, i, D), k = nm(j); solve(u); if (!S.slot[k]) { S.slot[k] = S.slot.s0; } const o = slotAt(S.slot[k] === S.slot.s0 ? 's0' : k); if (!u.sl) u.sl = new Float32Array(28); u.sl[j] = 1 + i / Math.max(1, n); u.vn = n; if (u.id === 'lord') (u.lk || (u.lk = new Float32Array(7).fill(-9)))[j % 7] = G.t; if (i) u.kv += 3; if (u.id === 'drone') { fx('dust', o.x, o.y, .5); return o; }
    const h = .55 + .2 * Math.sin(i * 2.4), f = a + rnd(-1.5, 1.5), l = Math.hypot(h, 1), w = u.id === 'nuke' && !i; o.fx = Math.cos(f) * h / l; o.fy = Math.sin(f) * h / l; o.fz = 1 / l; o.go = D.go; o.v = w ? 90 : 210; o.gr = u.id === 'nuke' ? 0 : ['msl6', 'lord'].includes(u.id) || k[0] === 'k' ? .5 : 0; if (w) { o.fx = Math.cos(a) * .482; o.fy = Math.sin(a) * .482; o.fz = .876; } // 천천히 뜨는 만큼 목표 쪽으로 일찍 기울여 떨어지는 시각을 예전과 맞춘다
    if (D.go && D.go !== 'star') { if (!G.demo) { if (D.go === 'tire') fx('muzzle', o.x, o.y, o.z, Math.atan2(o.dy, o.dx), .4, 'flame'); else if (D.go === 'disc') fx('steam', o.x, o.y, o.z, .5); } } else if (!G.demo) { const s = D.go ? .5 : (w ? 2.4 : 1) * (D.t > 2 ? 1 : .8), b = 1.4 * o.sc * 10, H = Math.atan2(o.dy, o.dx); if (w) { for (let k = 0; k < 3; k++) fx('backblast', o.x, o.y, 8 + cz(u.cell), .5 + k * TAU / 3, 1.5); fx('smoke', o.x, o.y, 6 + cz(u.cell), 2.4); } else { fx('muzzle', o.x, o.y, o.z, H, s * .4, 'rocket'); fx('backblast', o.x - o.dx * b, o.y - o.dy * b, Math.max(4 + cz(u.cell), o.z - o.dz * b), H + PI, s); } } return o;
  }
  function fly(m, dt) { // 발사구를 곧게 빠져나온 뒤 부채꼴로 흩어진다. 그 다음은 missiles()의 유도가 맡는다
    if (m.t < .08 || m.t > .26) return; const k = Math.min(1, dt * 14); m.dx += (m.fx - m.dx) * k; m.dy += (m.fy - m.dy) * k; m.dz += (m.fz - m.dz) * k;
  }
  const size = m => m.sc * (1 + (m.gr || 0) * Math.min(1, m.t * 3));

  /* ---------- 그리기 ---------- */
  function inst(key) {
    if (!mat) mats(); const p = pools[key] || (pools[key] = { n: 0, a: [] }); let m = p.a[p.n++]; if (m) { m.visible = true; return m; }
    m = new THREE.SkinnedMesh(S.geo, mat.gun); const sk = m.sk = new THREE.Skeleton(S.bone, S.bone.map(() => I)); sk.update = function () { if (this.boneTexture) this.boneTexture.needsUpdate = true; }; const tie = o => { o.bindMode = 'detached'; o.bind(sk, I); return o; }; tie(m); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = mat.depth; m.add(tie(new THREE.SkinnedMesh(S.geo, mat.ink)));
    if (S.lum) { m.lum = tie(new THREE.SkinnedMesh(S.lum, mat.lum.clone())); skinKeep(m.lum.material); m.add(m.lum); } World.scene.add(m); p.a.push(m); return m;
  }
  const skinKeep = m => { m.onBeforeCompile = mat.lum.onBeforeCompile; m.customProgramCacheKey = mat.lum.customProgramCacheKey; };
  /* 재장전 소리: [시작 위상, 소리, 끝 위상(걸쇠), 구동음 위상]. 여러 대가 겹치면 하나만 낸다 */
  const RS = { msl1: [.44, 'missile', .82], msl2: [.44, 'missile', .82], msl6: [.44, 'missile', .86], cone: [.5, 'gun'], saw: [.46, 'gun'], tow: [0, '', .84, .4], cam: [0, '', 0, .26], rail: [0, '', .58, .18], sat: [.42, 'energy', 0, .34], dump: [.63, 'heavy'], lord: [.44, 'heavy', .86], nuke: [.44, 'heavy', .8, .3], drone: [.42, 'gun'] }; let sT = 0, sL = 0;
  function noise(u, pass) { const q = RS[u.id]; if (!q || G.demo || C.gap / speed() < .7) return; const n = performance.now(); if (q[0] && pass(q[0]) && n - sT > 420) { sT = sL = n; Snd.at(u.x, u.y); Snd.reload(q[1]); } else if (n - sL > 380 && q[2] && pass(q[2])) { sL = n; Snd.at(u.x, u.y); Snd.latch(); } else if (n - sL > 380 && q[3] && pass(q[3])) { sL = n; Snd.at(u.x, u.y); Snd.servo(); } }
  function step(u) { // 화면 시간만 쓰는 값: 달아오름, 회전, 쉬는 동안 마저 하는 재장전, 증기
    const dt = clamp(G.t - (u.lt ?? G.t), 0, .1), q = u.cd / (1 / stat(u).rate); u.lt = G.t; if (!dt) return; if (u.id === 'heli' && !G.demo) { roam(u, dt); if (REL) { const w = Math.max(0, lz(u.x + (u.ox || 0), u.y + (u.oy || 0)) - cz(u.cell)); u.hl = (u.hl || 0) + (w - (u.hl || 0)) * Math.min(1, dt * 5); } } if (u.sn && u.cd === u.pc) u.ix = (u.ix || 0) + dt * stat(u).rate; u.pc = u.cd; const old = u.ht || 0; u.ht = Math.max(0, old - dt * (u.id === 'fire' || u.id === 'laser' || u.id === 'cop' ? .45 : .8));
    u.sp = (u.sp || 0) + dt * (u.id === 'heli' ? 26 : u.id === 'laser' ? 1.5 + u.ht * 22 : u.id === 'saw' ? 2 + u.ch * 34 + Math.max(0, u.k) * 20 : 2.6 + u.ch * 22 + Math.max(0, u.k) * 26); sense(u); const a = u.pp ?? C.pr, b = C.pr; u.pp = b; const pass = v => a < v && b >= v; if (u.sn) noise(u, pass); if (G.demo || World.q > 1 || reduce) return;
    if (u.id === 'rail' && (pass(.12) || pass(.24) || pass(.34))) fx('steam', u.x - Math.cos(u.aim) * 14, u.y - Math.sin(u.aim) * 14, 34 + cz(u.cell), 1.5); else if (u.id === 'msl6' && pass(.42)) fx('steam', u.x - Math.cos(u.aim) * 18, u.y - Math.sin(u.aim) * 18, 32 + cz(u.cell), 1); else if (u.id === 'nuke' && (pass(.2) || pass(.42))) fx('steam', u.x, u.y, 12 + cz(u.cell), 2.2); else if (u.id === 'lord' && pass(.45)) fx('steam', u.x, u.y, 30 + cz(u.cell), 1.6); else if (u.id === 'dump' && pass(.63)) { fx('dust', u.x, u.y, 2.4); if (!G.demo) trauma(.06); } else if ((u.id === 'laser' || u.id === 'fire') && old > .35 && u.ht <= .35) fx('steam', u.x + Math.cos(u.aim) * 12, u.y + Math.sin(u.aim) * 12, 34 + cz(u.cell), 1.3); else if ((u.id === 'msl1' || u.id === 'msl2') && pass(.74)) fx('steam', u.x - Math.cos(u.aim) * 14, u.y - Math.sin(u.aim) * 14, 26 + cz(u.cell), .6);
  }
  function draw(u, x, y, h, fly, big, sq, wd, bk, jx, jy, pitch, yaw, white, glow) {
    step(u); S = spec(u.id, u.f); sense(u); body(u, big, sq, wd, bk, jx, jy, pitch, yaw, fly); const m = inst(u.id + '|' + u.f), B = m.sk.boneMatrices; m.children[0].visible = World.q < 2; /* 가장 낮은 화질에서는 외곽선을 뺀다 */ m.material = white ? mat.hit : mat.gun; m.position.set(x / 10, gz(x, y) + h / 10, y / 10);
    for (let i = 0; i < S.n; i++) { const e = S.W[i].elements, o = i * 16, q = i * 3; for (let k = 0; k < 16; k++) B[o + k] = e[k]; B[o + 3] = S.hot[q]; B[o + 7] = S.hot[q + 1]; B[o + 11] = S.hot[q + 2]; } if (m.lum) m.lum.material.color.setRGB(glow, glow, glow);
    if (u.id === 'tow') { X.x = x; X.y = y; X.h = h; rope(u); }
  }
  function end() { for (const k in pools) { const p = pools[k]; for (let i = p.n; i < p.a.length; i++) p.a[i].visible = false; p.n = 0; } }

  /* 갈고리: 줄 끝이 실제로 날아가 걸고, 감아 돌아온다 */
  const HA = { x: 0, y: 0, z: 0 }, HB = { x: 0, y: 0, z: 0 }; let rp = false;
  function rope(u) {
    const f = u.hk; if (!f) return; at('bm', 1.08, 4.1, 0, HA); const el = G.t - u.ft; let k; if (f.tg && !f.tg.dead) { const p = pos(f.tg.s, f.tg.off); f.x = p.x; f.y = p.y; f.z = 16 + p.h; }
    if (el < .24) { k = Math.min(1, el / .12); k = 1 - (1 - k) * (1 - k); } else { f.tg = null; if (f.p === undefined) f.p = Math.min(.6, C.p * .24 / el); k = 1 - ss(f.p, .84, C.pr); if (k <= .02) { u.hk = null; u.hr = G.t; return; } } const sag = el < .24 ? 0 : hop(k) * 16;
    HB.x = lerp(HA.x, f.x, k); HB.y = lerp(HA.y, f.y, k); HB.z = lerp(HA.z, f.z, k) + hop(k) * 14 - sag; u.dw = (u.dw || 0) + (el < .12 ? -.6 : el > .24 ? .5 : 0);
    const c = Models.put('shot|hook', HB.x, HB.y, HB.z, -Math.atan2(HB.y - HA.y, HB.x - HA.x), 1.5); c.rotation.z = el < .24 ? 1.35 : .8 + .3 * Math.sin(G.t * 14);
    if (!rp) { rp = true; Models.def('rope', new Build().cyl(0, 0, 0, 1, 1, 1, '#3b3a48', 'x', 7).geo(), ropeM, { sh: 1 }); } const y0 = gz(HA.x, HA.y) + HA.z / 10, y1 = gz(HB.x, HB.y) + HB.z / 10, dx = (HB.x - HA.x) / 10, dy = y1 - y0, dz = (HB.y - HA.y) / 10, L = Math.hypot(dx, dy, dz) || .01, r = Models.put('rope', (HA.x + HB.x) / 2, (HA.y + HB.y) / 2, 0); r.position.y = (y0 + y1) / 2; r.rotation.y = -Math.atan2(dz, dx); r.rotation.z = Math.asin(clamp(dy / L, -1, 1)); r.scale.set(L, .11, .11);
  }
  const cast = (u, tg, p) => { u.hk = { tg, x: p.x, y: p.y, z: 16 + (p.h || 0) }; }; // 갈고리를 던진다

  /* 자리에서 떠나 도로로 나가는 것들: 처음 잠깐은 무기 자리에서 도로까지 이어 그린다 */
  const away = (u, e, up) => { const s = specs[u.id + '|' + u.f]; solve(u); const n = u.id === 'dump' ? 'h' : 's', p = u.id === 'dump' ? [0, 0, 0] : S.piv[S.B.s], o = at(n, p[0], p[1], p[2], {}); o.w = -u.aim; o.up = up; o.f = u.f; o.k = 1.12 * (1 + u.f * .06); e.fr = o; return s; };
  const turn = (a, b, k) => a + (mod(b - a + PI, TAU) - PI) * k;
  function truck(e, p) { // 덤프: 자리에서 튀어 나가 도로에 내려앉는다
    const o = e.fr, k = o ? clamp(e.t / .5, 0, 1) : 1, w = -p.a + PI, key = 'shot|dump' + (o && o.f ? '|' + o.f : ''); if (k >= 1) { const m = Models.put(key, p.x, p.y, p.h, w, 1.3); m.position.y += Math.abs(Math.sin(e.t * 26)) * .12; m.rotation.z = .05 * Math.sin(e.t * 19); return; }
    const q = k * k * (1.6 - .6 * k), m = Models.put(key, lerp(o.x, p.x, q), lerp(o.y, p.y, q), lerp(o.z, p.h, q) + hop(k) * o.up, turn(o.w, w, ss(.15, .9, k)), lerp(o.k, 1.3, k)); m.rotation.z = .55 * Math.cos(k * PI) * (k < .5 ? 1 : .6);
  }
  function blade(e, p) { // 톱날: 돌던 자리에서 튀어 나가 1차로를 거슬러 달린다
    const o = e.fr, k = o ? clamp(e.t / .38, 0, 1) : 1, key = 'shot|saw' + (o && o.f ? '|' + o.f : ''), z = 37 + p.h, q = k * (1.6 - .6 * k), m = o && k < 1 ? Models.put(key, lerp(o.x, p.x, q), lerp(o.y, p.y, q), lerp(o.z, z, q) + hop(k) * o.up, e.t * 30, lerp(o.k, 1.5, k)) : Models.put(key, p.x, p.y, z, e.t * 30, 1.5); if (k < 1) m.rotation.x = hop(k) * .8;
  }
  function drone(e) { const k = Math.min(1, e.t / .5), v = e.tg && !e.tg.dead ? pos(e.tg.s, e.tg.off) : null, w = v ? -Math.atan2(v.y - e.y, v.x - e.x) : e.a, m = Models.put(e.key || 'shot|drone', e.x, e.y, e.z || 40, turn(e.yw ?? w, w, k), (e.sc || .5) * (1 + .25 * k)); m.rotation.z = e.t > .55 ? -.7 * Math.min(1, (e.t - .55) * 5) : .12 * Math.sin(e.t * 20); }
  function lob(e) { const k = e.t / .5, z0 = e.z0 || 26, m = Models.put(e.key || 'conep', e.x0 + (e.x - e.x0) * k, e.y0 + (e.y - e.y0) * k, z0 + (8 - z0) * k + Math.sin(k * PI) * 90, 0, e.sc || 1); m.rotation.x = e.t * 15; }
  return { fire, launch, stepOf, fly, size, draw, end, cast, away, truck, blade, drone, lob, FLY, muzzle: M, _: { spec, solve, slotOf, specs, pools } };
})();
