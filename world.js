// 입체 지형, 도로, 조명, 카메라. 논리 좌표 10 = 월드 1. 논리 (x, y, z) → 월드 (x/10, 지면+z/10, y/10)
// 맵 하나의 모양·색·소품은 maps.js의 MAPS에 있고, 여기는 그것을 받아 길을 깔고 땅을 만드는 공용 엔진이다
THREE.ColorManagement.legacyMode = false;
const lerp = (a, b, k) => a + (b - a) * k, sstep = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

/* ---------- 지금 맵의 도로. Plan.use(맵)이 아래 값을 통째로 갈아 끼운다 ---------- */
const S0 = 60;                                  // 화면 앞쪽 여유(월드)
let MAP = null, LEN = 1700, OUT = 1750, PATH = null, CELLS = [], STAGE = [[0, 12], [0, 20], [0, 28]]; // LEN: 전투 구간 길이, OUT: 터널 안으로 사라지는 지점, STAGE: 맵 단계별로 열린 무기 자리
// 높이 규칙: 모든 논리 z 는 기준면 HZ(x, z) 위로 잰다. 평지 맵은 HZ 가 곧 땅이고, 입체 맵(REL)은 HZ = 0 에 절대 높이를 쓴다. 날아가는 것이 땅을 따라 출렁이지 않게 하려는 것이다
let HZ = () => 0, LG = null, REL = null;        // LG: 고가도로 높이표(없으면 null), REL: 입체 지형 표(relief.js, 없으면 null)
const HZof = m => m.base || (Relief.is(m) ? () => 0 : (x, z) => m.hz(z));
const LGW = 120, LGH = 180, LGX = 60, LGZ = 110;
function roadAt(w) { // w: 월드 거리. l: 땅에서 뜬 높이(고가)
  const f = Math.min(PATH.n - 1.001, Math.max(0, (w + S0) / PATH.L * PATH.n)), i = Math.floor(f), k = f - i, a = PATH.P[i], b = PATH.P[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), l: lerp(a.l, b.l, k), b: a.b, f: a.f, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d, sl: (b.y - a.y) / d };
}
function pos(s, off) { const p = roadAt(s / 10), l = off - 30; return { x: p.x * 10 - p.dz * l, y: p.z * 10 + p.dx * l, a: Math.atan2(p.dz, p.dx), h: p.l * 10, sl: p.sl, b: p.b, f: p.f }; } // h: 기준면 위 길 높이(논리), sl: 오르막 기울기, b: 다리 위면 1, f: 부서진 차가 떨어지는 쪽(다리의 fall)
const gz = (x, y) => HZ(x / 10, y / 10), cz = i => CELLS[i] && CELLS[i].h || 0, cellXY = i => ({ x: CELLS[i].x, y: CELLS[i].y });
const lz = (x, y) => { if (REL) return (Relief.top(REL, x / 10, y / 10) - gz(x, y)) * 10; if (!LG) return 0; const i = Math.round(x / 10 + LGX), j = Math.round(y / 10 + LGZ); return i < 0 || j < 0 || i >= LGW || j >= LGH ? 0 : LG[j * LGW + i] * 10; }; // 이 자리에서 맨 위에 보이는 면(길·다리·받침대·땅·물)의 높이(논리)
const fz = (x, y, z) => { if (!REL) return LG && z > 40 ? lz(x, y) : 0; const t = lz(x, y); return z > t - 24 ? t : (Relief.low(REL, x / 10, y / 10) - gz(x, y)) * 10; }; // 높이 z 에서 떨어지는 것이 닿을 바닥. 다리 밖이나 아래면 저 밑의 땅·물
const wet = (x, y) => !!REL && REL.wy !== null && Relief.low(REL, x / 10, y / 10) <= REL.wy + .02; // 그 바닥이 물인가
const roadGap = (x, y) => { let b = 1e9; for (let i = PATH.i0; i <= PATH.i1; i += 6) { const p = PATH.P[i]; b = Math.min(b, (p.x * 10 - x) ** 2 + (p.z * 10 - y) ** 2); } return Math.sqrt(b); }; // 도로 가운데까지 거리(논리)
const Plan = (() => {
  const line = (Q, x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 8); for (let i = 0; i < n; i++) Q.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n)]); };
  const arc = (Q, cx, cz, r, a, b) => { const n = Math.ceil(Math.abs(b - a) * r * 8); for (let i = 0; i < n; i++) { const q = lerp(a, b, i / n); Q.push([cx + Math.cos(q) * r, cz + Math.sin(q) * r]); } };
  function round(W) { // 꺾은선 [x, z, 모서리 반지름]을 둥글게 잇는다. 앞뒤로 60씩 곧게 늘인다
    const ext = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / d * S0, a[1] + (a[1] - b[1]) / d * S0]; }, n = W.length, A = [ext(W[0], W[1]), ...W, ext(W[n - 1], W[n - 2])], Q = []; let p = A[0];
    for (let i = 1; i < A.length - 1; i++) {
      const b = A[i], c = A[i + 1], a = A[i - 1], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], U = Math.hypot(...u), V = Math.hypot(...v), t = Math.PI - Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / U / V))); if (!b[2] || t < .01) continue;
      const g = b[2] * Math.tan(t / 2), s = [b[0] + u[0] / U * g, b[1] + u[1] / U * g], cr = u[0] * v[1] - u[1] * v[0], m = [v[0] / V + u[0] / U, v[1] / V + u[1] / U], M = Math.hypot(...m), k = b[2] / Math.cos(t / 2), o = [b[0] + m[0] / M * k, b[1] + m[1] / M * k], a0 = Math.atan2(s[1] - o[1], s[0] - o[0]); line(Q, ...p, ...s); arc(Q, ...o, b[2], a0, a0 + (cr < 0 ? t : -t)); p = [b[0] + v[0] / V * g, b[1] + v[1] / V * g];
    } const e = A[A.length - 1]; line(Q, ...p, ...e); Q.push(e); return Q;
  }
  function path(m) {
    const Q = m.path ? m.path((...a) => line(Q0, ...a), (...a) => arc(Q0, ...a), Q0 = []) || Q0 : round(m.way), D = [0]; for (let i = 1; i < Q.length; i++) D.push(D[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const L = D[D.length - 1], n = 1400, P = []; let k = 0;
    for (let i = 0; i <= n; i++) { const d = i / n * L; while (k < D.length - 2 && D[k + 1] < d) k++; const f = (d - D[k]) / (D[k + 1] - D[k]), x = lerp(Q[k][0], Q[k + 1][0], f), z = lerp(Q[k][1], Q[k + 1][1], f); P.push({ x, y: 0, z, l: 0, b: 0 }); }
    for (let r = 0; r < 24; r++) for (let i = 1; i < n; i++) { P[i].x += ((P[i - 1].x + P[i + 1].x) / 2 - P[i].x) * .5; P[i].z += ((P[i - 1].z + P[i + 1].z) / 2 - P[i].z) * .5; }
    const len = m.len || Math.round((L - S0 * 2) / 5) * 50, w = i => i / n * L - S0, r = { n, L, P, len, i0: Math.floor(S0 / L * n), i1: Math.min(n, Math.ceil((S0 + len / 10) / L * n)) };
    if (Relief.is(m)) { Relief.path(m, r); return r; }
    if (m.lift) { let c = null; for (let i = 0; i < n && !c; i += 3) for (let j = i + 90; j < n; j += 3) if (Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z) < 1) { c = [i, j]; break; } r.cross = c && c.map(w); for (let i = 0; i <= n; i++) P[i].l = m.lift(w(i), r.cross || [0, 0]); } // 길이 자기 위를 지나는 곳을 찾아 들어 올린다
    const hz = HZof(m); for (const p of P) p.y = hz(p.x, p.z) + p.l; return r;
  } let Q0;
  function cells(m, R) { // 길가의 빈 땅을 찾아 무기 자리를 배치한다
    const c = { x0: -24.5, x1: 24.5, z0: -48, z1: 32, min: 8.8, max: 16, gap: 5.5, n: 28, ...m.cells }; if (c.list) return c.list.map(([x, z, y, o]) => ({ x: x * 10, y: z * 10, a: 0, h: y ? y * 10 : 0, ...o })); const near = (x, z) => { let b = 1e9, k = 0; for (let i = 0; i <= R.n; i += 8) { const p = R.P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; k = i; } } return [Math.sqrt(b), k / R.n * R.L - S0]; }, C = [], O = [];
    const under = (x, z) => { if (!R.lift) return false; for (let d = 1; d < 10; d++) { const l = R.lift[Math.round(z + d + LGZ) * LGW + Math.round(x + LGX)]; if (l && l * .92 > d - 3) return true; } return false; }; // 고가에 가려 안 보이는 자리는 뺀다
    for (let z = c.z1; z >= c.z0; z -= .5) for (let x = c.x0; x <= c.x1; x += .5) { const [d, w] = near(x, z); if (d < c.min || d >= c.max || (c.ok && !c.ok(x, z, d)) || under(x, z)) continue; const o = { x, z, d, w }; o.q = c.q ? c.q(o) : d; C.push(o); }
    C.sort((a, b) => a.q - b.q); for (const k of C) if (O.every(o => Math.hypot(o.x - k.x, o.z - k.z) >= c.gap)) O.push(k); const ord = c.ord || (o => o.w + o.d * 2); O.sort((a, b) => ord(a) - ord(b)); return O.slice(0, c.n).map(o => ({ x: o.x * 10, y: o.z * 10, a: 0 }));
  }
  const road = m => m.plan || (m.plan = { R: path(m) }); // 길만 (약도용)
  function make(m) { // 땅 높이표와 무기 자리까지. 처음 쓸 때 한 번만 계산한다
    const p = road(m); if (p.C) return p; const R = p.R; if (m.lift && !R.rel) { const g = R.lift = new Float32Array(LGW * LGH); for (let j = 0; j < LGH; j++) for (let i = 0; i < LGW; i++) { const x = i - LGX, z = j - LGZ; let b = 40; for (let k = 0; k <= R.n; k += 6) { const p = R.P[k]; if (p.l < .15) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; g[j * LGW + i] = p.l; } } } }
    const C = R.rel ? Relief.make(m, R) : cells(m, R), a = m.open || [12, 20], n = C.length; return Object.assign(p, { C, S: [[0, Math.min(a[0], n)], [0, Math.min(a[1], n)], [0, n]] });
  }
  function use(m) { const p = make(m); MAP = m; HZ = HZof(m); REL = p.R.T || null; PATH = p.R; LEN = p.R.len; OUT = LEN + 50; LG = p.R.lift || null; CELLS = p.C; STAGE = p.S; }
  return { use, make, road };
})();

/* ---------- 카툰 재질: 부드러운 음영 단계, 둥근 하이라이트, 가장자리 빛. 외곽선은 뒤집은 껍데기로 그린다 ---------- */
const RAMPT = (() => { const n = 128, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const u = i / (n - 1), v = .58 * sstep(.5, .56, u) + .42 * sstep(.7, .78, u); d.set([v * 255, v * 255, v * 255, 255], i * 4); } const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
function toon({ roughness, metalness, envMapIntensity, flatShading, shine = 0, ...o }) {
  const m = new THREE.MeshToonMaterial({ gradientMap: RAMPT, ...o });
  if (shine) { m.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <output_fragment>', `vec3 vd = normalize(vViewPosition); float rim = smoothstep(.62, .8, 1. - saturate(dot(vd, normal))); outgoingLight += rim * .16 * (diffuseColor.rgb + .25);
  #if NUM_DIR_LIGHTS > 0
  float sp = pow(saturate(dot(normal, normalize(directionalLights[0].direction + vd))), 34.); outgoingLight += smoothstep(.42, .55, sp) * ${shine.toFixed(2)};
  #endif
  #include <output_fragment>`); }; m.customProgramCacheKey = () => 'shine' + shine; } return m;
}
const INKM = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: .00085 } }, vertexShader: 'attribute vec3 on;uniform float w;void main(){vec3 q=position,n=on;\n#ifdef USE_INSTANCING\nq=(instanceMatrix*vec4(q,1.)).xyz;n=mat3(instanceMatrix)*n;\n#endif\nvec4 v=modelViewMatrix*vec4(q,1.);v.xyz+=normalize(normalMatrix*n)*w*-v.z;gl_Position=projectionMatrix*v;}', fragmentShader: 'void main(){gl_FragColor=vec4(.13,.1,.17,1.);}' });
function softN(g) { // 같은 자리 정점의 법선을 평균내어 외곽선이 갈라지지 않게 한다
  if (g.attributes.on) return g; const p = g.attributes.position.array, n = g.attributes.normal.array, M = new Map(), K = [], o = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] * 200) + ',' + Math.round(p[i + 1] * 200) + ',' + Math.round(p[i + 2] * 200); let a = M.get(k); if (!a) M.set(k, a = [0, 0, 0]); a[0] += n[i]; a[1] += n[i + 1]; a[2] += n[i + 2]; K.push(a); }
  K.forEach((a, i) => { const l = Math.hypot(...a) || 1; o.set([a[0] / l + 1e-4, a[1] / l, a[2] / l], i * 3); }); g.setAttribute('on', new THREE.BufferAttribute(o, 3)); return g;
}
const inked = m => { const o = m.isInstancedMesh ? new THREE.InstancedMesh(softN(m.geometry), INKM, m.count) : new THREE.Mesh(softN(m.geometry), INKM); if (m.isInstancedMesh) o.instanceMatrix = m.instanceMatrix; m.add(o); return m; };

/* ---------- 도형 조립기: 여러 도형을 정점 색으로 합쳐 한 번에 그린다 ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), C = new THREE.Color(col);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const a = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(n[i]); } for (let i = 0; i < a.length / 3; i++) this.c.push(C.r, C.g, C.b); return this;
  }
  box(x, y, z, w, h, d, col, rx, ry, rz) { return this.add(G0.box, col, x, y, z, rx || 0, ry || 0, rz || 0, w, h, d); }
  rb(x, y, z, w, h, d, col, r = .12, rx, ry, rz) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); const e = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, d - 2 * r), bevelThickness: r, bevelSize: r, bevelSegments: 2, steps: 1 }); e.translate(0, 0, -d / 2 + r); return this.add(e, col, x, y, z, rx, ry, rz); }
  cyl(x, y, z, r0, r1, h, col, axis = 'y', seg = 16) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), col, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? -Math.PI / 2 : 0); }
  ball(x, y, z, r, col, sy = 1) { return this.add(new THREE.SphereGeometry(r, 16, 12), col, x, y, z, 0, 0, 0, 1, sy, 1); }
  ext(pts, w, col, z = 0, bev = .1) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), e = new THREE.ExtrudeGeometry(s, { depth: Math.max(.02, w - bev * 2), bevelThickness: bev, bevelSize: bev, bevelSegments: 3 }); e.translate(0, 0, -w / 2 + bev); return this.add(e, col, 0, 0, z); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const G0 = { box: new THREE.BoxGeometry(1, 1, 1) };

const World = (() => {
  let ren, scene, camera, sun, hemi, root, heat, PORTAL = 169, DG = null, R = Math.random, LOW = false, ready = false, st = 0; const T = new THREE.Vector3(), V = new THREE.Vector3(), anims = [];
  const pads = [], view = { cd: 0, ins: [0, 0, 0, 0], d: 80, tx: 0, tz: -8, ty: 1, fy: 0, w: 1, h: 1, fx: 0, fz: 0, k: 0 };

  /* ---------- 지형 ---------- */
  const { hash, noise, fbm } = Terra;
  function near(x, z) { if (REL) return REL.near(x, z); let b = 1e9, bi = 0; for (let i = 0; i <= PATH.n; i += 10) { const p = PATH.P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) { b = d; bi = i; } } return { d: Math.sqrt(b), h: HZ(x, z), w: bi / PATH.n * PATH.L - S0 }; }
  const height = (x, z, q = near(x, z)) => REL ? REL.ground(x, z, q) : MAP.height(x, z, q, K);
  const hill = (m, q, top, grow, lo, hi) => q.w > PORTAL + 2.5 ? Math.max(m, lerp(m, q.h + top + sstep(PORTAL, PORTAL + 26, q.w) * grow, 1 - sstep(lo, hi, q.d))) : m; // 터널이 뚫린 언덕
  const tex = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
  const grain = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; const s = 1 + Math.random() * 2; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };

  function mold(S) { // 입체 맵의 땅 그물: 싸움터는 촘촘하게, 먼 곳은 성기게. 네모는 3각형 12만 개를 넘지 않는다
    const ax = (a, b, c, d, n, m) => { const o = []; for (let i = m; i > 0; i--) o.push(lerp(b, a, (i / m) ** 1.6)); for (let i = 0; i <= n; i++) o.push(lerp(b, c, i / n)); for (let i = 1; i <= m; i++) o.push(lerp(c, d, (i / m) ** 1.6)); return o; }, X = ax(-144, -36, 37, 156, LOW ? 104 : 158, LOW ? 14 : 20), Z = ax(-178, -68, 57, 122, LOW ? 140 : 216, LOW ? 14 : 20), n = X.length, g = new THREE.BufferGeometry(), P = new Float32Array(n * Z.length * 3), U = new Float32Array(n * Z.length * 2), I = [];
    Z.forEach((z, j) => X.forEach((x, i) => { const k = j * n + i; P.set([x, 0, z], k * 3); U.set([(x + S / 2 - 6) / S, 1 - (z + S / 2 + 28) / S], k * 2); if (i && j) I.push(k - n - 1, k - 1, k - n, k - 1, k, k - n); })); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  function strata(m, o) { // 가파른 면을 지층 무늬로 칠한다. 정점 간격과 상관없이 또렷하다. o: { cols, h 층 두께, from 가파름 0~1, wave }
    const c = o.cols.slice(0, 6).map(k => new THREE.Color(k)); while (c.length < 6) c.push(c[c.length % o.cols.length]); m.onBeforeCompile = s => { Object.assign(s.uniforms, { sC: { value: c }, sP: { value: new THREE.Vector4(o.h || 1.5, Math.min(6, o.cols.length), o.from ?? .3, o.wave ?? 1) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sW,sN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nsW=position;sN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 sW,sN;uniform vec3 sC[6];uniform vec4 sP;float sh(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float sn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}').replace('#include <color_fragment>', `#include <color_fragment>
        float sk=smoothstep(sP.z,sP.z+.07,1.-normalize(sN).y+(sn(sW.xz*.9)-.5)*.12);if(sk>0.){float v=sW.y/sP.x+(sn(sW.xz*.16)*1.6+sn(sW.xz*.6)*.35)*sP.w,b=mod(floor(v)+60.,sP.y),f=fract(v);vec3 k=sC[0];for(int i=1;i<6;i++)if(float(i)<=b+.5)k=sC[i];
        float al=abs(sN.x)>abs(sN.z)?sW.z:sW.x,cr=sn(vec2(al*1.5,floor(v)*7.3));k*=1.-.17*smoothstep(.16,.06,f)-.13*smoothstep(.07,.03,abs(cr-.5));k*=.95+.1*step(.55,sn(vec2(al*.45+floor(v)*3.1,floor(v))));diffuseColor.rgb=mix(diffuseColor.rgb,k,sk);}`); }; m.customProgramCacheKey = () => 'strata'; return m;
  }
  function terrain() {
    const N = LOW ? 130 : 190, S = 300, g = REL ? mold(S) : new THREE.PlaneGeometry(S, S, N, N); if (!REL) { g.rotateX(-Math.PI / 2); g.translate(6, 0, -28); } const p = g.attributes.position, col = new Float32Array(p.count * 3), C = new THREE.Color(), Q = [], old = REL && REL.mesh;
    if (old) { p.array.set(old.y); g.computeVertexNormals(); col.set(old.c); } else {
    for (let i = 0; i < p.count; i++) { const q = near(p.getX(i), p.getZ(i)); Q.push(q); p.setY(i, height(p.getX(i), p.getZ(i), q)); } g.computeVertexNormals(); const nm = g.attributes.normal, paint = (MAP.paint || (P => { const a = P('#8ec95a'); return C => C.copy(a); }))(k => new THREE.Color(k), K);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = fbm(x * .07, z * .07); paint(C, x, p.getY(i), z, f, 1 - nm.getY(i), Q[i]); const v = .86 + f * .28; col.set([C.r * v, C.g * v, C.b * v], i * 3); } if (REL) REL.mesh = { y: p.array.slice(), c: col.slice() }; } // 다시 올 때는 계산해 둔 땅을 쓴다
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); let map; if (MAP.ground) { const z = LOW ? 1024 : 2048; map = tex(z, z, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.save(); c.scale(w / S, h / S); c.translate(S / 2 - 6, S / 2 + 28); MAP.ground(c, K); c.restore(); grain(c, w, h, 9000, .05); }); } // 월드 좌표로 그리는 땅 그림(논, 보도 등)
    else { map = tex(256, 256, (c, w, h) => { c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, w, h); grain(c, w, h, 4000, .05); }); map.repeat.set(70, 70); }
    const m = new THREE.Mesh(g, MAP.strata ? strata(toon({ vertexColors: true, map }), MAP.strata) : toon({ vertexColors: true, map, roughness: 1, envMapIntensity: .5 })); m.receiveShadow = true; m.castShadow = !LOW; root.add(m);
  }
  function ribbon(o0, o1, dy, w0, w1, mat, step = 1, vs = 1 / 40) {
    const P = [], U = [], I = []; let k = 0; for (let w = w0; w <= w1 + .001; w += step) { const p = roadAt(w); for (const [o, u] of [[o0, 0], [o1, 1]]) { P.push(p.x - p.dz * o, p.y + dy, p.z + p.dx * o); U.push(u, w * vs); } if (k) I.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2); k++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m); return m;
  }
  function wall(o, y0, y1, w0, w1, col, step = 2, th = .3, b = new Build()) { let i = 0; for (let w = w0; w < w1; w += step, i++) { const p = roadAt(w + step / 2); b.box(p.x - p.dz * o, p.y + (y0 + y1) / 2, p.z + p.dx * o, step * 1.04, y1 - y0, th, Array.isArray(col) ? col[i % col.length] : col, 0, -Math.atan2(p.dz, p.dx), Math.atan(p.sl)); } return b; }
  const std = o => toon({ vertexColors: true, roughness: .75, ...o }), lit = o => new THREE.MeshBasicMaterial({ vertexColors: true, ...o }); // lit: 스스로 빛나는 재질
  function mesh(b, mat = std(), cast = true) { const m = new THREE.Mesh(b.geo(), mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; }

  function road() {
    const r = { base: '#5b5f6e', wear: 'rgba(20,20,22,.17)', line: '#f4f4ee', yel: '#f5b916', wall: '#c6c4bb', top: '#e8b417', rail: '#d9dee0', post: '#8f979a', heat: .34, ...MAP.road }, gt = { name: KE('정속 터널', 'SLOWPOKE TUNNEL'), bg: '#7b7466', col: '#bdb8ab', arch: '#8d877a', light: '#ffc36b', ...MAP.gate };
    const HW = 5.9, asphalt = tex(512, 2048, (c, w, h) => {
      const X = o => (o + HW) / (HW * 2) * w; c.fillStyle = r.base; c.fillRect(0, 0, w, h); grain(c, w, h, 14000, .05); if (r.skin) r.skin(c, w, h, X);
      for (const o of [-3, 0, 3]) { c.fillStyle = r.wear; c.fillRect(X(o - .95), 0, 26, h); c.fillRect(X(o + .35), 0, 26, h); }
      for (let i = 0; i < 9; i++) { c.strokeStyle = 'rgba(25,25,27,.5)'; c.lineWidth = 3; c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let j = 0; j < 6; j++) c.lineTo(x += Math.random() * 40 - 20, y += 30); c.stroke(); }
      c.fillStyle = r.line; c.fillRect(X(4.62), 0, 8, h); c.fillStyle = r.yel; c.fillRect(X(-4.72), 0, 9, h); c.fillStyle = r.line; for (const o of [-1.5, 1.5]) for (let i = 0; i < 4; i++) c.fillRect(X(o) - 4, i * h / 4, 8, h / 7);
      c.textAlign = 'center'; c.textBaseline = 'middle'; const T = (t, o, y, s) => { c.save(); c.translate(X(o), y); c.scale(1, 2.3); c.font = s + 'px "Black Han Sans","Noto Sans KR",sans-serif'; c.fillText(t, 0, 0); c.restore(); }; T(KE('추월', 'PASS'), -3, 430, 48); T(KE('차로', 'ONLY'), -3, 560, 48); T('1', -3, 285, 58); T('2', 0, 285, 58); T('3', 3, 285, 58);
    });
    const mat = toon({ map: asphalt, roughness: .82 }); ribbon(-HW, HW, .06, -S0, Math.min(PATH.L - S0 - 1, PORTAL + 60), mat);
    const conc = std({ roughness: .9 }); mesh(wall(-HW - .25, -.4, 1, -S0, PORTAL + 1, r.wall, 2, .5), conc); mesh(wall(-HW - .25, 1, 1.12, -S0, PORTAL + 1, r.top, 2, .3), r.glow ? lit() : conc, false);
    const rail = new Build(); for (const [y0, y1] of [[.55, .85], [.98, 1.08]]) wall(HW + .15, y0, y1, -S0, PORTAL + 1, r.rail, 2, .14, rail); for (let w = -S0; w < PORTAL; w += 4) { const p = roadAt(w); rail.box(p.x - p.dz * (HW + .3), p.y + .5, p.z + p.dx * (HW + .3), .16, 1.1, .16, r.post); } mesh(rail, std({ metalness: .6, roughness: .35 }));
    if (r.glow) mesh(wall(HW + .15, 1.08, 1.2, -S0, PORTAL + 1, r.glow, 2, .3), lit(), false);
    // 물을 건너는 다리
    if (MAP.bridge) { let a = null; const br = new Build(); for (let w = -S0; w < PORTAL + 1; w++) { const on = MAP.bridge(roadAt(w)); if (on && a === null) a = w - 1; if (a !== null && (!on || w >= PORTAL)) { wall(0, -1.5, 0, a, w + 1, '#b7b4aa', 1.5, HW * 2 + 1, br); for (let v = a + 5; v < w; v += 8) { const p = roadAt(v); for (const o of [-3.5, 3.5]) br.cyl(p.x - p.dz * o, p.y - 5, p.z + p.dx * o, .9, .8, 9, '#a9a69c'); } a = null; } } if (br.p.length) mesh(br, conc); }
    if (LG) { // 고가: 상판, 옆면, 기둥. 낮은 곳은 흙벽으로 땅까지 막는다
      const b = new Build(), d = r.deck || ['#8a86a8', '#6d6990', '#a8a4c4']; for (let w = -S0; w < PORTAL; w += 1.5) { const p = roadAt(w + .75); if (p.l < .12) continue; const lo = p.l < 2.6 ? p.l + .5 : 1.1, a = -Math.atan2(p.dz, p.dx), t = Math.atan(p.sl); b.box(p.x, p.y - lo / 2 - .02, p.z, 1.6, lo, HW * 2 + .9, d[0], 0, a, t); if (p.l >= 2.6) b.box(p.x, p.y - .5, p.z, 1.6, .5, HW * 2 + 1.5, d[2], 0, a, t); }
      for (let w = -S0 + 4; w < PORTAL; w += 9) { const p = roadAt(w); if (p.l < 2.6) continue; let ok = 1; for (let i = 0; i <= PATH.n; i += 6) { const q = PATH.P[i]; if (q.l < p.l - 2 && Math.hypot(q.x - p.x, q.z - p.z) < 8.6) ok = 0; } if (!ok) continue; const a = -Math.atan2(p.dz, p.dx); b.box(p.x, p.y - 1.6, p.z, 1.6, 1.1, 10, d[1], 0, a, 0); for (const o of [-3, 3]) b.cyl(p.x - p.dz * o, (HZ(p.x, p.z) + p.y - 2) / 2 - .4, p.z + p.dx * o, .8, .8, p.l - 1, d[1], 'y', 12); } if (b.p.length) mesh(b, conc);
    }
    // 터널 입구
    const q = roadAt(PORTAL), sh = new THREE.Shape(); sh.moveTo(-17, -1); sh.lineTo(17, -1); sh.lineTo(15, 11); sh.quadraticCurveTo(0, 15, -15, 11); const ho = new THREE.Path(); ho.moveTo(-6.6, -.9); ho.lineTo(-6.6, 3.2); ho.absarc(0, 3.2, 6.6, Math.PI, 0, true); ho.lineTo(6.6, -.9); sh.holes.push(ho);
    const pg = new THREE.Group(); pg.position.set(q.x, q.y, q.z); pg.rotation.y = -Math.atan2(q.dz, q.dx) - Math.PI / 2; const tb = new Build(); tb.add(new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false, curveSegments: 24 }), gt.col, 0, 0, -3); tb.add(new THREE.TorusGeometry(6.9, .35, 8, 30, Math.PI), gt.arch, 0, 3.2, .1);
    const f = new THREE.Mesh(tb.geo(), conc); f.castShadow = f.receiveShadow = true; pg.add(f); const lb = new Build().add(new THREE.PlaneGeometry(13.2, 11), '#0b0d10', 0, 4.5, -.7); for (let i = 0; i < 5; i++) lb.box((i - 2) * 2.2, 7.9 - Math.abs(i - 2) * .75, -.5, .4, .16, 1, gt.light); if (gt.neon) lb.add(new THREE.TorusGeometry(7.4, .16, 6, 40, Math.PI), gt.neon, 0, 3.2, .3); pg.add(new THREE.Mesh(lb.geo(), lit())); sign(pg, 12, 2.3, 0, 11.4, .15, gt.name, gt.bg, 0); root.add(pg);
    for (const [w, t, s] of MAP.signs || [[PORTAL - 9, KE('1차로는 추월차로', 'KEEP RIGHT EXCEPT TO PASS'), KE('추월 후 2차로로', 'THEN MOVE RIGHT')], [-6, KE('정속주행 금지', 'NO LANE HOGS'), KE('1차로 비우기', 'KEEP LANE 1 CLEAR')]]) gantry(w < -20 ? PORTAL + w + 20 : w, t, s);
    // 구간 속도 띠
    const hm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: r.heat, depthWrite: false }); heat = ribbon(-4.6, 1.5, .1, 0, LEN / 10, hm, LEN / 10 / 72); heat.receiveShadow = false; heat.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(heat.geometry.attributes.position.count * 4), 4)); hm.needsUpdate = true;
  }
  const SDM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); // 공용 그림자 재질이 지난 맵의 간판 그림을 붙들지 않게 따로 쓴다
  function sign(par, w, h, x, y, z, txt, bg, sub) {
    const t = tex(1024, Math.round(1024 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); if (sub !== 0) { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.roundRect(16, 16, W - 32, H - 32, 26); c.stroke(); } c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = (sub ? H * .4 : H * .62) + 'px "Black Han Sans","Noto Sans KR",sans-serif'; c.fillText(txt, W / 2, sub ? H * .36 : H * .54); if (sub) { c.font = H * .24 + 'px "Black Han Sans",sans-serif'; c.fillText(sub, W / 2, H * .72); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAP.night ? new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }) : toon({ map: t, roughness: .5, side: THREE.DoubleSide })); m.position.set(x, y, z); m.castShadow = true; m.customDepthMaterial = SDM; par.add(m); return m;
  }
  function gantry(w, t, s) { const p = roadAt(w), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = -Math.atan2(p.dz, p.dx) - Math.PI / 2; const b = new Build(); for (const x of [-6.9, 6.9]) b.cyl(x, 3.4, 0, .22, .18, 7, '#aeb6b8'); b.box(0, 6.6, 0, 14, .24, .24, '#aeb6b8').box(0, 5.6, 0, 14, .24, .24, '#aeb6b8'); const m = new THREE.Mesh(b.geo(), std({ metalness: .5, roughness: .4 })); m.castShadow = true; g.add(m); sign(g, 9, 2.7, 0, 6.2, .25, t, '#00704a', s); root.add(g); }
  function padding() { // 무기 받침대
    const c = { base: '#8f9296', top: '#c3c4c0', a: '#ffc62b', b: '#3a3946', ...MAP.pad }; let i0 = 0; STAGE.forEach(([, i1], grp) => { const L = CELLS.slice(i0, i1), pb = new Build(); i0 = i1; if (!L.length) return; L.forEach(q => { const y = gz(q.x, q.y) + (q.h || 0) / 10; if (REL) Relief.stand(pb, q, c); else if (q.h > 4) pb.cyl(q.x / 10, y - q.h / 20 - .3, q.y / 10, 2, 1.7, q.h / 10 + .4, c.base, 'y', 8); pb.cyl(q.x / 10, y - .1, q.y / 10, 2.6, 2.4, .9, c.base, 'y', 8); pb.cyl(q.x / 10, y + .37, q.y / 10, 2.15, 2.15, .08, c.top, 'y', 8); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; pb.box(q.x / 10 + Math.cos(a) * 2.12, y + .42, q.y / 10 + Math.sin(a) * 2.12, .26, .06, .72, k % 2 ? c.a : c.b, 0, -a, 0); } }); const pm = inked(mesh(pb)); pads.push(pm); pm.visible = grp <= st; });
  }

  /* ---------- 소품 도우미 K: maps.js의 props(K)가 쓴다 ---------- */
  const D = new THREE.Object3D(), CC = new THREE.Color();
  // 도로·무기 자리까지의 거리표. 소품이 길을 덮거나 앞에서 가리지 않게 할 때 쓴다
  function grid() { const W = 111, H = 121; DG = MAP.plan.DG || (MAP.plan.DG = Object.assign(new Float32Array(W * H), { W, H })); if (DG.ok) return; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i * 2 - 110, z = j * 2 - 160; let d = near(x, z).d; for (const c of CELLS) d = Math.min(d, Math.hypot(c.x / 10 - x, c.y / 10 - z) + 3.6); DG[j * W + i] = d; } DG.ok = 1; }
  const gap = (x, z) => { const i = Math.round((x + 110) / 2), j = Math.round((z + 160) / 2); return i < 0 || j < 0 || i >= DG.W || j >= DG.H ? 99 : DG[j * DG.W + i]; };
  function room(x, z, r = 0) { if (REL) { const y = Relief.top(REL, x, z); for (let d = 0; d < 40; d += 2) if (gap(x, z - d) < 7 + r) return Math.max(0, (d - 1) * 1.05 + Math.min(9, Relief.top(REL, x, z - d - 1) - y)); return 99; } for (let d = 0; d < 40; d += 2) if (gap(x, z - d) < 7 + r) return Math.max(0, (d - 1) * 1.05); return 99; } // 이 자리에 세워도 뒤쪽 길을 가리지 않는 최대 높이
  const free = (x, z, r, h) => gap(x, z) >= 6.8 + r && room(x, z, r * .6) >= h;
  function inst(b, L, o = {}) { // L: [x, y, z, 크기, 회전, 색, [sx, sy, sz]]
    if (!L.length) return null; const m = new THREE.InstancedMesh(b.geo ? b.geo() : b, o.mat || std(), L.length); L.forEach(([x, y, z, s = 1, a = 0, c, k], i) => { D.position.set(x, y, z); D.rotation.set(0, a, 0); D.scale.set(...(k || [s, s, s])); D.updateMatrix(); m.setMatrixAt(i, D.matrix); if (c) m.setColorAt(i, CC.set(c)); }); m.castShadow = o.cast !== false; m.receiveShadow = !LOW; root.add(m); if (o.ink !== false && !LOW) inked(m); return m;
  }
  function scatter(n, [x0, x1, z0, z1], ok, tries = n * 8) { const L = []; for (let i = 0; i < tries && L.length < n; i++) { const x = lerp(x0, x1, R()), z = lerp(z0, z1, R()); if (ok(x, z)) L.push([x, z]); } return L; }
  function lamps(b, step, col, o = {}) { const G = []; for (let w = o.from || 0; w < PORTAL - 3; w += step) { const p = roadAt(w + 3), x = p.x + p.dz * 6.2, z = p.z - p.dx * 6.2; if (CELLS.some(c => Math.hypot(c.x / 10 - x, c.y / 10 - z) < 3) || roadGap(x * 10, z * 10) < 58) continue; b.cyl(x, p.y + 3.6, z, .13, .08, 7, col, 'y', 8); b.box(x - p.dz * 1, p.y + 7.1, z + p.dx * 1, .2, .12, 2.2, col, 0, -Math.atan2(p.dz, p.dx), 0); G.push([x - p.dz * 1.9, p.y + 7, z + p.dx * 1.9, p]); } return G; }
  function pools(L, o = 1) { // 바닥에 번지는 불빛 [x, y, z, 반지름, 색]
    const P = [], U = [], C = [], I = []; L.forEach(([x, y, z, r, c], i) => { CC.set(c); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + a * r, y, z + b * r); U.push(a, b); C.push(CC.r, CC.g, CC.b); } const k = i * 4; I.push(k, k + 2, k + 1, k, k + 3, k + 2); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { o: { value: o } }, vertexShader: 'attribute vec3 color;varying vec2 u;varying vec3 c;void main(){u=uv;c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float o;varying vec2 u;varying vec3 c;void main(){float k=max(0.,1.-length(u));gl_FragColor=vec4(c,k*k*o);}' })); m.renderOrder = 1; root.add(m); return m;
  }
  // 물: 물가까지 거리표로 얕은 곳 색, 밀려오는 거품 띠, 만화풍 물결을 그린다. o: { y, deep, mid, shallow, foam, shore(x, z), wave }
  function water(o) {
    const N = 160, S = 260, X0 = -124, Z0 = -170; if (!o.shore) { const L = (REL && REL.piers) || [], wy = o.y; o.shore = (x, z) => { let v = Math.max(-60, Math.min(20, (height(x, z) - wy) * (o.reach || 1.5))); if (v < 0) for (const [a, b, r] of L) v = Math.max(v, r - .3 - Math.hypot(a - x, b - z)); return v; }; } const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = o.shore(X0 + (i + .5) / N * S, Z0 + (j + .5) / N * S); d[(j * N + i) * 4] = Math.max(0, Math.min(255, 128 - v * 4)); d[(j * N + i) * 4 + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, wv: { value: o.wave ?? 1 }, a: { value: new THREE.Color(o.deep) }, b: { value: new THREE.Color(o.mid) }, c: { value: new THREE.Color(o.shallow) }, e: { value: new THREE.Color(o.foam || '#ffffff') } }]); u.m = { value: t };
    const mt = new THREE.ShaderMaterial({ fog: true, uniforms: u, vertexShader: `#include <fog_pars_vertex>\nvarying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`, fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 p;uniform float t,wv;uniform vec3 a,b,c,e;uniform sampler2D m;
      float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float d=(texture2D(m,(p-vec2(${X0}.,${Z0}.))/${S}.).r*255.-128.)/4.;float q=n(p*.16+t*.12),r=n(p*.5-t*.25);d+=(q-.5)*2.2+(r-.5)*.7;
      vec3 k=mix(c,b,smoothstep(1.,9.,d));k=mix(k,a,smoothstep(8.,26.,d));float s=n(p*vec2(.34,.8)+vec2(t*.35,t*.1))+n(p*vec2(.7,1.5)-vec2(t*.3,0.))*.5;k+=smoothstep(1.12,1.16,s)*.13*wv;k-=smoothstep(.36,.3,s)*.035*wv;
      float w=fract(d*.13+t*.085),g=smoothstep(.0,.03,w)*smoothstep(.13+r*.07,.08,w)*smoothstep(11.,3.,d)*wv;k=mix(k,e,max(g*.8,smoothstep(1.15,.75,d+sin(t*.9+p.x*.2)*.25)));gl_FragColor=vec4(k,1.);\n#include <encodings_fragment>\n#include <fog_fragment>\n}` });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), mt); g.rotation.x = -Math.PI / 2; g.position.set(6, o.y, -28); root.add(g); if (REL && o.shadow !== 0) { const s = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), SHM); s.rotation.x = -Math.PI / 2; s.position.set(0, o.y + .05, -14); s.receiveShadow = true; s.renderOrder = 1; root.add(s); } if (o.wave !== 0) anims.push(t => { mt.uniforms.t.value = t; }); return g;
  }
  // 날씨: 화면을 따라다니는 점들. kind 0 눈, 1 잎. 움직임은 모두 셰이더가 계산한다
  function weather(o) {
    const n = Math.round(o.n * (LOW ? .5 : 1)), P = new Float32Array(n * 3), C = new Float32Array(n * 3), cs = [].concat(o.col).map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { P.set([R(), R(), R()], i * 3); const c = cs[i % cs.length]; C.set([c.r, c.g, c.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); const u = { t: { value: 0 }, k: { value: 1 }, s: { value: o.size }, v: { value: new THREE.Vector3(o.wind || 0, o.fall, o.sway || 1) }, o: { value: new THREE.Vector3() } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec3 color;uniform float t,k,s;uniform vec3 v,o;varying vec3 c;varying float r;void main(){c=color;r=position.x*40.+t*(1.+position.z*2.);vec3 b=vec3(120.,46.,130.),q=position*b;q.y=mod(q.y-t*v.y*(.7+position.x*.6),b.y);q.x=mod(q.x+t*v.x+sin(t*.8+position.z*30.)*v.z,b.x)-60.;q.z=mod(q.z+cos(t*.6+position.x*30.)*v.z,b.z)-75.;q+=o;vec4 w=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*w;gl_PointSize=s*(.6+position.z*.8)*k/-w.z;}', fragmentShader: (o.kind ? 'varying vec3 c;varying float r;void main(){vec2 p=gl_PointCoord-.5;p=mat2(cos(r),-sin(r),sin(r),cos(r))*p;float w=.1+.2*abs(sin(r*.7));if(p.x*p.x/.23+p.y*p.y/(w*w)>1.)discard;gl_FragColor=vec4(c*(p.y>0.?1.:.8),1.);' : 'varying vec3 c;varying float r;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(c,smoothstep(1.,.55,d)*.92);') + '\n#include <encodings_fragment>\n}' }));
    m.frustumCulled = false; m.renderOrder = 6; root.add(m); let calm = null; anims.push(t => { u.t.value = t; u.k.value = ren.domElement.height / (2 * Math.tan(17 * Math.PI / 180)); u.o.value.set(T.x, view.ty - 1, T.z); if (calm !== reduce) { calm = reduce; g.setDrawRange(0, reduce ? Math.round(n * .3) : n); } }); return m;
  }
  const group = (...L) => { const g = new THREE.Group(); g.add(...L); root.add(g); return g; }, solo = (b, mat = std()) => { const m = new THREE.Mesh(b.geo(), mat); m.castShadow = true; return m; }; // 움직이는 소품용
  const SHM = new THREE.ShadowMaterial({ color: '#0b2b4a', opacity: .34, depthWrite: false }); // 물에 지는 다리 그림자
  // 흐르는 물: 강·급류·폭포를 한 장으로. pts: [[x, y, z, 너비], ...] 위에서 아래로. o: { col, deep, foam, speed, side: [x, z] 폭포가 보는 방향의 너비 축 }
  function stream(pts, o = {}) {
    const P = [], U = [], I = [], cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), n = o.n || Math.max(12, pts.length * 8), a = new THREE.Vector3(), t = new THREE.Vector3(); let l = 0, sx = 1, sz = 0; const pv = new THREE.Vector3(); for (let i = 0; i <= n; i++) { const k = i / n, f = k * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), w = lerp(pts[j][3], pts[j + 1][3], f - j) / 2; cv.getPoint(k, a); cv.getTangent(k, t); const h = Math.hypot(t.x, t.z); if (o.side) [sx, sz] = o.side; else if (h > .12) { sx = -t.z / h; sz = t.x / h; } if (i) l += a.distanceTo(pv); pv.copy(a); const st = Math.min(1, Math.abs(t.y) * 1.25); P.push(a.x - sx * w, a.y, a.z - sz * w, a.x + sx * w, a.y, a.z + sz * w); U.push(-w, l, st, w, l, st); if (i) { const q = i * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(U, 3)); g.setAttribute('hw', new THREE.Float32BufferAttribute(U.filter((_, i) => i % 3 === 0).map(Math.abs), 1)); g.setIndex(I); const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, v: { value: o.speed || 1 }, a: { value: new THREE.Color(o.deep || '#2aa6d8') }, b: { value: new THREE.Color(o.col || '#5fd0ec') }, c: { value: new THREE.Color(o.foam || '#ffffff') } }]);
    const mt = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: u, vertexShader: '#include <fog_pars_vertex>\nattribute vec3 q;attribute float hw;varying vec3 p;varying float w;void main(){p=q;w=hw;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}', fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 p;varying float w;uniform float t,v;uniform vec3 a,b,c;float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float s=p.y-t*v*(3.+p.z*6.),r=n(vec2(p.x*1.6,s*.22))*.65+n(vec2(p.x*3.4+7.,s*.5))*.35;vec3 k=mix(a,b,smoothstep(.36,.42,r));k=mix(k,c,smoothstep(.66-p.z*.2,.7-p.z*.2,r)*(.45+.55*p.z));float e=w-abs(p.x)+(n(vec2(p.x,s*.6))-.5)*.5;k=mix(k,c,smoothstep(.5,.34,e)*.85);gl_FragColor=vec4(k,1.);\n#include <encodings_fragment>\n#include <fog_fragment>\n}` });
    const m = new THREE.Mesh(g, mt); root.add(m); anims.push(t => { mt.uniforms.t.value = reduce ? t * .4 : t; }); return m;
  }
  // 폭포: 벼랑 끝 (x, z)에서 너비 w 로 y1 → y0 떨어진다. a: 물이 떨어지는 방향(0 = 화면 앞쪽 +z, PI/2 = +x). 아래에 물보라가 인다
  function fall(x, z, w, y1, y0, a = 0, o = {}) {
    const s = Math.sin(a), c = Math.cos(a), at = (d, y, k = 1) => [x + s * d, y, z + c * d, w * k], h = y1 - y0, m = stream([at(-2.6, y1 + .12, .8), at(-.6, y1 + .1, .92), at(.7, y1 - .5), at(1.3, y1 - h * .3), at(1.7, y1 - h * .7, 1.06), at(1.9, y0 - .3, 1.12)], { side: [c, -s], n: 26, ...o }), b = new THREE.IcosahedronGeometry(1, 1), n = Math.max(5, Math.round(w * 1.6)), L = Array.from({ length: n }, (_, i) => [x + s * 2.1 + c * ((i + .5) / n - .5) * w * 1.15, y0 + .1, z + c * 2.1 - s * ((i + .5) / n - .5) * w * 1.15, 1]);
    const f = inst(new Build().add(b, o.foam || '#ffffff'), L, { ink: false, cast: false }); b.dispose(); const q = new THREE.Object3D(); anims.push(t => { if (reduce) t *= .4; L.forEach(([X, Y, Z], i) => { const e = (t * .9 + i * .37) % 1; q.position.set(X + s * e * 1.2, Y + Math.sin(e * Math.PI) * .7, Z + c * e * 1.2); q.scale.setScalar((.35 + .5 * Math.sin(e * Math.PI)) * (1 + (i % 3) * .2)); q.updateMatrix(); f.setMatrixAt(i, q.matrix); }); f.instanceMatrix.needsUpdate = true; }); return m;
  }
  // 바위 덩이: 가파른 비탈과 벼랑 밑에 각진 바위를 붙여 윤곽을 살린다. o: { n, cols, box: [x0, x1, z0, z1], min 가파름, s 크기 }
  function crags(o = {}) {
    const L = [], [x0, x1, z0, z1] = o.box || [-40, 40, -72, 50], cs = o.cols || (MAP.strata ? MAP.strata.cols : ['#b59b84', '#9c8370']); for (let i = 0; i < 9000 && L.length < (o.n || 70) * (LOW ? .6 : 1); i++) { const x = lerp(x0, x1, R()), z = lerp(z0, z1, R()), y = height(x, z), d = Math.hypot(height(x + 1.2, z) - height(x - 1.2, z), height(x, z + 1.2) - height(x, z - 1.2)) / 2.4; if (d < (o.min || .9) || gap(x, z) < 8.4 || (o.ok && !o.ok(x, y, z))) continue; const s = (.7 + R() * 1.2) * (o.s || 1); if (room(x, z, .5) < s * 1.2) continue; L.push([x, y - s * .25, z, 1, R() * 6, cs[Math.floor(R() * cs.length)], [s * (1 + R() * .5), s * (.8 + R() * .7), s]]); } return inst(new Build().add(new THREE.DodecahedronGeometry(1, 0), '#ffffff'), L);
  }
  const K = { ...Terra, stream, fall, crags, top: (x, z) => REL ? Relief.top(REL, x, z) : height(x, z), near, height: (x, z, q) => height(x, z, q), hill, tex, grain, ribbon, wall, std, lit, mesh, sign, gantry, gap, room, free, inst, scatter, lamps, pools, water, weather, group, solo, anim: f => anims.push(f), get R() { return R; }, get root() { return root; }, get LOW() { return LOW; }, get PORTAL() { return PORTAL; } };

  /* ---------- 맵 갈아 끼우기 ---------- */
  function clear() { // 이전 맵이 쓴 도형과 그림을 모두 돌려준다. 재질은 남겨 셰이더를 다시 만들지 않게 한다(종류 수가 정해져 있어 쌓이지 않는다)
    anims.length = pads.length = 0; heat = null; if (!root) return; scene.remove(root); const S = new Set(); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) S.add(o.geometry); for (const m of [].concat(o.material || [])) if (m !== INKM) { if (m.map) S.add(m.map); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) S.add(v); } } }); S.forEach(x => x.dispose()); root = null;
  }
  function load(m) {
    clear(); Plan.use(m); PORTAL = LEN / 10 - 1; let s = [...m.key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; root = new THREE.Group(); scene.add(root); view.ty = 1; if (REL) { let s = 0, n = 0; for (let i = PATH.i0; i <= PATH.i1; i += 10, n++) s += PATH.P[i].y; view.ty = s / n + 1; } // 카메라가 도로 높이를 바라본다
    const e = { sky: '#bfe6f5', fog: '#bfe3f0', fogN: 60, fogF: 260, hs: '#cfdcff', hg: '#b79fb0', hi: .6, sun: '#fff0cf', si: .62, sp: [-46, 58, 26], ...m.env }; scene.background.set(e.sky); scene.fog.color.set(e.fog); view.fogN = e.fogN; view.fogF = e.fogF; hemi.color.set(e.hs); hemi.groundColor.set(e.hg); hemi.intensity = e.hi; sun.color.set(e.sun); sun.intensity = e.si; sun.position.set(...e.sp);
    sun.target.position.y = view.ty - 1; sun.position.y += view.ty - 1; grid(); terrain(); road(); if (REL) Relief.build(m, K); padding(); if (REL && m.water) water({ deep: '#1673b8', mid: '#2b9fd6', shallow: '#74d8ea', ...m.water }); if (m.props) m.props(K); view.cd = 0; fit(); ready = true; if (ren) ren.shadowMap.needsUpdate = true; if (q0 > 1) wipe = 2;
  }

  function init(cv) {
    LOW = matchMedia('(pointer:coarse)').matches; ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.NoToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6f5'); scene.fog = new THREE.Fog('#bfe3f0', 112, 300); camera = new THREE.PerspectiveCamera(34, 1, 2, 400);
    hemi = new THREE.HemisphereLight('#cfdcff', '#b79fb0', .6); scene.add(hemi); sun = new THREE.DirectionalLight('#fff0cf', .62); sun.position.set(-46, 58, 26); sun.target.position.set(0, 0, -14); sun.castShadow = true; const c = sun.shadow.camera; c.left = c.bottom = -66; c.right = c.top = 66; c.near = 5; c.far = 180; sun.shadow.mapSize.set(LOW ? 1536 : 2560, LOW ? 1536 : 2560); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
    load(Maps.want());
  }
  // 화면 맞춤: 도로와 열린 무기 자리가 상단 정보와 하단 버튼 사이에 전부 들어오도록 카메라 거리와 위치를 계산한다
  const PITCH = .83, fc = new THREE.PerspectiveCamera(34, 1, 2, 900);
  function fit() {
    const { w, h, ins: [t, r, b, l] } = view, P = []; for (const c of CELLS.slice(0, STAGE[st][1])) for (const [x, z] of [[-2.6, 0], [2.6, 0], [0, 2.6], [0, -2.6]]) P.push([c.x / 10 + x, gz(c.x, c.y) + (c.h || 0) / 10, c.y / 10 + z]); for (let s = 60; s < LEN; s += 40) for (const o of [-34, 94]) { const p = pos(s, o); P.push([p.x / 10, gz(p.x, p.y) + p.h / 10, p.y / 10]); }
    fc.aspect = w / h; fc.updateProjectionMatrix(); let d = 130, tx = 0, tz = -8; for (let k = 0; k < 30; k++) {
      fc.position.set(tx, view.ty + Math.sin(PITCH) * d, tz + Math.cos(PITCH) * d); fc.lookAt(tx, view.ty, tz); fc.updateMatrixWorld(); let a = 1e9, e = -1e9, f = 1e9, g = -1e9; for (const p of P) { V.set(...p).project(fc); const X = (V.x + 1) / 2 * w, Y = (1 - V.y) / 2 * h; a = Math.min(a, X); e = Math.max(e, X); f = Math.min(f, Y); g = Math.max(g, Y); }
      const u = 2 * d * Math.tan(17 * Math.PI / 180) / h, z = Math.max((e - a) / (w - l - r), (g - f) / (h - t - b)); tx += ((a + e) / 2 - (l + (w - l - r) / 2)) * u * .8; tz += ((f + g) / 2 - (t + (h - t - b) / 2)) * u / Math.sin(PITCH) * .8; d *= 1 + (z - 1) * .8;
    } Object.assign(view, { d, tx, tz }); if (!view.cd) Object.assign(view, { cd: d, fx: tx, fz: tz }); if (scene) fogs();
  }
  function resize(w, h, dpr, ins) { ren.setPixelRatio(Math.min(dpr, q0 ? [2, 1.25, 1][q0] : LOW ? 1.75 : 2)); ren.setSize(w, h, false); const same = view.w === w && view.h === h; Object.assign(view, { w, h, ins }); camera.aspect = w / h; camera.far = 600; camera.updateProjectionMatrix(); fit(); if (!same) Object.assign(view, { cd: view.d, fx: view.tx, fz: view.tz }); }
  const fogs = () => { scene.fog.near = view.d + (view.fogN || 60); scene.fog.far = view.d + (view.fogF || 260); };
  function stage(n, now) { pads.forEach((p, i) => p.visible = i <= n); st = n; fit(); if (now) { view.cd = view.d; view.fx = view.tx; view.fz = view.tz; } }
  let q0 = 0; function quality(n) { q0 = n; ren.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 1.25, 1][n])); ren.setSize(view.w, view.h, false); ren.shadowMap.autoUpdate = n < 1; ren.shadowMap.needsUpdate = true; if (n > 1) wipe = 2; } // 느린 기기에서 자동으로 낮춘다
  // 카메라: 기본 시점에서 대상으로 파고들기, 흔들림, 기울임
  // 사용자가 직접 정한 시점: 배율 z, 이동 ox·oz. 손댄 동안에는 자동 연출 카메라가 끼어들지 않는다
  const user = { z: 1, ox: 0, oz: 0, back: false }, moved = () => user.z > 1.04 || user.z < .96 || Math.hypot(user.ox, user.oz) > 1.5;
  function limit() { const hh = view.d * Math.tan(17 * Math.PI / 180), k = Math.max(0, 1 - 1 / user.z), X = hh * view.w / view.h * k + 7, Z = hh / Math.sin(PITCH) * k + 9; user.ox = Math.max(-X, Math.min(X, user.ox)); user.oz = Math.max(-Z, Math.min(Z, user.oz)); }
  /* 손으로 옮기는 시점: user는 가려는 곳, U는 지금 보이는 곳. 손가락은 바로 따라가고(soft 아님), 휠·전체 보기는 미끄러지듯 간다. 놓으면 관성으로 조금 더 흐른다 */
  const U = { z: 1, ox: 0, oz: 0 }, FL = { x: 0, z: 0, ax: 0, az: 0, on: false }, snap = () => { U.z = user.z; U.ox = user.ox; U.oz = user.oz; };
  function zoom(m, px, py, soft) { const z = Math.max(.8, Math.min(3.2, user.z * m)), p = flat(px, py), q = 1 - U.z / z; FL.on = false; user.ox = U.ox + (p.x / 10 - T.x) * q; user.oz = U.oz + (p.y / 10 - T.z) * q; user.z = z; limit(); if (!soft) snap(); }
  function pan(x0, y0, x1, y1) { const a = flat(x0, y0), b = flat(x1, y1), x = (a.x - b.x) / 10, z = (a.y - b.y) / 10; FL.on = false; FL.ax += x; FL.az += z; user.ox += x; user.oz += z; limit(); snap(); }
  const fling = () => { FL.on = Math.hypot(FL.x, FL.z) > 6; };
  function home(now) { FL.on = false; Object.assign(user, { z: 1, ox: 0, oz: 0 }); if (now) snap(); }
  // 카메라 이동은 모두 이 용수철(임계 감쇠)로: 천천히 출발해 천천히 멈춘다. 목표가 갑자기 바뀌어도 속도가 튀지 않는다
  const VV = {}, glide = (k, to, w, dt) => { const x = (view[k] || 0) - to, v = VV[k] || 0, q = (v + w * x) * dt, e = Math.exp(-w * dt); VV[k] = (v - w * q) * e; view[k] = to + (x + q) * e; };
  function aim(cam, dt, t) {
    if (dt > 0) { const q = Math.min(1, dt * 14); if (FL.on) { user.ox += FL.x * dt; user.oz += FL.z * dt; limit(); const f = Math.exp(-5 * dt); FL.x *= f; FL.z *= f; if (Math.hypot(FL.x, FL.z) < .4) FL.on = false; U.ox = user.ox; U.oz = user.oz; } else { FL.x += (FL.ax / dt - FL.x) * q; FL.z += (FL.az / dt - FL.z) * q; FL.ax = FL.az = 0; } const e = 1 - Math.exp(-9 * dt); U.z += (user.z - U.z) * e; U.ox += (user.ox - U.ox) * e; U.oz += (user.oz - U.oz) * e; }
    const f = moved() ? null : cam.f, sh = 1 / Math.max(1, U.z), tx = f ? f.x / 10 : 0, tz = f ? f.y / 10 : view.tz, w = (cam.act || 0) * .35;
    glide('fx', f ? lerp(view.tx, tx, .85) : view.tx, 6.5, dt); glide('fz', f ? lerp(view.tz, tz, .85) : view.tz, 6.5, dt); glide('k', f ? 1 - 1 / f.z : 0, 6.5, dt); if (REL) glide('fy', f ? lz(f.x, f.y) / 10 + 1 - view.ty : 0, 6.5, dt); else view.fy = 0;
    glide('aw', w, 2.4, dt); glide('ax', (cam.hx / 10 - view.tx) * .34 * w, 2.4, dt); glide('az', (cam.hy / 10 - view.tz) * .24 * w, 2.4, dt); glide('cd', view.d, 3, dt); const e2 = 1 - Math.exp(-38 * dt); for (const [k, v] of [['kx', cam.kx], ['ky', cam.ky]]) view[k] = (view[k] || 0) + (v - (view[k] || 0)) * e2;
    const s = cam.tr * cam.tr * sh, d = view.cd * (1 - view.k * 1.25) / U.z, pitch = .83 - view.k * .55 - view.aw * .05, sway = Math.sin(t * .23) * .005 + Math.sin(t * .47) * .075 * view.aw + view.k * .22; T.set(view.fx + view.ax + U.ox + view.kx * .02 * sh + s * 1.7 * Math.sin(t * 71), view.ty + view.fy + s * 1.3 * Math.sin(t * 93 + 1), view.fz + view.az + U.oz + view.ky * .02 * sh + s * 1.7 * Math.sin(t * 83 + 2)); camera.position.set(T.x + Math.sin(sway) * d * Math.cos(pitch), T.y + Math.sin(pitch) * d, T.z + Math.cos(sway) * d * Math.cos(pitch)); camera.lookAt(T); camera.rotateZ(view.aw * .014 * Math.sin(t * .61)); camera.updateMatrixWorld();
  }
  const project = (x, y, z = 0) => { V.set(x / 10, gz(x, y) + z / 10, y / 10).project(camera); return { x: (V.x + 1) / 2 * view.w, y: (1 - V.y) / 2 * view.h, ok: V.z < 1 }; };
  const lift = (px, py, k = 1.5, size = 74) => { const d = 2.7 * k * view.h / 2 / Math.tan(camera.fov * Math.PI / 360) / size, r = aimRay(px, py); return { x: (camera.position.x + r.x * d) * 10, y: (camera.position.z + r.z * d) * 10, h: camera.position.y + r.y * d }; }; // 화면 위 한 점에 크기 k인 카드가 size픽셀 폭으로 보이는 공중 자리(h는 월드 높이)
  const aimRay = (px, py) => V.set(px / view.w * 2 - 1, 1 - py / view.h * 2, .5).unproject(camera).sub(camera.position).normalize();
  function flat(px, py) { if (!REL) return pick(px, py); aimRay(px, py); const k = (T.y - camera.position.y) / V.y; return { x: (camera.position.x + V.x * k) * 10, y: (camera.position.z + V.z * k) * 10 }; } // 시점 옮기기용: 바라보는 높이의 평면에서 잰다
  function cellNear(px, py, r = 28) { let b = -1, bd = 1; CELLS.forEach((c, i) => { if (!openCell(i)) return; const q = { ...project(c.x, c.y, (c.h || 0) + 4) }, u = project(c.x + r, c.y, (c.h || 0) + 4).x - q.x, d = Math.hypot((px - q.x) / u, (py - q.y) / u / .8); if (d < bd) { bd = d; b = i; } }); return b; } // 화면에서 가장 가까운 무기 자리. 높이가 달라도 보이는 대로 잡힌다
  function pick(px, py) { aimRay(px, py); if (REL) { const c = camera.position, p = { px, py }; let a = (55 - c.y) / V.y, o = a; for (let y = 55; y > -70; y -= .5) { const q = (y - c.y) / V.y; if (Relief.top(REL, c.x + V.x * q, c.z + V.z * q) >= y) { a = q; break; } o = a = q; } for (let i = 0; i < 6; i++) { const q = (a + o) / 2; if (Relief.top(REL, c.x + V.x * q, c.z + V.z * q) >= c.y + V.y * q) a = q; else o = q; } return Object.assign(p, { x: (c.x + V.x * a) * 10, y: (c.z + V.z * a) * 10 }); }
    let h = .5, k = 0; if (LG) for (let y = 8; y > 1.5; y -= .5) { const q = (y - camera.position.y) / V.y, x = (camera.position.x + V.x * q) * 10, z = (camera.position.z + V.z * q) * 10, l = lz(x, z) / 10; if (l && l + HZ(x / 10, z / 10) >= y - .5) return { x, y: z }; } // 고가 위를 눌렀으면 그 위
    for (let i = 0; i < 3; i++) { k = (h - camera.position.y) / V.y; h = gz((camera.position.x + V.x * k) * 10, (camera.position.z + V.z * k) * 10) + .4; } return { x: (camera.position.x + V.x * k) * 10, y: (camera.position.z + V.z * k) * 10 }; }
  const hc = [new THREE.Color('#1fbf62'), new THREE.Color('#ffae17'), new THREE.Color('#ff2217')];
  function setHeat(v) { const a = heat.geometry.attributes.color; for (let i = 0; i < a.count; i++) { const k = v[Math.min(v.length - 1, i >> 1)], c = hc[k > .72 ? 0 : k > .45 ? 1 : 2]; a.setXYZW(i, c.r, c.g, c.b, k > .72 ? .12 : 1.1 - k); } a.needsUpdate = true; }
  let wipe = 0, odd = 0; function render(t) { // q1: 그림자를 두 번에 한 번, q2: 땅 그림자만 남기고 멈춘다
    for (const f of anims) f(t); if (q0 === 1) ren.shadowMap.needsUpdate = !!(odd ^= 1); if (wipe && !--wipe) { const L = scene.children.filter(c => c !== root && c.isMesh && c.castShadow); for (const c of L) c.castShadow = false; ren.shadowMap.needsUpdate = true; ren.render(scene, camera); for (const c of L) c.castShadow = true; return; } ren.render(scene, camera); if (!q0 && typeof Post !== 'undefined') Post.run(ren, t);
  }
  /* 맵 소개 사진: 지금 맵을 단정한 구도로 한 장 찍는다 */
  function photo(w, h, ins = [8, 8, 8, 8]) {
    const o = { ...view }, pr = ren.getPixelRatio(), hid = scene.children.filter(c => c !== root && !c.isLight && c.visible), s0 = st, cp = camera.position.clone(), cq = camera.quaternion.clone(); hid.forEach(c => c.visible = false); ren.shadowMap.needsUpdate = true; if (q0 > 1) wipe = 2; ren.setPixelRatio(1); ren.setSize(w, h, false); Object.assign(view, { w, h, ins }); stage(1); camera.aspect = w / h; camera.updateProjectionMatrix(); T.set(view.tx, view.ty, view.tz); camera.position.set(T.x, T.y + Math.sin(PITCH) * view.d, T.z + Math.cos(PITCH) * view.d); camera.lookAt(T); camera.updateMatrixWorld(); setHeat([1]); render(3);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(ren.domElement, 0, 0); hid.forEach(c => c.visible = true); Object.assign(view, o); camera.aspect = view.w / view.h; camera.updateProjectionMatrix(); camera.position.copy(cp); camera.quaternion.copy(cq); ren.setPixelRatio(pr); ren.setSize(view.w, view.h, false); stage(s0); Object.assign(view, { cd: 0 }); fit(); return c;
  }
  return { load, photo, stage, quality, get q() { return q0; }, init, resize, aim, project, pick, cellNear, lift, zoom, pan, fling, home, moved, user, setHeat, render, std, get root() { return root; }, get scene() { return scene; }, get camera() { return camera; }, get ren() { return ren; }, get low() { return LOW; }, get ready() { return ready; }, view };
})();
