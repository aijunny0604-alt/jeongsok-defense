'use strict';
/* 전투 밖 화면의 이펙트 재료 FM. 텍스처는 처음 쓸 때 한 번만 굽고 모든 무대가 나눠 쓴다(버리지 않는다).
   FM.parts(scene, cam)  조각·금가루·불티·연기·불꽃·물방울·렌즈 번짐을 그리기 한 번으로 그리는 입자 묶음. Stage3D 의 s.burst 가 쓴다
   FM.rays / shock / aura / pillar / shaft / lava(색, 옵션)  질감이 흐르는 재질. m.color, m.opacity 를 평소처럼 바꾸면 된다
   FM.glow() 부드러운 빛 텍스처, FM.noise() 이어 붙는 잡음, FM.sprite(종류, 색) 2D 캔버스용 그림, FM.css() 화면 번쩍임용 배경 */
const FM = (() => {
  const N = 256, C = 256, S = C * 4, CELL = { foil: [0, 1, 2, 3], smoke: [4, 5, 6], ember: [7], grain: [8, 9], glint: [10], flare: [11], drop: [12], suds: [13], fire: [14, 15] };
  const T = { value: 0 }; let nz, NT, AT, GT, atlas, cssOn = false; const SP = new Map();
  /* ---------- 굽기 ---------- */
  const f01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = f01((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  function rng(s) { return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function table() { // 가장자리가 이어지는 구름 잡음 두 겹, 결이 선 잡음, 고운 알갱이
    if (nz) return nz; const R = rng(77), out = new Float32Array(N * N * 4), layer = (ch, f0, oct, ridge) => {
      let amp = .5, sum = 0; for (let o = 0, f = f0; o < oct; o++, f *= 2) { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = R(); const k = f / N; for (let y = 0; y < N; y++) { const v = y * k, j = v | 0, b = v - j, w = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x * k, i = u | 0, a = u - i, q = a * a * (3 - 2 * a), i1 = (i + 1) % f, p = (g[j * f + i] * (1 - q) + g[j * f + i1] * q) * (1 - w) + (g[j1 * f + i] * (1 - q) + g[j1 * f + i1] * q) * w; out[(y * N + x) * 4 + ch] += amp * (ridge ? 1 - Math.abs(p * 2 - 1) : p); } } sum += amp; amp *= .55; }
      let lo = 9, hi = -9; for (let i = ch; i < out.length; i += 4) { lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); } for (let i = ch; i < out.length; i += 4) out[i] = (out[i] - lo) / (hi - lo); };
    layer(0, 4, 5); layer(1, 8, 4); layer(2, 4, 5, 1); layer(3, 64, 2); return nz = out;
  }
  const at = (x, y, ch) => { const t = table(); x = ((x % N) + N) % N; y = ((y % N) + N) % N; const i = x | 0, j = y | 0, a = x - i, b = y - j, i1 = (i + 1) % N, j1 = (j + 1) % N; return (t[(j * N + i) * 4 + ch] * (1 - a) + t[(j * N + i1) * 4 + ch] * a) * (1 - b) + (t[(j1 * N + i) * 4 + ch] * (1 - a) + t[(j1 * N + i1) * 4 + ch] * a) * b; };
  const dt = (d, n, mip, rep) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = !!mip; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
  function noise() { if (NT) return NT; const t = table(), d = new Uint8Array(t.length); for (let i = 0; i < d.length; i++) d[i] = t[i] * 255; return NT = dt(d, N, 0, 1); } // 밉맵이 있으면 극좌표 이음매에 줄이 생긴다
  function glow() { // 섬유 같은 결이 있는 빛 번짐
    if (GT) return GT; const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u) / TAU + .5, k = at(a * N * 2, r * 22, 0) * .6 + at(a * N * 4, r * 10 + 90, 1) * .4, e = f01(1 - r), q = Math.exp(-r * r * 11) * .62 + e * e * (.16 + .5 * k * k); d.set([255, 255, 255, 255 * f01(q * ss(0, .22, 1 - r))], (y * n + x) * 4); } return GT = dt(d, n, 1);
  }
  // 조각 그림판 4x4. R 밝은 심, G 명암, B 사라지는 순서, A 모양
  let JOB, JD; // 굽기는 예순네 묶음으로 나눠 둔다. step 이면 한 묶음만 하고 돌아온다
  function bake(step) {
    if (atlas) return atlas; if (!JOB) { JOB = []; plan(); } do JOB.shift()(); while (JOB.length && !step); if (!JOB.length) atlas = JD; return atlas;
  }
  function plan() {
    const D = new Uint8Array(S * S * 4), R = rng(4242), put = (c, x, y, r, g, b, a) => { const i = (((c >> 2) * C + y) * S + (c & 3) * C + x) * 4; D[i] = 255 * f01(r); D[i + 1] = 255 * f01(g); D[i + 2] = 255 * f01(b); D[i + 3] = 255 * f01(a); }, each = (c, f) => { for (let b = 0; b < 4; b++) JOB.push(() => { for (let y = b * C / 4; y < (b + 1) * C / 4; y++) for (let x = 0; x < C; x++) { const u = (x + .5) / C * 2 - 1, v = (y + .5) / C * 2 - 1; const q = f(u, v, Math.hypot(u, v), x, y); if (q[3] > 0) put(c, x, y, ...q); } }); };
    // 찢긴 포일: 울퉁불퉁한 외곽 + 접힌 면마다 다른 밝기
    for (let k = 0; k < 4; k++) { const n = 9 + k * 2, P = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + (R() - .5) * .45, r = .52 + R() * .4; return [Math.cos(a) * r * (k === 3 ? .42 : k === 1 ? .7 : .92), Math.sin(a) * r]; }), F = Array.from({ length: 9 }, () => [R() * 2 - 1, R() * 2 - 1, R(), (R() - .5) * 1.4, (R() - .5) * 1.4]), o = k * 53;
      each(k, (u, v) => { let ins = false, ed = 9; const w = .035 * (at((u + 1) * 160 + o, (v + 1) * 160, 1) - .5) * 2, U = u + w, V = v - w; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j]; if ((ay > V) !== (by > V) && U < (bx - ax) * (V - ay) / (by - ay) + ax) ins = !ins; const dx = bx - ax, dy = by - ay, q = f01(((U - ax) * dx + (V - ay) * dy) / (dx * dx + dy * dy)); ed = Math.min(ed, Math.hypot(U - ax - dx * q, V - ay - dy * q)); }
        if (!ins) return [0, 0, 0, 0]; let b1 = 9, b2 = 9, f = 0; for (let i = 0; i < 9; i++) { const e = Math.hypot(U - F[i][0], V - F[i][1]); if (e < b1) { b2 = b1; b1 = e; f = i; } else if (e < b2) b2 = e; } const fold = 1 - ss(0, .035, b2 - b1), g = .3 + F[f][2] * .5 + (U - F[f][0]) * F[f][3] * .4 + (V - F[f][1]) * F[f][4] * .4; return [fold * .8 + (1 - ss(.0, .05, ed)) * .5, g + (at(u * 90 + o, v * 90, 1) - .5) * .25, at(u * 80, v * 80, 0), ss(0, .02, ed)]; }); }
    // 연기 뭉치: 구름 잡음으로 외곽을 무너뜨리고 위쪽을 밝게
    for (let k = 0; k < 3; k++) { const ox = 61 * k + 9, oy = 97 * k; const h = (u, v) => { const wx = (at(u * 60 + ox, v * 60 + oy, 0) - .5) * .5, wy = (at(u * 60 + ox + 128, v * 60 + oy, 0) - .5) * .5, r = Math.hypot(u + wx, v + wy); return (1 - r * 1.28) * 1.15 + (at(u * 74 + ox, v * 74 + oy + 40, 1) - .5) * .7 + (at(u * 150 + ox, v * 150 + oy, 2) - .5) * .28; }; each(4 + k, (u, v, r) => { const a = h(u, v) * ss(1, .8, r); if (a <= 0) return [0, 0, 0, 0]; const l = h(u + .03, v + .05), g = .62 + (h(u, v) - l) * 1.1 + v * .18; return [ss(.5, 1, a), g, at(u * 90 + ox, v * 90 + oy, 0), ss(0, .95, a)]; }); }
    // 불티: 머리가 뜨겁고 꼬리가 갈라진다
    each(7, (u, v) => { const t = (v + .9) / 1.8; if (t < 0 || t > 1) return [0, 0, 0, 0]; const w = .05 + .2 * Math.pow(t, 1.6) * ss(1, .84, t), m = (at(t * 120, 9, 0) - .5) * .16 * (1 - t), e = Math.exp(-Math.pow((u - m) / w, 2) * 1.6), n = .55 + .45 * at(u * 40, v * 130, 1); return [ss(.4, .95, t) * e, 1, n, e * Math.pow(t, 1.25) * ss(1, .9, t) * (.5 + n * .5) * ss(1, .75, Math.abs(u))]; });
    // 금가루: 모난 알갱이 여러 개가 흩어져 있다
    for (let k = 0; k < 2; k++) { const L = Array.from({ length: k ? 15 : 9 }, () => { const a = R() * TAU, r = Math.sqrt(R()) * .7; return [Math.cos(a) * r, Math.sin(a) * r, (.05 + R() * R() * .16) * (k ? .75 : 1.1), R() * TAU, .5 + R() * .5]; }); each(8 + k, (u, v, r) => { let A = 0, g = 0, w = 0; for (const [x, y, z, q, l] of L) { const c = Math.cos(q), s = Math.sin(q), p = ((u - x) * c + (v - y) * s) / z, o = ((v - y) * c - (u - x) * s) / z, d = Math.max(Math.abs(p), Math.abs(p * .5 + o * .87), Math.abs(p * .5 - o * .87)), a = ss(1.08, .86, d), h = Math.exp(-Math.hypot(u - x, v - y) / z * 1.5) * .3; if (a > A) { g = l * (.45 + .55 * ss(-.9, .9, o + p * .4)); w = ss(.55, .1, Math.hypot(p + .25, o - .3)); } A = Math.max(A, a, h); } return [w, g, 0, A * ss(1, .85, r)]; }); }
    // 반짝임과 렌즈 번짐: 길이가 제각각인 가는 빛살 + 번진 심
    each(10, (u, v, r) => { const X = Math.abs(u), Y = Math.abs(v), st = (a, b, w, l) => Math.exp(-b / (w * (1.05 - f01(a / l)) + .002)) * Math.pow(f01(1 - a / l), 1.7), c = .7071, p = Math.abs(u * c + v * c), q = Math.abs(u * c - v * c), a = Math.exp(-r * r * 46) + Math.exp(-r * 7) * .34 + st(Y, X, .03, .96) + st(X, Y, .022, .7) * .8 + (st(p, q, .016, .36) + st(q, p, .016, .3)) * .45; return [Math.exp(-r * r * 30) + st(Y, X, .01, .6) * .7, 1, 0, a * ss(1, .8, r)]; });
    { const L = Array.from({ length: 34 }, () => [R() * TAU, .25 + R() * R() * .72, .006 + R() * .016, .25 + R() * .6]); each(11, (u, v, r) => { const a = Math.atan2(v, u); let k = 0; for (const [q, l, w, b] of L) { const d = Math.abs((a - q + Math.PI * 3) % TAU - Math.PI); if (r < l) k += b * Math.exp(-d * d / (w * w * (1.4 + .1 / (r + .05)))) * Math.pow(1 - r / l, 1.4); } const fz = at((a / TAU + .5) * N * 3, r * 24, 1), an = Math.exp(-Math.abs(v) / (.012 + .02 * (1 - Math.abs(u)))) * Math.pow(f01(1 - Math.abs(u)), 1.6) * .7, ha = Math.exp(-Math.pow((r - .55 - (fz - .5) * .1) / .06, 2)) * .1 * fz; return [Math.exp(-r * r * 40) + an * .35, 1, fz, (1 - Math.exp(-(Math.exp(-r * r * 30) + Math.exp(-r * 4.6) * (.34 + .34 * fz) + k * .6 + an + ha) * 1.15)) * ss(1, .72, r)]; }); }
    // 물방울, 거품 뭉치
    each(12, (u, v) => { const t = (v + .85) / 1.7; if (t < 0 || t > 1) return [0, 0, 0, 0]; const w = .4 * Math.sqrt(f01(1 - t)) * Math.pow(t < .45 ? ss(0, .45, t) : 1, .7) * (t < .4 ? .92 : 1 - (t - .4) * .5) + .001, d = Math.abs(u) / w; if (d > 1) return [0, 0, 0, 0]; const e = ss(.55, 1, d), hi = Math.exp(-(Math.pow((u + .1) / .07, 2) + Math.pow((v + .2) / .16, 2))), lo = Math.exp(-(Math.pow((u - .08) / .16, 2) + Math.pow((v + .52) / .08, 2))); return [hi + lo * .5 + e * .35, .55 + e * .45, 0, (.3 + e * .6 + hi + lo * .4) * ss(1, .9, d)]; });
    { const L = Array.from({ length: 17 }, () => { const a = R() * TAU, r = Math.sqrt(R()) * .58; return [Math.cos(a) * r, Math.sin(a) * r, .12 + R() * R() * .25]; }).sort((a, b) => a[2] - b[2]); each(13, (u, v) => { let A = 0, g = 0, w = 0; for (const [x, y, z] of L) { const r = Math.hypot(u - x, v - y) / z; if (r > 1) continue; const e = Math.pow(r, 5), h = Math.exp(-(Math.pow((u - x) / z + .38, 2) + Math.pow((v - y) / z - .42, 2)) * 26), a = (.2 + e * .7 + h) * ss(1, .93, r); A = A * (1 - a * .8) + a; w = Math.max(w * .6, h + e * .25); g = .62 + e * .38; } return [w, g, 0, A]; }); }
    // 불꽃 혀 둘
    for (let k = 0; k < 2; k++) each(14 + k, (u, v, r) => { const t = (v + 1) / 2, m = (at(t * 70 + k * 90, 40 + k * 60, 0) - .5) * .8 * t, w = (.62 - t * .42) * ss(0, .16, t + .03), d = 1 - Math.abs(u - m) / Math.max(.02, w), n = at(u * 64 + k * 77, v * 44 - 20, 2) * .6 + at(u * 100, v * 60 + k * 50, 1) * .4, a = d * 1.05 - (1 - n) * (.35 + t * .75) + .28 * (1 - t); return [ss(.35, .95, a) * (1 - t * .5), n, n, a <= 0 ? 0 : ss(0, .4, a) * ss(1, .84, t) * ss(1, .85, Math.abs(u))]; });
    JD = D;
  }
  const tex = () => AT || (AT = dt(bake(), S, 1));

  // 미리 곱한 섞기: 알파 0 이면 순수하게 더해진다. 투명한 캔버스 뒤의 배경을 검게 가리지 않는다
  const PM = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  /* ---------- 흐르는 빛 재질 ---------- */
  const VP = 'varying vec2 u;varying float f;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));gl_Position=projectionMatrix*p;}', HD = 'uniform vec3 c;uniform float k,t,sd,lin;uniform sampler2D n;varying vec2 u;varying float f;vec3 q3(vec3 v){return lin>.5?pow(max(v,0.),vec3(.4545)):v;}';
  const BODY = {
    // 빛줄기: 굵기와 길이가 제각각이고 안에서 먼지가 흐른다
    rays: 'vec2 p=u*2.-1.;float r=length(p),a=atan(p.y,p.x)/6.28318+.5;float A=texture2D(n,vec2(a*3.+sd,t*.012+r*.05)).r,B=texture2D(n,vec2(a*5.-t*.008,r*.08+sd-t*.016)).g,D=texture2D(n,p*.55+vec2(t*.02,-t*.035)).r;float s=smoothstep(.5,.86,A)*.95+smoothstep(.55,.92,B)*.6+.09;s*=.3+1.5*smoothstep(.3,.72,texture2D(n,vec2(a+sd*.7,.37+t*.004)).b);float L=max(0.,1.-r/(.62+.38*A));float g=s*L*L*(.55+.75*D)*smoothstep(.0,.16,r)+exp(-r*r*22.)*.55;g*=k;gl_FragColor=vec4(mix(q3(c),vec3(1.),clamp(g*.55,0.,.6))*g,0.);',
    // 충격파: 가닥가닥 찢기며 번지는 먼지 벽. 옅어질수록 구멍이 난다
    shock: 'vec2 p=u*2.-1.;float r=length(p),a=atan(p.y,p.x)/6.28318+.5;float A=texture2D(n,vec2(a*2.+sd,r*.1+t*.05)).r,F=texture2D(n,vec2(a*9.+sd,r*.55-t*.5)).g,W=texture2D(n,p*.5+sd).b;float d=r-(.74+(A-.5)*.3);float g=smoothstep(.13,-.03,d)*exp(min(0.,d)*(7.+5.*F));g*=.22+1.5*smoothstep(.32,.85,F)*(.5+W);g*=smoothstep((1.-k)*.75-.15,(1.-k)*.75+.4,A*.5+F*.5+.12)*smoothstep(1.,.86,r)*min(1.,k*2.2);gl_FragColor=vec4(mix(q3(c),vec3(1.),clamp(g*.5-.1,0.,.7))*g,0.);',
    // 바닥에 스미는 빛 소용돌이
    aura: 'vec2 p=u*2.-1.;float r=length(p),a=atan(p.y,p.x)/6.28318+.5;float A=texture2D(n,vec2(a*2.+r*.35-t*.06,r*.3+sd)).r,F=texture2D(n,vec2(a*6.-r*.6+t*.09,r*.5-t*.12)).g;float d=(r-.7-(A-.5)*.24)/(.07+.12*F);float g=exp(-d*d)*(.25+1.3*F*F)+exp(-r*r*4.5)*(.16+.3*A);g*=smoothstep(1.,.8,r)*k;gl_FragColor=vec4(mix(q3(c),vec3(1.),clamp(g*.6-.12,0.,.65))*g,0.);',
    // 빛기둥: 가닥이 위로 흐르고 가장자리가 녹는다(원통에 입힌다)
    pillar: 'float A=texture2D(n,vec2(u.x*3.+sd,u.y*.22-t*.16)).r,F=texture2D(n,vec2(u.x*7.,u.y*.5-t*.42)).g,D=texture2D(n,vec2(u.x*2.,u.y*1.3-t*.3)).b;float g=pow(f,1.7)*(smoothstep(.34,.86,A)+.75*smoothstep(.45,.95,F))*(.45+.7*D);g*=pow(max(0.,1.-u.y),1.25)*smoothstep(0.,.05,u.y)*k*1.25;gl_FragColor=vec4(mix(q3(c),vec3(1.),clamp(g*.5,0.,.55))*g,0.);',
    // 비스듬히 드는 조명
    shaft: 'float A=texture2D(n,vec2(u.x*.55+sd+t*.006,u.y*.05)).r,D=texture2D(n,vec2(u.x*.7-t*.012,u.y*.9+t*.02)).g;float s=sin(u.x*3.14159);float g=s*s*(.3+.95*smoothstep(.25,.8,A))*(.55+.6*D)*pow(1.-u.y*.0-abs(u.y-1.)*.98,1.2)*k;gl_FragColor=vec4(q3(c)*g,0.);',
    // 쇳물: 식은 껍질 사이로 끓는 빛
    lava: 'vec2 p=u*2.-1.;float r=length(p);vec2 w=vec2(texture2D(n,p*.22+t*.02).r,texture2D(n,p*.22-t*.017+.4).r)-.5;float A=texture2D(n,p*.34+w*.35+vec2(t*.012,0.)).b,B=texture2D(n,p*.8-w*.3-t*.02).r;float h=clamp(A*.85+B*.35-.5+k*.42-r*.12,0.,1.6);vec3 q=q3(c);vec3 o=mix(q*.09,q*.95,smoothstep(.08,.55,h));o=mix(o,mix(q,vec3(1.,.96,.78),.72)*1.25,smoothstep(.5,1.05,h));gl_FragColor=vec4(o*(.75+.35*smoothstep(1.,.7,r)),1.);'
  };
  function mat(kind, col = '#fff', o = {}) { // 색과 투명도를 기본 재질처럼 다룬다. o: { op 처음 세기, lin 선형색, x 그 밖의 재질 값 }
    const U = { c: { value: new THREE.Color(col) }, k: { value: o.op === undefined ? 1 : o.op }, t: T, n: { value: noise() }, sd: { value: Math.random() }, lin: { value: o.lin ? 1 : 0 } }, solid = kind === 'lava', m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VP, fragmentShader: HD + 'void main(){' + BODY[kind] + '}', transparent: !solid, depthWrite: solid, ...(solid ? {} : PM), side: THREE.DoubleSide, toneMapped: false, ...o.x });
    m.color = U.c.value; Object.defineProperty(m, 'opacity', { get: () => U.k.value, set: v => { U.k.value = v; } }); return m;
  }
  const make = k => (c, o) => mat(k, c, o);

  /* ---------- 입자 묶음 ---------- */
  // m 0 포일(빛을 받아 뒤집히며 번쩍) 1 빛 2 연기 3 금가루 4 불꽃 5 물. sz 크기 배수, li 수명 배수, dr 공기 저항, gr 중력 배수, v 속도 배수
  const KIND = {
    foil: { m: 0, sz: 1.6, li: 1.9, dr: 1.7, gr: .8, v: 1.25, term: 3.4, a: 1 }, grain: { m: 3, sz: 1.5, li: 1.25, dr: 1.1, gr: .75, v: 1, a: 1 }, glint: { m: 1, sz: 2.5, li: .8, dr: 2.2, gr: .12, v: .8, a: .95 }, ember: { m: 1, sz: 1, li: .8, dr: 1.3, gr: .7, v: 1.35, a: 1 },
    smoke: { m: 2, sz: 5.2, li: 1.5, dr: 3.6, gr: -.05, v: .55, a: .42 }, fire: { m: 4, sz: 4.2, li: .62, dr: 3, gr: -.35, v: .6, a: .9 }, flare: { m: 1, sz: 24, li: .5, dr: 0, gr: 0, v: 0, a: .9 }, drop: { m: 5, sz: 1.35, li: .9, dr: .4, gr: 1.5, v: 1.2, a: .9 }, suds: { m: 5, sz: 2.8, li: 1.5, dr: 2.6, gr: .22, v: .8, a: .85 }
  };
  const MIX = { // 터질 때 섞는 비율
    mix: ['foil', 'grain', 'foil', 'ember', 'grain', 'glint'], gold: ['grain', 'foil', 'grain', 'glint', 'grain', 'ember'], foil: ['foil'], mote: ['grain', 'grain', 'glint'], spark: ['ember', 'ember', 'grain', 'ember', 'glint'], wash: ['drop', 'suds', 'drop', 'glint'], smoke: ['smoke'], fire: ['fire'], light: ['glint', 'grain', 'ember', 'grain'], flare: ['flare'], ember: ['ember']
  };
  const PV = 'attribute vec4 aF;varying vec2 q,s;varying vec3 vC,vN;varying vec4 F;void main(){F=aF;vC=instanceColor;vec3 p=position;vec3 nn=vec3(0.,0.,1.);if(aF.y<.5){p.z=.42*p.x*p.x-.3*p.x*p.y+.2*p.y*p.y;nn=normalize(vec3(-(.84*p.x-.3*p.y)*2.2,-(.4*p.y-.3*p.x)*2.2,1.));}mat4 mm=modelViewMatrix*instanceMatrix;vec4 e=mm*vec4(p,1.);vN=mat3(mm)*nn;s=uv;q=(vec2(mod(aF.x,4.),floor(aF.x/4.))+.01+uv*.98)*.25;gl_Position=projectionMatrix*e;}';
  const PF = `uniform sampler2D a;varying vec2 q,s;varying vec3 vC,vN;varying vec4 F;
    void main(){vec4 x=texture2D(a,q);float al=F.z,er=F.w;if(x.a*al<.004)discard;
    if(F.y<.5){vec3 n=normalize(vN);if(n.z<0.)n=-n;float w=n.y*2.6+n.x*1.7+x.g*1.5;float b=.5+.5*sin(w*3.1),sp=pow(max(0.,dot(normalize(n+vec3(0.,0.,(x.g-.5)*.8)),normalize(vec3(-.35,.62,.72)))),16.);vec3 c=vC*(.4+.4*x.g+.6*b*b)+mix(vC,vec3(1.),.7)*(sp*1.7+x.r*.35*b);gl_FragColor=vec4(c*x.a*al,x.a*al);}
    else if(F.y<1.5){float g=x.a*al;gl_FragColor=vec4(mix(vC,vec3(1.),clamp(x.r*1.1,0.,1.))*g,0.);}
    else if(F.y<2.5){float g=smoothstep(er*.8,er*.8+.75,x.a*(.6+.6*x.b))*al;gl_FragColor=vec4(vC*(.55+.75*x.g)*g,g*.9);}
    else if(F.y<3.5){vec3 c=vC*(.55+.75*x.g)+mix(vC,vec3(1.),.7)*(x.r*.5+er*(x.r*1.5+.6));gl_FragColor=vec4(c*x.a*al,x.a*al*.25);}
    else if(F.y<4.5){float h=clamp(x.a*1.25-er*1.2+(x.b-.5)*.5,0.,1.);vec3 c=mix(vC,vec3(1.,.88,.55),smoothstep(.45,1.,h+x.r*.2));float g=h*h*(3.-2.*h)*al*(.55+.6*x.b);gl_FragColor=vec4(c*g*.8,0.);}
    else{vec3 c=mix(vC,vec3(1.),.35)*x.g*.8+vec3(1.)*x.r;gl_FragColor=vec4(c*x.a*al,x.a*al*.42);}}`;
  function parts(scene, cam, max = 420) {
    const low = World.low || World.q > 1, M = reduce || low ? max >> 1 : max, g = new THREE.PlaneGeometry(1, 1, 2, 2), aF = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', aF);
    const im = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { a: { value: tex() } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...PM }), max), col = new THREE.Color(), D = new THREE.Object3D(), Rt = new THREE.Vector3(), Up = new THREE.Vector3(); im.setColorAt(0, col); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.count = 0; im.renderOrder = 9; scene.add(im);
    const P = Array.from({ length: M }, () => ({ t: 0, d: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, dr: 0, term: 0, s: 1, a: 1, c: 0, m: 0, k: '', r: 0, w: 0, r2: 0, w2: 0, R: 1, G: 1, B: 1 })); let n = 0;
    function one(k, x, y, z, vx, vy, vz, gv, d, size, c, dim = 1) { if (n >= M) return; const K = KIND[k], p = P[n++], L = CELL[k]; col.set(c); p.k = k; p.m = K.m; p.c = L[Math.random() * L.length | 0]; p.t = 0; p.x = x; p.y = y; p.z = z; p.vx = vx * K.v; p.vy = vy * K.v; p.vz = vz * K.v; p.g = gv * K.gr; p.dr = K.dr; p.term = K.term || 0; p.d = d * K.li * rnd(.65, 1.2); p.s = size * K.sz * rnd(.6, 1.3); p.a = K.a * dim; p.r = rnd(TAU); p.w = rnd(-9, 9); p.r2 = rnd(TAU); p.w2 = rnd(-8, 8); if (k === 'smoke') { p.w = rnd(-.9, .9); } if (k === 'glint' || k === 'flare') { p.r = rnd(-.25, .25); p.w = k === 'flare' ? .25 : rnd(-1, 1); } if (k === 'fire') { p.r = rnd(-.3, .3); p.w = rnd(-.5, .5); } if (k === 'suds') p.w = rnd(-2, 2); p.R = col.r; p.G = col.g; p.B = col.b; }
    return {
      im, get n() { return n; },
      // 터뜨린다. o: { n, color(s), v, up, g, d, size, kind 섞는 방식, spread 퍼진 자리, puff 연기 수, flare 렌즈 번짐 세기 }
      burst(p, { n: q = 30, color = '#ffd21f', v = 6, up = 2, g: gv = 9, d = .9, size = .16, kind, spread = 0, tall = spread * .2, puff, flare } = {}) {
        const cs = Array.isArray(color) ? color : [color], big = q >= 20, K = MIX[kind] || (q < 4 ? MIX.mote : MIX.mix), of = Math.random() * K.length | 0; if (reduce) q = Math.ceil(q * .5); else if (low) q = Math.ceil(q * .65);
        for (let i = 0; i < q; i++) { const a = rnd(TAU), b = Math.acos(rnd(-1, 1)), s = v * rnd(.35, 1), sb = Math.sin(b); one(K[(i + of) % K.length], p.x + rnd(-spread, spread), p.y + rnd(-tall, tall), p.z, sb * Math.cos(a) * s, Math.cos(b) * s + up * rnd(), sb * Math.sin(a) * s, gv, d, size, cs[i % cs.length]); }
        if (kind === 'smoke' || kind === 'fire' || kind === 'wash') { if (puff === undefined) puff = 0; if (flare === undefined) flare = 0; }
        if (puff === undefined) puff = big ? Math.min(5, 1 + q / 22 | 0) : 0; if (low) puff >>= 1; for (let i = 0; i < puff; i++) { const a = rnd(TAU), s = v * rnd(.3, .8); one('smoke', p.x + rnd(-size, size) * 2, p.y, p.z - .1, Math.cos(a) * s, Math.sin(a) * s * .7 + up * .2, rnd(-.3, .3) * s, gv, d, size * 1.15, '#8f8796', .62); }
        if (flare === undefined) flare = big ? Math.min(1, .45 + q / 140) : 0; if (flare && !reduce) one('flare', p.x, p.y, p.z + .15, 0, 0, 0, 0, Math.max(.5, d * .7), size * (.75 + flare * .5), cs[0], flare);
      },
      emit: one,
      step(dt) {
        if (!n) { if (im.count) im.count = 0; return; } Rt.setFromMatrixColumn(cam.matrixWorld, 0); Up.setFromMatrixColumn(cam.matrixWorld, 1); const A = aF.array, Cc = im.instanceColor.array; let j = 0;
        for (let i = 0; i < n; i++) { const p = P[i]; if ((p.t += dt) >= p.d) { P[i] = P[--n]; P[n] = p; i--; continue; }
          const e = Math.exp(-p.dr * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; if (p.term && p.vy < -p.term) p.vy = -p.term; const fl = p.m === 0 ? Math.sin(p.t * 5 + p.r2) * p.s * 1.6 : 0; p.x += (p.vx + fl) * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.t / p.d, o = j * 4; let s = p.s, sy = p.s, al = p.a, er = 0; D.position.set(p.x, p.y, p.z);
          if (p.m === 0) { D.rotation.set(p.r + p.w * p.t, p.r2 + p.w2 * p.t, p.r); s *= Math.min(1, (1 - k) * 5); sy = s * 1.15; }
          else if (p.k === 'ember' || p.k === 'drop') { const X = p.vx * Rt.x + p.vy * Rt.y + p.vz * Rt.z, Y = p.vx * Up.x + p.vy * Up.y + p.vz * Up.z, q = Math.hypot(X, Y); D.quaternion.copy(cam.quaternion); D.rotateZ(Math.atan2(Y, X) - Math.PI / 2); s *= .55 + .45 * (1 - k); sy = s * (p.k === 'drop' ? 1.25 : Math.min(4.5, 1.3 + q * .1 / Math.max(.05, p.s) * .8)); al *= Math.min(1, (1 - k) * 2.4) * (p.k === 'ember' ? .8 + .2 * Math.sin(p.t * 40 + p.r) : 1); }
          else { D.quaternion.copy(cam.quaternion); D.rotateZ(p.r + p.w * p.t);
            if (p.k === 'smoke') { s *= .4 + .85 * (1 - (1 - k) * (1 - k)); al *= Math.min(1, k * 9) * (1 - k * .55); er = k * .62; } else if (p.k === 'fire') { s *= .55 + .7 * k; er = k * .95; } else if (p.k === 'flare') { s *= k < .12 ? .5 + k * 4.2 : 1 - (k - .12) * .25; al *= k < .1 ? k * 10 : Math.pow(1 - (k - .1) / .9, 2.2); } else if (p.k === 'glint') { const w = Math.abs(Math.sin(p.t * 7 + p.r2)); s *= (.35 + .65 * w) * Math.min(1, k * 8) * (1 - k * .5); al *= Math.min(1, (1 - k) * 3) * (.35 + .65 * w); } else if (p.k === 'grain') { er = Math.pow(Math.max(0, Math.sin(p.t * 13 + p.r2)), 6); al *= Math.min(1, (1 - k) * 3); } else if (p.k === 'suds') { s *= .6 + .5 * Math.min(1, k * 4); al *= Math.min(1, (1 - k) * 4); } sy = s; }
          D.scale.set(s, sy, s); D.updateMatrix(); D.matrix.toArray(im.instanceMatrix.array, j * 16); A[o] = p.c; A[o + 1] = p.m; A[o + 2] = al; A[o + 3] = er; Cc[j * 3] = p.R; Cc[j * 3 + 1] = p.G; Cc[j * 3 + 2] = p.B; j++; }
        im.count = j; im.instanceMatrix.updateRange.count = j * 16; im.instanceColor.updateRange.count = j * 3; aF.updateRange.count = j * 4; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = aF.needsUpdate = true;
      },
      close() { n = 0; g.dispose(); im.material.dispose(); }
    };
  }

  /* ---------- 2D 화면(코인 캔버스, 번쩍임)에서 쓰는 그림 ---------- */
  function cell(c, n, col) { const D = bake(), K = new THREE.Color(col), o = document.createElement('canvas'), w = document.createElement('canvas'); o.width = o.height = C; w.width = w.height = n; const x = o.getContext('2d'), im = x.createImageData(C, C); for (let y = 0; y < C; y++) for (let i = 0; i < C; i++) { const s = (((c >> 2) * C + C - 1 - y) * S + (c & 3) * C + i) * 4, d = (y * C + i) * 4, r = D[s] / 255, g = c < 4 || c > 7 && c < 10 ? .35 + D[s + 1] / 255 * .8 : 1; im.data[d] = 255 * f01(K.r * g + (1 - K.r) * r); im.data[d + 1] = 255 * f01(K.g * g + (1 - K.g) * r); im.data[d + 2] = 255 * f01(K.b * g + (1 - K.b) * r); im.data[d + 3] = D[s + 3]; } x.putImageData(im, 0, 0); w.getContext('2d').drawImage(o, 0, 0, n, n); return w; }
  let BL; // 전투 중에 아직 덜 구웠으면 빈 그림을 준다(한꺼번에 굽느라 멈추지 않게)
  function sprite(kind, col, i = 0) { if (!atlas && typeof G !== 'undefined' && G && !G.demo && G.mode === 'play') return BL || (BL = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })); const L = CELL[kind], c = L[i % L.length], k = c + col; if (!SP.has(k)) SP.set(k, cell(c, kind === 'flare' ? 192 : 64, col)); return SP.get(k); }
  function css() { // 번쩍임 가림막 --fxFlare: 어떤 색이든 이 모양으로 번지게 한다
    if (cssOn) return; cssOn = true; const r = document.documentElement.style; r.setProperty('--fxFlare', `url(${cell(11, 256, '#ffffff').toDataURL()})`); r.setProperty('--fxGlint', `url(${cell(10, 128, '#ffffff').toDataURL()})`);
  }
  function pop(x, y, size, col) { // 화면 위 한 점에서 렌즈 번짐이 한 번 터진다
    if (reduce || !document.body.animate) return; css(); const e = document.createElement('i'); e.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;z-index:60;background:radial-gradient(circle,#fff 4%,${col} 30%);-webkit-mask:var(--fxFlare) center/100% 100%;mask:var(--fxFlare) center/100% 100%`; document.body.append(e); e.animate([{ transform: 'scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.1) rotate(0deg)', opacity: 1, offset: .16 }, { transform: 'scale(.8) rotate(16deg)', opacity: 0 }], { duration: 620, easing: 'ease-out' }).onfinish = () => e.remove(); setTimeout(() => e.remove(), 900);
  }
  // 조각 그림판과 잡음은 Worker 가 굽는다(전투 중에도 화면이 안 멈춘다). Worker 를 못 쓰면 첫 화면에서 한가할 때 조금씩 굽는다
  function away(fail) {
    let w, url, end = false; const bad = () => { if (end) return; end = true; if (w) w.terminate(); fail(); };
    try { url = URL.createObjectURL(new Blob([`const N=${N},C=${C},S=${S},TAU=${TAU},f01=${f01},ss=${ss},at=${at};let nz,JOB=[],JD;${rng}\n${table}\n${plan}\ntable();plan();while(JOB.length)JOB.shift()();postMessage([nz,JD],[nz.buffer,JD.buffer])`], { type: 'text/javascript' })); w = new Worker(url); w.onerror = bad; setTimeout(bad, 12000);
      w.onmessage = e => { if (end) return; end = true; w.terminate(); URL.revokeObjectURL(url); if (!nz) nz = e.data[0]; if (!atlas) { atlas = JD = e.data[1]; JOB = null; } const L = [noise, glow, css], go = () => { L.shift()(); if (L.length) setTimeout(go, 60); }; setTimeout(go, 30); }; } catch (e) { bad(); }
  }
  { const L = [table, noise, () => { if (!bake(1)) L.unshift(L.step); }, css], go = () => { if (!L.length) return; if (typeof G !== 'undefined' && G && G.demo && $('loading').hidden && !Stage3D.cur) try { L.shift()(); } catch (e) { console.warn(e); return; } setTimeout(go, 50); }; L.step = L[2]; const w8 = setInterval(() => { if (!$('loading').hidden) return; clearInterval(w8); setTimeout(away, 150, go); }, 200); }
  return { T, noise, glow, tex, mat, rays: make('rays'), shock: make('shock'), aura: make('aura'), pillar: make('pillar'), shaft: make('shaft'), lava: make('lava'), parts, sprite, css, pop, at, get ready() { return cssOn; }, tick(dt) { T.value = (T.value + dt) % 3600; } };
})();
