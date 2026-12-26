// 소리 재료 공장: 음원 파일 없이 물리 흉내(충격파·울림통·마찰·도플러)로 표본을 만든다. 화면과 무관한 순수 계산이라 Worker 안에서 통째로 돈다.
// SYNTH() → { LIST: { 이름: [변주 수, 표본율, 우선순위] }, make(이름, 변주) → Float32Array }
const SYNTH = () => {
  const TA = Math.PI * 2; let R = 32000;

  /* ---------- 신호 처리 도구 ---------- */
  const buf = d => new Float32Array(Math.ceil(d * R)), rn = () => Math.random() * 2 - 1, rr = (a, b) => a + Math.random() * (b - a), ex = Math.exp;
  const noise = d => { const a = buf(d); for (let i = 0; i < a.length; i++) a[i] = rn(); return a; };
  const brown = (d, k = .02) => { const a = buf(d); let y = 0; for (let i = 0; i < a.length; i++) { y += (rn() - y) * k; a[i] = y / Math.sqrt(k); } return a; };
  function filt(a, type, f, q = .7) { // f: 숫자 또는 시간(초)의 함수
    const o = new Float32Array(a.length), fn = typeof f === 'function'; let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < a.length; i++) {
      if (i === 0 || (fn && i % 24 === 0)) { const w = TA * Math.min(R * .46, Math.max(18, fn ? f(i / R) : f)) / R, c = Math.cos(w), al = Math.sin(w) / (2 * q), n = 1 + al; if (type === 'lp') { b1 = (1 - c) / n; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c) / n; b0 = b2 = -b1 / 2; } else { b0 = al / n; b1 = 0; b2 = -b0; } a1 = -2 * c / n; a2 = (1 - al) / n; }
      const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y;
    } return o;
  }
  const mul = (a, f) => { for (let i = 0; i < a.length; i++) a[i] *= f(i / R); return a; }, decay = (k, atk = .0008) => t => Math.min(1, t / atk) * ex(-t * k);
  const mix = (o, a, g = 1, at = 0) => { const s = Math.max(0, Math.floor(at * R)), n = Math.min(a.length, o.length - s); for (let i = 0; i < n; i++) o[s + i] += a[i] * g; return o; };
  const sat = (a, k, bias = 0) => { const c = Math.tanh(bias); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k + bias) - c; return a; }; // bias: 비대칭 찌그러짐(짝수 배음)
  const osc = (d, f, sh = Math.sin) => { const a = buf(d); let p = Math.random() * .4; for (let i = 0; i < a.length; i++) { p += TA * f(i / R) / R; a[i] = sh(p); } return a; };
  const saw = p => ((p / TA) % 1) * 2 - 1, peak = a => { let m = 1e-9; for (const x of a) { const v = x < 0 ? -x : x; if (v > m) m = v; } return m; }, unit = a => { const g = 1 / peak(a); for (let i = 0; i < a.length; i++) a[i] *= g; return a; };
  const blast = (T, b = 1.2) => { const a = buf(T * 7), up = Math.max(1, .00006 * R); for (let i = 0; i < a.length; i++) { const t = i / R / T; a[i] = Math.min(1, i / up) * (1 - t) * ex(-b * t); } return a; }; // 폭발 압력파(프리들랜더 곡선)
  const modes = (o, list, at = 0, g = 1) => { const s = Math.floor(at * R); for (const [f, k, v] of list) { if (f > R * .47) continue; const w = TA * f / R, r = ex(-k / R), c = 2 * r * Math.cos(w), r2 = r * r, ph = Math.random() * TA; let y1 = Math.sin(ph) * v * g, y2 = Math.sin(ph - w) * v * g / r; const n = Math.min(o.length, s + Math.ceil(6.5 / k * R)); for (let i = s; i < n; i++) { o[i] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; } } return o; }; // 자유 진동
  const ring = (o, e, list, g = 1, at = 0) => { const s = Math.floor(at * R), n = Math.min(e.length, o.length - s); for (const [f, k, v] of list) { if (f > R * .47) continue; const w = TA * f / R, r = ex(-k / R), c = 2 * r * Math.cos(w), r2 = r * r, q = Math.sin(w) * v * g; let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2 + e[i] * q; y2 = y1; y1 = y; o[s + i] += y; } } return o; }; // 두드리는 힘 e가 울림통을 흔든다
  const plate = (lo, hi, n, k0, tilt = .35) => Array.from({ length: n }, (_, i) => { const f = lo * Math.pow(hi / lo, (i + rr(-.32, .32)) / (n - 1)); return [f, k0 * (.7 + Math.pow(f / 1800, .85)) * rr(.8, 1.3), Math.pow(lo / f, tilt * .5) * rr(.45, 1)]; }); // 강판: 배음이 아닌 고유 진동
  const tick = (o, at, d, g) => { const s = Math.floor(at * R), n = Math.max(2, Math.floor(d * R)); for (let i = 0; i < n && s + i < o.length; i++) o[s + i] += rn() * g * (1 - i / n); return o; };
  const sparks = (o, rate, amp, lo, hi, g) => { // 불규칙한 짧은 파열(불똥, 유리 조각, 종이 섬유)
    let t = 0; const d = o.length / R; while (true) { t += -Math.log(1 - Math.random()) / Math.max(1, rate(t)); if (t >= d) return o; const v = amp(t) * Math.pow(Math.random(), 2.2) * g; if (v < .002) continue; const f = rr(lo, hi); modes(o, [[f, f * rr(.12, .4), v], [f * 1.63, f * .5, v * .5]], t); }
  };
  const echo = (o, list) => { const src = o.slice(); for (const [at, g, f] of list) mix(o, filt(src, 'lp', f, .6), g, at * rr(.94, 1.06)); return o; }; // 멀리서 돌아오는 메아리
  const fly = (a, r, r0 = r(0)) => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) { const t = i / R, x = r(t), p = (t - (x - r0) / 340) * R; if (p < 0) continue; const j = Math.floor(p), f = p - j; if (j + 1 < a.length) o[i] = (a[j] * (1 - f) + a[j + 1] * f) * r0 / Math.max(r0 * .2, x); } return o; }; // 거리가 변하면 도착 시간이 밀려 도플러가 저절로 생긴다
  const chatter = (sp, lo, hi) => { let v = 1, w = 1; return () => { if (Math.random() < sp) w = rr(lo, hi); return v += (w - v) * .02; }; };
  const loop = (d, x, f) => { const a = f(d + x), n = Math.ceil(d * R), m = Math.floor(x * R), o = a.slice(0, n); for (let i = 0; i < m; i++) { const k = i / m; o[i] = a[i] * Math.sqrt(k) + (n + i < a.length ? a[n + i] : 0) * Math.sqrt(1 - k); } return o; }; // 끝과 처음을 겹쳐 이음매를 없앤다
  const fin = (a, lp, dr = 0) => { a = filt(a, 'hp', 24, .7); const n = Math.min(a.length, Math.floor(.012 * R)); if (!lp) for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; const g = .96 / peak(a); for (let i = 0; i < a.length; i++) { const x = a[i] * g; a[i] = Math.abs(x) < 1e-7 ? 0 : dr ? Math.tanh(x * dr) / Math.tanh(dr * .96) * .96 : x; } return a; }; // dr: 녹음기가 눌리듯 꼭대기를 부드럽게 눌러 작은 스피커에서도 속이 차게
  const hiss = (d, f, q, k, atk = .01) => mul(filt(noise(d), 'bp', f, q), decay(k, atk));
  const clank = (o, at, g, lo = 160, hi = 3200, k = 22, n = 14) => { const e = buf(.4); tick(e, 0, .0022, 1); tick(e, rr(.004, .009), .0012, .5); ring(o, e, plate(lo, hi, n, k), g, at); return mix(o, mul(osc(.09, t => 150 * ex(-t * 26) + 62), decay(42)), g * .7, at); }; // 쇠와 쇠가 물린다

  const wind = (d, f, g, q = 1.2) => { const w = filt(brown(d, .0012), 'lp', 1.2); let i = 0; return mul(filt(brown(d, .2), 'bp', f, q), () => g * Math.max(.15, 1 + w[Math.min(w.length - 1, i++)] * .9)); };
  const chirp = (o, at, f, n, g) => { for (let i = 0; i < n; i++) { const u = rr(-.25, .35); mix(o, mul(osc(.075, t => f * (1 + u * t / .075 + .05 * Math.sin(t * 190))), t => Math.sin(Math.PI * t / .075)), g * rr(.6, 1), at + i * rr(.09, .13)); } return o; };
  const gull = (o, at, g) => { for (let i = 0; i < 3; i++) mix(o, mul(filt(sat(osc(.34, t => 1250 + 620 * Math.sin(Math.PI * Math.min(1, t / .3)) - i * 90, saw), 1.4), 'bp', 2100, 1.6), t => Math.pow(Math.max(0, Math.sin(Math.PI * t / .34)), .8)), g * (1 - i * .2), at + i * .4); return o; };
  const cricket = (o, d, f, g, r = 7) => { for (let t = .1; t < d - .2; t += 1 / r * 3.4 + rr(-.03, .06)) for (let k = 0; k < 3; k++) mix(o, mul(osc(.032, () => f * rr(.995, 1.005)), s => Math.sin(Math.PI * s / .032)), g * (1 - k * .15), t + k * .046); return o; };
  const leaf = (o, d, g) => { for (let t = .4; t < d - 1.2; t += rr(1.1, 2.4)) mix(o, mul(sparks(buf(.9), s => 420 * Math.sin(Math.PI * s / .9), s => Math.sin(Math.PI * s / .9), 2600, 9000, .5), () => 1), g, t); return o; };

  const S = {
    /* ---------- 화기 ---------- */
    shot() { // 충격파 딱 → 총구 폭풍 → 노리쇠 → 들판을 훑는 꼬리
      const o = buf(.62), k = rr(.9, 1.1); mix(o, blast(.00034 * k, 1), .75); mix(o, blast(.0017 * k, 1.1), 1, .0011);
      mix(o, sat(mul(filt(noise(.24), 'lp', t => 7200 * ex(-t * 60) + 420 * k), decay(36, .0004)), 5, .25), .72); mix(o, hiss(.09, 1900 * k, .6, 58, .0005), 1.35); mix(o, mul(osc(.2, t => (170 * ex(-t * 42) + 64) * k), decay(21)), .5);
      const e = buf(.2); tick(e, .031 * k, .001, 1); tick(e, .049 * k, .0014, .8); ring(o, e, [[1840 * k, 95, .5], [2790 * k, 120, .45], [4150, 150, .35], [6200, 190, .25]], .2);
      const c = chatter(.004, .5, 1.3); mix(o, mul(filt(noise(.62), 'lp', t => 1700 * ex(-t * 5) + 300, .6), t => Math.min(1, t * 45) * ex(-t * 8.5) * c()), .3); return echo(o, [[.066, .17, 1700], [.121, .11, 1100], [.205, .08, 750]]);
    },
    launch(v, big = 0) { // 점화 펑 → 지속 분사 → 가속하며 멀어진다
      const d = big ? 2.1 : 1.2, src = buf(d), c = chatter(.003, .55, 1.25), k = rr(.88, 1.14); const jet = mix(mix(filt(noise(d), 'bp', (big ? 420 : 720) * k, .45), filt(noise(d), 'bp', (big ? 1500 : 2500) * k, .5), .55), brown(d, .03), big ? .75 : .4);
      mix(src, sat(mul(jet, t => Math.min(1, t * 38) * (1 + 1.1 * ex(-t * 11)) * c()), 2.6, .2), .8); mix(src, filt(noise(d), 'hp', 4200), .13); for (let t = .02; t < d; t += -Math.log(Math.random()) / 150) mix(src, blast(rr(.0004, .0012), 1), rr(.1, .5), t); // 로켓 특유의 타닥거림
      const A = big ? 62 : 230, r = t => 7 + .5 * A * Math.min(t, 1) * Math.min(t, 1) + A * Math.max(0, t - 1); let o = filt(fly(src, r), 'lp', t => 11500 * ex(-(r(t) - 7) / 48) + 620, .6); mul(o, t => Math.min(1, (d - t) * 5));
      mix(o, blast(big ? .006 : .0032, 1.1), .95); mix(o, sat(mul(filt(noise(.3), 'lp', t => 2600 * ex(-t * 20) + 180), decay(big ? 15 : 24)), 4), .6); mix(o, mul(osc(.35, t => (big ? 70 : 105) * (1 + 1.4 * ex(-t * 30))), decay(big ? 9 : 17)), .75); return echo(o, [[.14, .14, 1100], [.27, .09, 700]]);
    },
    launchB(v) { return S.launch(v, 1); },
    rail() { // 방전 순간 공기가 찢어지고 레일이 운다
      const d = 1.6, o = buf(d), k = rr(.93, 1.08); mix(o, blast(.0005, 1), 1); mix(o, blast(.005, 1.1), .9, .0015); mix(o, sat(mul(osc(.6, t => 3400 * ex(-t * 24) + 58, saw), decay(10)), 3), .4); mix(o, mul(filt(noise(d), 'bp', t => 6200 * ex(-t * 4.2) + 420, 1.1), decay(4.6)), .95);
      mix(o, sat(mul(osc(d, t => 46 * k * (1 + 2 * ex(-t * 20))), decay(5.5)), 2), .6); const e = buf(.3); tick(e, 0, .003, 1); for (const f of [286 * k, 411 * k]) ring(o, mix(buf(d), e), [[f, 7, .5], [f * 2.756, 10, .5], [f * 5.404, 15, .4], [f * 8.933, 24, .3], [f * 13.34, 36, .2]], .5);
      sparks(o, t => 260 * ex(-t * 3), t => ex(-t * 2.6), 2600, 9800, .6); return echo(o, [[.16, .22, 1500], [.34, .15, 900], [.58, .1, 600]]);
    },
    zap() { // 굵은 한 줄기 뒤로 120Hz 간격의 잔방전이 따라붙는다
      const d = .66, o = buf(d); mix(o, blast(.00028, .9), 1); mix(o, blast(.0014, 1.1), .8, .0007); mix(o, hiss(.09, 3300, .5, 55, .0004), 1.1); for (let i = 1; i < 60; i++) { const t = i / 120 + rr(-.0016, .0016), g = ex(-t * 4.4) * (Math.random() < .22 ? 0 : rr(.25, 1)); if (t > d - .02) break; mix(o, blast(rr(.0001, .0006), .9), g * .9 * (Math.random() < .5 ? -1 : 1), t); tick(o, t, rr(.0008, .004), g * .95); }
      mix(o, mul(filt(sat(osc(d, () => 120, saw), 3), 'bp', 2300, .9), decay(6)), .4); sparks(o, t => 520 * ex(-t * 3), t => ex(-t * 3.6), 3200, 11500, .7); mix(o, mul(osc(.2, t => 130 * ex(-t * 20) + 55), decay(20)), .28); return sat(o, 1.25);
    },
    laserA() { const o = buf(.26); mix(o, blast(.0005, 1), .7); mix(o, mul(filt(osc(.26, t => 240 + 2600 * ex(-t * 42), saw), 'bp', t => 5200 * ex(-t * 16) + 900, .8), decay(17)), .9); mix(o, hiss(.2, 5200, .6, 28, .001), .5); return sat(o, 1.5); }, // 점등
    laserL() { // 끊기지 않는 광선: 전원 웅웅거림 위로 지지직 타는 소리
      const d = 1.2, o = buf(d); let p = 0; for (let i = 0; i < o.length; i++) { p = TA * i / R; o[i] = .5 * Math.tanh(3 * Math.sin(p * 120) + 1.6 * Math.sin(p * 240 + .7) + 1.1 * Math.sin(p * 480 + 2 * Math.sin(p * 5))) + .07 * Math.sin(p * 3360) + .05 * Math.sin(p * 3365 + 1); }
      const tone = mix(filt(o, 'bp', 520, .5), filt(o, 'bp', 1900, 1), .7); const n = loop(d, .15, D => { const a = mul(filt(noise(D), 'hp', 3400), t => .35 + .65 * Math.pow(Math.abs(Math.sin(Math.PI * 120 * t)), 3)); return sparks(mul(a, () => .34), () => 190, () => 1, 2400, 9500, .5); }); return mix(tone, n, 1.9);
    },
    flameA() { const d = .55, o = buf(d); mix(o, mul(filt(noise(d), 'bp', t => 180 + 1900 * Math.sin(Math.min(1, t * 4.5) * Math.PI * .72), .6), t => Math.min(1, t * 26) * ex(-t * 6)), 1.6); mix(o, mul(osc(.4, t => 88 * ex(-t * 7) + 44), decay(10, .012)), .35); return sat(o, 1.8); }, // 확 붙는 불
    flameL() { // 압축 가스가 타는 굉음. 낮은 펄럭임이 섞인다
      return loop(1.5, .2, D => { const fl = filt(brown(D, .004), 'lp', 16), a = mix(mix(filt(brown(D, .06), 'bp', 210, .5), filt(noise(D), 'bp', 620, .5), .6), filt(noise(D), 'hp', 2600), .13); let i = 0; mul(a, () => Math.max(.3, 1 + fl[i++] * .9)); for (let t = .03; t < D; t += rr(.07, .17)) mix(a, mul(filt(noise(.12), 'lp', rr(300, 700)), t => Math.sin(Math.PI * Math.min(1, t / .12))), rr(.4, 1.2), t); return sparks(sat(a, 2.2, .2), () => 26, () => 1, 1200, 5200, .3); });
    },
    saw() { // 두 행정 엔진이 치솟고 톱날이 강판을 긁는다
      const d = 2.2, e = buf(d), m = buf(d), g = chatter(.0006, .82, 1.06); let p = 0, c = 0, q = 0; const rev = t => (58 + 104 * Math.min(1, t * 4.2)) * (t > d - .3 ? 1 - (t - d + .3) * 1.6 : 1); for (let i = 0; i < e.length; i++) { const f = rev(i / R) * g(); p += f / R; q += f * 6.5 / R; if (p > 1) { p--; c = rr(.75, 1.15); } if (q > 1) { q--; m[i] = rr(.4, 1); } e[i] = c * ex(-p * 9) * (1 - p * 3) + rn() * .12 * ex(-p * 5); }
      const o = mix(mix(mix(buf(d), filt(e, 'bp', 230, 1.5), 1), filt(e, 'bp', 640, 1.6), .9), filt(e, 'bp', 1650, 1.1), .7); sat(unit(o), 2.4, .3); ring(o, mix(m, noise(d), .05), [[2350, 260, .5], [3480, 300, .6], [4900, 420, .5], [6700, 520, .35]], .55); mix(o, filt(noise(d), 'bp', 3600, 1.4), .16); return sat(mul(o, t => Math.min(1, t * 22) * Math.min(1, (d - t) * 4)), 1.4);
    },
    cam() { // 거울 척, 막 찰칵, 섬광 펑, 축전기 충전음
      const d = .5, o = buf(d), e = buf(.2), b = rr(.07, .092); tick(e, 0, .0012, .8); tick(e, .011, .0008, .6); tick(e, b, .0014, 1); tick(e, b + .009, .0008, .5); ring(o, e, plate(1050, 7400, 9, 95, .4), .5); mix(o, hiss(.03, 3400, 1, 160, .0004), .5); mix(o, hiss(.03, 2700, 1, 150, .0004), .6, b); mix(o, blast(.0008, 1), .7, .014); mix(o, mul(filt(noise(.14), 'lp', 900), decay(36)), .7, .014); return mix(o, mul(osc(.36, t => 3600 + 9000 * t), t => Math.min(1, t * 9) * (1 - t / .36)), .035, .13);
    },
    hook() { // 압축 공기로 쏘고, 쇠사슬이 풀려 나가다 덥석 문다
      const d = 1.05, o = buf(d); mix(o, blast(.0045, 1.1), .9); mix(o, hiss(.35, 2600, .5, 15, .002), .7); mix(o, mul(osc(.2, t => 95 * (1 + ex(-t * 40))), decay(20)), .7); for (let t = .02; t < .8; t += rr(.012, .03) * (1 + t)) { const k = rr(.86, 1.2), g = rr(.09, .28) * (t < .3 ? 1 : .6); modes(o, [[1180 * k, 60, g], [2240 * k, 75, g * .9], [3390 * k, 95, g * .8], [4870 * k, 120, g * .6], [7020 * k, 170, g * .4]], t); }
      clank(o, .25, .42, 190, 4800, 16, 16); for (let i = 0; i < 9; i++) modes(o, [[2050, 210, .13], [3150, 260, .1]], .42 + i * .058); return sat(o, 1.3);
    },
    /* ---------- 폭발과 충돌 ---------- */
    boom0() { return S.boom(0); }, boom1() { return S.boom(1); }, boom2() { return S.boom(2); },
    boom(z) { // z 0 잔폭발, 1 차량 폭발, 2 대폭발
      const d = [.9, 1.95, 3.3][z], o = buf(d), k = rr(.88, 1.13), f0 = [80, 55, 39][z] * k, c = chatter([.006, .004, .0025][z], .35, 1.35);
      mix(o, blast([.0022, .0058, .012][z] * k, 1.1), 1); mix(o, hiss(.09, 2700, .4, 62, .0004), .9);
      mix(o, sat(mul(filt(noise(d), 'lp', t => [5600, 4700, 3900][z] * k * ex(-t * [17, 9, 5][z]) + [300, 210, 140][z], .7), t => Math.min(1, t * 900) * ex(-t * [12, 5.6, 3][z]) * c()), [4, 6, 7][z], .3), .85); // 찢어지는 중역
      mix(o, sat(mul(osc(d, t => f0 * (.72 + 2.1 * ex(-t * 24) + .28 * ex(-t * 3))), decay([12, 5.2, 2.7][z], .002)), 2), .68); // 초저음
      if (z) {
        const w = filt(brown(d, .004), 'lp', 11), low = filt(brown(d, .05), 'lp', z > 1 ? 210 : 260); let i = 0; mix(o, mul(low, t => Math.min(1, t * 14) * ex(-t * (z > 1 ? 1.35 : 2.4)) * Math.max(.2, 1 + w[i++] * 1.1)), 1.25); // 우르릉
        mix(o, mul(filt(noise(d), 'bp', t => 900 * ex(-t * 2) + 240, .5), t => Math.min(1, t * 9) * ex(-t * (z > 1 ? 3 : 4.6))), .75); // 불길이 부푸는 소리
        for (let n = 0; n < (z > 1 ? 7 : 4); n++) { const at = rr(.22, d * .62); const e = buf(.3); tick(e, 0, .0018, 1); ring(o, e, plate(rr(260, 700), 5200, 9, rr(18, 38)), rr(.04, .13) * (1 - at / d), at); } // 떨어지는 쇳조각
        sparks(o, t => t < .08 ? 1 : (z > 1 ? 95 : 70) * ex(-t * 1.6), t => ex(-t * 1.9), 900, 6200, .17); // 흙과 돌
      } else sparks(o, t => t < .05 ? 1 : 90 * ex(-t * 5), t => ex(-t * 4), 1500, 6500, .2);
      return sat(echo(o, z > 1 ? [[.24, .3, 1200], [.49, .22, 760], [.86, .15, 480], [1.35, .09, 340]] : z ? [[.17, .24, 1400], [.33, .16, 850], [.56, .1, 560]] : [[.12, .16, 1500], [.23, .1, 900]]), 1.15);
    },
    crash() { // 강판이 우그러지고, 유리가 쏟아지고, 부품이 떨어져 튄다
      const d = 1.6, o = buf(d), e = buf(.7), k = rr(.86, 1.16); tick(e, 0, .005, 1); for (let t = .004; t < .4; t += -Math.log(Math.random()) / 420) tick(e, t, rr(.0005, .002), Math.pow(Math.random(), 1.7) * ex(-t * 8.5)); // 주름이 잡힐 때마다 튀는 힘
      const m = buf(d); ring(m, e, plate(105 * k, 2600 * k, 24, 15), .42); ring(m, e, plate(620 * k, 7400, 18, 30, .1), .55); mix(o, sat(m, 2.6, .2), .75); mix(o, sat(mul(filt(noise(.4), 'bp', t => 1500 * ex(-t * 8) + 330, .6), decay(13)), 4), .5); mix(o, blast(.004, 1.1), .7); mix(o, mul(osc(.35, t => (110 * ex(-t * 16) + 47) * k), decay(12)), .95);
      mix(o, mul(filt(noise(.4), 'hp', 3400), decay(13, .003)), 1.15, .028); sparks(o, t => t < .03 ? 1 : 190 * ex(-t * 2.4), t => ex(-t * 1.9), 2700, 12500, .85);
      let at = rr(.5, .66), gap = rr(.19, .25), g = .1; const lo = rr(230, 420); for (let i = 0; i < 6 && at < d - .1; i++) { const b = buf(.4); tick(b, 0, .0015, 1); ring(o, b, plate(lo, 3900, 10, 17), g, at); at += gap; gap *= .66; g *= .7; } return sat(o, 1.25);
    },
    hit(v) { const o = buf(.3), e = buf(.05), k = rr(.85, 1.25); tick(e, 0, .0013, 1); ring(o, mix(buf(.3), e), plate(390 * k, 6400, 12, 42, .5), .6); mix(o, blast(.0011, 1), .6); mix(o, mul(osc(.12, t => 190 * ex(-t * 30) + 85), decay(38)), .5); if (v % 3 === 2) mix(o, mul(osc(.28, t => 4300 * ex(-t * 3.6)), decay(13, .004)), .1); return o; }, // 차체에 맞은 탄. 셋 중 하나는 튕겨 나간다
    thud() { const o = buf(.42); for (const [t, g, f] of [[0, 1, 58], [.17, .7, 70]]) { mix(o, mul(osc(.22, s => f * (1 + .8 * ex(-s * 40))), decay(17, .006)), g, t); mix(o, mul(filt(noise(.08), 'lp', 420), decay(38, .004)), g, t); } return sat(o, 2.4, .4); }, // 심장 박동
    /* ---------- 자동차 ---------- */
    honk(v) { // 승용차: 높은 판과 낮은 판 두 나팔이 함께 운다
      const L = [[.3], [.13, .2], [.62], [.4], [.1, .1, .22]][v % 5], gap = .075, d = L.reduce((a, b) => a + b + gap, .03), o = buf(d), b = [408, 388, 432, 372, 420][v % 5], q = [1.2, 1.25, 1.189, 1.26, 1.2][v % 5]; let at = 0;
      for (const D of L) { for (const h of [1, q]) { const a = osc(D, t => b * h * (1 - .05 * ex(-t * 75) - (t > D - .02 ? .03 : 0)) * (1 + .002 * Math.sin(t * 47)), p => Math.tanh(5 * Math.sin(p) + 1.7 + 1.1 * Math.sin(2 * p + .5))); mix(o, mul(a, t => Math.min(1, t * 95) * Math.min(1, (D - t) * 55) * (1 + .25 * ex(-t * 30))), .5, at); } at += D + gap; }
      return mix(mix(mix(buf(d), filt(o, 'bp', 760, .6), .6), filt(o, 'bp', 2150, 1.3), 1.1), filt(o, 'bp', 3700, 2), .8); // 철판 울림통
    },
    horn(v) { // 트럭 공기 경적: 압력이 차며 음이 올라붙고, 끊으면 처진다
      const d = [1.05, .8, 1.25][v % 3], F = [[155, 196, 233], [147, 185, 247], [164, 207, 246]][v % 3], o = buf(d); F.forEach((f, n) => { const s = .012 * n, w = p => Math.tanh(2.6 * (Math.sin(p) + .75 * Math.sin(2 * p + .3) + .6 * Math.sin(3 * p + .8) + .42 * Math.sin(4 * p) + .34 * Math.sin(6 * p) + .2 * Math.sin(9 * p))); mix(o, mul(osc(d, t => f * (1 - .055 * ex(-t * 34) - .07 * Math.max(0, 1 - (d - t) * 9)) * (1 + .0016 * Math.sin(t * 31 + n * 2)), w), t => Math.min(1, Math.max(0, t - s) * 26) * Math.min(1, (d - t) * 9)), .4); });
      const a = mix(mix(mix(buf(d), o, .35), filt(o, 'bp', 640, .8), .9), filt(o, 'bp', 1750, 1.2), .8); mix(a, mul(filt(noise(d), 'bp', 3000, .5), t => (.35 + ex(-t * 22)) * Math.min(1, (d - t) * 6)), .1); return sat(a, 1.4);
    },
    skid() { // 고무가 붙었다 미끄러졌다 하며 비명을 지른다
      const d = .85, w = filt(brown(d, .003), 'lp', 14), b = rr(720, 860); let i = 0; const o = buf(d), f = t => b * (1 + .1 * Math.sin(t * 9) - t * .16); for (const [h, g] of [[1, .7], [1.48, .5], [2.03, .45], [2.96, .3]]) { i = 0; mix(o, osc(d, t => f(t) * h * (1 + w[Math.min(w.length - 1, i++)] * .05), p => Math.tanh(2 * Math.sin(p + .5 * Math.sin(p)))), g); }
      const c = chatter(.012, .25, 1.2); mul(o, t => c() * (.7 + .3 * Math.sin(t * TA * 74))); mix(o, filt(noise(d), 'bp', t => 1500 - t * 380, 2.2), 1.3); return mul(sat(o, 1.2), t => Math.min(1, t * 20) * Math.min(1, (d - t) * 4.5));
    },
    vroom(v) { // 네 기통 폭발 간격에 배기관 울림을 입힌 가속, 중간에 변속
      const d = 1.65, src = buf(d), hi = [190, 165, 215][v % 3], sh = rr(.7, .85); let p = 0, n = 0, a = 1, w = 0; for (let i = 0; i < src.length; i++) { const t = i / R, g = t < sh ? Math.pow(t / sh, .8) : .5 + (t - sh) / (d - sh) * .5, f = 48 + (hi - 48) * g; p += f / R; if (p > 1) { p--; n++; a = [1, .82, .94, .76][n % 4] * rr(.92, 1.08); w = rn(); } src[i] = a * (ex(-p * 7) * (1 - p * 3.4)) + rn() * .16 * ex(-p * 4) + w * .02; }
      const o = mix(mix(mix(mix(buf(d), filt(src, 'bp', 105, 1.1), 1.1), filt(src, 'bp', 265, 1.7), 1), filt(src, 'bp', 610, 1.8), .8), filt(src, 'bp', 1500, 1.2), .5); sat(unit(o), 2.6, .35); mix(o, mul(filt(noise(d), 'bp', t => 420 + t * 900, .8), t => .1 + t * .1)); return mul(o, t => Math.min(1, t * 9) * Math.min(1, (d - t) * 2.4) * (Math.abs(t - sh) < .045 ? .45 : 1));
    },
    siren(v) { const d = 1.6, f = [t => 660 + 800 * (.5 - .5 * Math.cos(t * TA * 3.1)), t => 620 + 860 * Math.sin(Math.PI * t / d), t => t % .4 < .2 ? 960 : 720][v % 3], o = sat(osc(d, f, p => Math.sin(p) + .18 * Math.sin(3 * p)), 2.8); const h = mix(mix(buf(d), filt(o, 'bp', 1150, .7), 1), filt(o, 'bp', 2700, 1.6), .7); return echo(mul(h, t => Math.min(1, t * 40) * Math.min(1, (d - t) * 7)), [[.09, .2, 1600], [.21, .13, 1000]]); }, // 확성기 나팔을 지난 전자 사이렌 세 가지
    heliL() { // 날개가 공기를 때리는 두두두 + 터빈
      const n = 14, bp = 1 / 11.5, d = n * bp, o = buf(d); for (let i = 0; i < n; i++) { const g = rr(.85, 1.1), a = buf(bp * 1.7); mix(a, blast(.0095, 1), .9); mix(a, mul(filt(noise(.13), 'lp', 1100), decay(30, .003)), 2.2); mix(a, mul(filt(noise(bp * 1.6), 'bp', 850, .6), t => Math.pow(Math.sin(Math.PI * Math.min(1, t / (bp * 1.6))), 2)), .4); const s = Math.floor(i * bp * R); for (let j = 0; j < a.length; j++) o[(s + j) % o.length] += a[j] * g; }
      const F = f => Math.round(f * d) / d; for (let i = 0; i < o.length; i++) { const p = TA * i / R; o[i] += .055 * Math.sin(p * F(2130)) + .035 * Math.sin(p * F(3205)) + .13 * Math.tanh(3 * Math.sin(p * F(69))); } return mix(sat(o, 1.3), loop(d, .1, D => filt(brown(D, .08), 'bp', 420, .5)), .16);
    },
    drone(v) { // 프로펠러 넷이 어긋나게 윙윙대다 내리꽂힌다
      const d = 1.45, o = buf(d), b = rr(.92, 1.1); for (const f of [196, 209, 221, 236]) { const s = rr(0, 6); mix(o, osc(d, t => f * b * (.55 + .45 * Math.min(1, t * 7) + (t > .55 ? (t - .55) * .75 : 0)) * (1 + .013 * Math.sin(t * 23 + s) + .008 * Math.sin(t * 61 + s)), p => .5 * Math.sin(p) + .6 * Math.sin(2 * p + 1) + .35 * Math.sin(3 * p) + .4 * Math.sin(4 * p + 2) + .18 * Math.sin(8 * p) + .1 * Math.sin(13 * p)), .3); }
      mix(o, filt(noise(d), 'bp', t => 2200 + t * 1400, .7), .28); return mul(filt(o, 'hp', 260, .7), t => Math.min(1, t * 8) * (t < .55 ? .7 : .7 + (t - .55) * .5) * Math.min(1, (d - t) * 9));
    },
    /* ---------- 재장전과 기계 ---------- */
    rlM() { const o = buf(1); mix(o, S.servo(0), .3); mix(o, mul(filt(noise(.32), 'bp', t => 800 + t * 900, 1.3), t => Math.sin(Math.PI * Math.min(1, t / .32))), .42, .16); clank(o, .47, .4, 130, 3600, 20, 16); clank(o, .62, .26, 700, 5200, 60, 9); clank(o, .67, .3, 520, 4600, 55, 9); return mix(o, hiss(.3, 4200, .5, 13, .006), .26, .69); }, // 유도탄이 관에 밀려 들어가 잠긴다
    rlG() { const o = buf(.55), k = rr(.92, 1.1); clank(o, .004, .45, 620 * k, 5600, 60, 9); mix(o, hiss(.07, 2600, .9, 40, .012), .35, .13); clank(o, .17, .6, 480 * k, 5200, 46, 11); mix(o, hiss(.05, 3100, .9, 50, .01), .3, .27); return clank(o, .31, 1, 310 * k, 4800, 36, 13); }, // 탄창 끼우고 노리쇠 당겼다 놓기
    rlH() { // 유압 펌프가 끙끙대며 거대한 뭉치를 올린다
      const o = buf(1.3), h = mix(filt(osc(.86, t => 78 + 16 * Math.min(1, t * 4), saw), 'bp', 320, 1), filt(noise(.86), 'bp', 900, .7), .35); mix(h, osc(.86, t => 590 + 70 * Math.min(1, t * 3) + 6 * Math.sin(t * 70)), .1); mix(o, mul(h, t => Math.min(1, t * 9) * Math.min(1, (.86 - t) * 10)), .55); clank(o, .87, .55, 74, 2600, 11, 18); clank(o, .98, .22, 260, 3000, 24, 10); return mix(o, hiss(.36, 3300, .4, 9, .01), .4, .93);
    },
    rlE() { // 축전기 충전: 울림이 치솟고 계전기가 딸깍
      const d = 1, o = buf(d), f = t => 240 * Math.pow(13, Math.min(1, t / .84)); mix(o, mul(osc(d, f, p => Math.sin(p) + .35 * Math.sin(2 * p) + .2 * Math.sin(3 * p + .6)), t => t < .84 ? .12 + .5 * t : .54 * ex(-(t - .84) * 30)), .55); mix(o, mul(filt(osc(d, () => 120, saw), 'bp', 480, .8), t => Math.min(1, t * 6) * ex(-Math.max(0, t - .84) * 25)), .4); mix(o, mul(filt(noise(d), 'bp', f, 3), t => t * ex(-Math.max(0, t - .84) * 30)), .5); clank(o, .004, .22, 1300, 6000, 90, 7); return clank(o, .86, .5, 720, 5400, 60, 10);
    },
    latch(v) { const o = buf(.24), k = [1, .84, 1.18][v % 3]; clank(o, .003, .55, 760 * k, 6000, 70, 9); return clank(o, rr(.05, .072), 1, 430 * k, 5000, 40, 12); }, // 딸깍, 철컥
    servo(v) { const d = [.42, .3, .5][(v || 0) % 3], o = buf(d), f = t => (190 + 250 * Math.min(1, t * 13) * Math.min(1, .3 + (d - t) * 9)) * (1 + .01 * Math.sin(t * 120)); mix(o, osc(d, f, p => Math.sin(p) * .4 + .7 * Math.sin(3 * p) + .45 * Math.sin(5 * p + 1) + .3 * Math.sin(11 * p)), .4); mix(o, filt(noise(d), 'bp', 2400, 1.2), .3); mul(filt(o, 'hp', 300), t => Math.min(1, t * 60) * Math.min(1, (d - t) * 30)); mul(o, t => Math.min(1, t * 45) * Math.min(1, (d - t) * 26)); clank(o, d - .05, .07, 900, 5200, 80, 7); return o; }, // 모터와 기어
    /* ---------- 카드·버튼·코인 ---------- */
    flip(v) { const d = .2, o = buf(d), k = rr(.88, 1.15); mix(o, mul(filt(noise(d), 'bp', t => (1100 + 26000 * t * t + 2600 * t) * k, .7), t => Math.pow(Math.sin(Math.PI * Math.min(1, t / .15)), 2)), .75); const e = buf(.06); tick(e, 0, .0012, 1); ring(o, e, [[640 * k, 230, .8], [1420 * k, 300, .7], [2850 * k, 420, .6], [5100, 600, .4]], .9, .118); return mix(o, hiss(.05, 4600, .6, 90, .0006), .5, .119); }, // 휙 휘었다가 틱
    slap() { const o = buf(.42), k = rr(.9, 1.12), e = buf(.1); mix(o, blast(.0021, 1), .85); tick(e, 0, .002, 1); ring(o, mix(buf(.42), e), [[138 * k, 34, .9], [226 * k, 44, .6], [391 * k, 70, .45], [880 * k, 110, .5], [1720 * k, 170, .5]], .7); mix(o, hiss(.09, 1900, .4, 52, .0006), 2); return mix(o, mul(filt(noise(.3), 'lp', 950), decay(17, .008)), .3); }, // 두꺼운 카드가 판을 때린다
    rip(v) { const d = .2, o = buf(d), c = chatter(.02, .2, 1.4), up = rr(.8, 1.25); mix(o, mul(filt(noise(d), 'bp', t => (2300 + t * 13000) * up, .7), t => c() * Math.min(1, t * 90) * Math.min(1, (d - t) * 16)), .55); return sparks(o, () => 1100, t => Math.min(1, (d - t) * 12), 1700, 10500, .75); }, // 포일 섬유가 연달아 터진다
    foil() { const o = buf(.8), c = chatter(.0012, 0, 1); return sparks(sparks(o, t => 520 * c(), t => Math.min(1, t * 14) * Math.min(1, (.8 - t) * 3), 2300, 11500, .8), () => 24, t => ex(-t * 1.5), 1200, 4200, 1.1); },
    coin(v) { const o = buf(.62), k = [1, 1.07, .94, 1.13][v % 4]; let t = 0, g = 1, gap = rr(.06, .1); for (let i = 0; i < 3; i++) { modes(o, [[2640, 10], [2655, 11], [4490, 13], [5745, 16], [5770, 17], [7680, 24], [9230, 32], [11800, 46]].map(([f, q], n) => [f * k, q * (1 + i * .5), [.5, .45, .55, .4, .35, .3, .24, .15][n]]), t, g); tick(o, t, .0007, g * .8); t += gap; gap *= .62; g *= .42; } return o; }, // 짝을 이룬 고유 진동이 살짝 어긋나 반짝인다
    click(v) { const o = buf(.09), k = [1, 1.1, .92][v % 3], e = buf(.03); tick(e, 0, .0007, 1); ring(o, e, [[1750 * k, 240, .7], [3150 * k, 330, .5], [430 * k, 150, .6]], 1); return ring(o, e, [[2300 * k, 300, .6], [4100 * k, 420, .4]], .55, .034); },
    deny() { const o = buf(.3); for (const [t, f] of [[0, 148], [.115, 118]]) mix(o, mul(filt(sat(osc(.13, () => f, p => Math.sin(p) + .5 * Math.sin(2 * p) + .4 * Math.sin(3 * p)), 2.5), 'lp', 850), s => Math.min(1, s * 260) * Math.min(1, (.13 - s) * 30)), 1, t); return o; },
    bell() { const o = buf(1.7), f = 880; modes(o, [[f, 3.1, .8], [f * 1.003, 3.4, .35], [f * 2.756, 7.5, .32], [f * 5.404, 15, .16], [f * 8.933, 30, .08]]); mix(o, hiss(.02, 5200, .8, 260, .0004), .3); return mul(o, t => Math.min(1, t * 1400)); }, // 쇠막대 종(가온 880Hz)
    /* ---------- 귓가에서 나는 작은 소리(ASMR) ---------- */
    vinyl(v) { // 비닐 봉지를 쥐었다 놓는다: 굵은 접힘 몇 번 사이로 잔바스락이 몰렸다 풀린다
      const d = [.62, .48, .75][v % 3], o = buf(d), P = Array.from({ length: 5 + v % 2 * 2 }, () => [rr(0, d * .8), rr(.03, .09), rr(.4, 1)]), g = t => { let s = .05; for (const [a, w, k] of P) if (t > a) s += k * ex(-(t - a) / w) * Math.min(1, (t - a) * 260); return s * Math.min(1, (d - t) * 7); };
      sparks(o, t => 900 * Math.min(1.2, g(t)), t => .3 + g(t), 2600, 13000, .75); mix(o, mul(filt(noise(d), 'hp', 5200, .6), t => g(t)), .16); for (const [a, , k] of P) { const e = buf(.05); tick(e, 0, .0011, 1); ring(o, e, [[rr(1500, 2300), 130, .6], [rr(2900, 4200), 190, .5], [rr(5200, 7600), 260, .4]], .34 * k, a); } return o;
    },
    tear(v) { // 압착선을 따라 길게 찢는다: 이가 하나씩 풀리는 드르륵이 빨라지며 높아지고 끝에서 톡 끊긴다
      const d = .46, o = buf(d), e0 = .36, c = chatter(.01, .55, 1.25); mix(o, mul(filt(noise(d), 'bp', t => 1700 + 5200 * Math.min(1, t / e0), .8), t => c() * Math.min(1, t * 60) * (t < e0 ? .35 + .65 * t / e0 : ex(-(t - e0) * 60))), .5); for (let t = .01, k = 0; t < e0; k++) { const g = .45 + .55 * t / e0; mix(o, blast(rr(.0002, .0005), 1), g * rr(.6, 1), t); tick(o, t + .001, rr(.0006, .0014), g * .7); t += .0105 - .0062 * t / e0 + rr(-.0008, .0008); }
      sparks(o, t => t < e0 ? 700 : 120, t => Math.min(1, (d - t) * 9), 3000, 12500, .5); mix(o, blast(.0011, 1), .8, e0); return mix(o, mul(osc(.05, t => 900 * ex(-t * 40) + 260), decay(70)), .5, e0);
    },
    slide(v) { const d = [.2, .27, .16][v % 3], o = buf(d), k = rr(.88, 1.14); mix(o, mul(filt(noise(d), 'bp', t => (2100 + 3800 * Math.sin(Math.PI * t / d)) * k, .9), t => Math.pow(Math.max(0, Math.sin(Math.PI * t / d)), 1.6)), .8); return mix(o, mul(filt(noise(d), 'hp', 7600, .6), t => Math.pow(Math.sin(Math.PI * t / d), 2)), .22); }, // 카드가 카드 위를 스친다
    riffle(v) { const n = [11, 14, 9][v % 3], o = buf(.62); let t = .012; for (let i = 0; i < n; i++) { const e = buf(.03), k = rr(.93, 1.08) * (1 + i * .012), g = .5 + .5 * Math.sin(Math.PI * (i + 1) / (n + 1)); tick(e, 0, .001, 1); ring(o, e, [[720 * k, 210, .7], [1650 * k, 300, .6], [3100 * k, 430, .5], [5600 * k, 600, .3]], g, t); mix(o, hiss(.022, 4200 * k, .7, 190, .0006), g * .7, t); t += .034 - .0009 * i + rr(-.003, .003); } const e = buf(.05); tick(e, 0, .0018, 1); ring(o, e, [[330, 80, .8], [860, 130, .6], [2100, 220, .4]], .9, t + .03); return o; }, // 촤르륵 탁
    pop(v) { const o = buf(.13), k = [1, 1.12, .9][v % 3]; mix(o, mul(osc(.13, t => (380 + 900 * Math.min(1, t * 26)) * k), t => Math.min(1, t * 700) * ex(-t * 46)), 1); mix(o, blast(.0004, 1), .22); return mix(o, hiss(.014, 3600, .8, 300, .0003), .28); }, // 뽁
    tok(v) { const o = buf(.24), k = [1, .92, 1.08][v % 3], e = buf(.03); tick(e, 0, .0013, 1); ring(o, e, [[410 * k, 46, 1], [1105 * k, 74, .55], [2010 * k, 120, .35], [3480 * k, 190, .2]], 1); mix(o, mul(osc(.1, t => 150 * ex(-t * 20) + 92), decay(40)), .6); return mix(o, hiss(.02, 2600, .7, 220, .0004), .3); }, // 나무판에 말을 톡
    /* ---------- 맵의 바람과 생물. 이어 붙여 도는 6~7초 ---------- */
    nSan() { return loop(7, .6, D => { const o = wind(D, 520, .22); for (let t = .3; t < D - .5; t += rr(.5, 1.5)) chirp(o, t, rr(2600, 4200), 2 + Math.floor(rr(0, 4)), rr(.05, .22)); return leaf(o, D, .22); }); },
    nSea() { return loop(7, .7, D => { const o = buf(D); for (const [at, g] of [[-1, .8], [2.3, 1], [5.4, .75]]) mix(o, mul(filt(noise(3.6), 'lp', t => 500 + 3400 * Math.pow(Math.sin(Math.PI * Math.min(1, t / 3.6)), 2), .5), t => Math.pow(Math.max(0, t < 1.3 ? t / 1.3 : 1 - (t - 1.3) / 2.3), 1.7)), g, Math.max(0, at)); sparks(o, t => 60 + 60 * Math.sin(t * 2), () => .5, 3500, 9500, .1); gull(o, 1.4, .13); return gull(o, 5.1, .08); }); },
    nBridge() { return loop(7, .7, D => { const o = wind(D, 380, .5); gull(o, .9, .16); gull(o, 4.2, .1); for (const t of [2.4, 5.9]) modes(o, [[523, 2.2, .1], [1412, 5, .05], [2790, 9, .03]], t); return o; }); },
    nCity() { return loop(7, .6, D => { const o = mix(buf(D), filt(brown(D, .03), 'lp', 300), .35); cricket(o, D, 4300, .06); for (let i = 0; i < o.length; i++) o[i] += .012 * Math.sin(TA * 120 * i / R) + .008 * Math.sin(TA * 240 * i / R); for (const t of [1.6, 4.8]) mix(o, mul(filt(noise(1.7), 'bp', s => 1100 - s * 420, .6), s => Math.pow(Math.sin(Math.PI * s / 1.7), 3)), .16, t); return o; }); },
    nCanyon() { return loop(7, .8, D => { const o = wind(D, 300, .8, 3); mix(o, mul(filt(noise(D), 'bp', t => 640 + 170 * Math.sin(t * 1.8), 9), t => .5 + .5 * Math.sin(t * .9)), .5); for (const t of [2.1, 2.6, 5.2]) for (let i = 0; i < 4; i++) tick(o, t + i * rr(.05, .12), rr(.001, .003), .16 / (i + 1)); return o; }); },
    nSnow() { return loop(7, .8, D => { const o = wind(D, 760, .55, 2); mix(o, mul(filt(noise(D), 'bp', t => 1250 + 420 * Math.sin(t * .9), 5), t => .4 + .4 * Math.sin(t * 1.8)), .22); sparks(o, () => 22, () => 1, 5200, 12500, .12); for (const t of [1.2, 3.9, 5.8]) modes(o, [[2093, 3, .05], [3951, 5, .035], [5920, 8, .02]], t); return o; }); },
    nSpiral() { return loop(7, .7, D => { const o = wind(D, 460, .24); cricket(o, D, 3500, .09); for (const [t, f] of [[.8, 1175], [1.05, 1568], [1.5, 1397], [4.4, 1760], [4.7, 1175], [5.3, 1568]]) modes(o, [[f, 2.4, .06], [f * 2.76, 6, .03], [f * 5.4, 12, .012]], t); return o; }); },
    nHome() { return loop(7, .7, D => { const o = wind(D, 420, .26); cricket(o, D, 4900, .1); cricket(o, D, 3900, .05, 5.5); for (const t of [2.2, 5.4]) for (let i = 0; i < 4; i++) mix(o, mul(filt(noise(.07), 'bp', 2300, 3), s => Math.sin(Math.PI * s / .07)), .14, t + i * .11); return leaf(o, D, .4); }); },
    /* ---------- 큰 연출 ---------- */
    charge() { const d = 1, o = buf(d), f = t => 48 * Math.pow(15, Math.min(1, t / .82)), g = t => t < .82 ? Math.pow(t / .82, 1.7) : ex(-(t - .82) * 26); mix(o, mul(sat(osc(d, f, saw), 2), g), .3); mix(o, mul(osc(d, t => f(t) * 1.5), g), .25); mix(o, mul(filt(noise(d), 'bp', t => 260 * Math.pow(20, Math.min(1, t / .82)), 1.2), g), 1.3); sparks(o, t => 30 + 240 * t, t => g(t), 2200, 9000, .3); return o; }, // 빨아들이는 기운
    cast() { const d = 1.8, o = buf(d); mix(o, mul(filt(noise(d), 'bp', t => 220 * Math.pow(18, Math.min(1, t / .75)), 1.4), t => t < .75 ? (t / .75) ** 2 : ex(-(t - .75) * 7)), 1.1); for (const n of [0, 7, 12, 15, 19]) for (const u of [-1, 0, 1]) { const f = 146.8 * Math.pow(2, n / 12) * (1 + u * .0045), a = osc(d, t => f * (1 + .005 * Math.sin(t * 31 + n + u)), saw); mix(o, mul(mix(mix(filt(a, 'bp', 610, 5), filt(a, 'bp', 1090, 6), .6), filt(a, 'bp', 2450, 7), .3), t => Math.min(1, t * 2.2) * Math.min(1, (d - t) * 1.4)), .24); } return mix(o, fin(S.boom(1)), .6, .74); }, // 합창과 휘몰아침, 끝에 착지 충격
    evolve() { const d = 2.7, o = buf(d); for (let i = 0; i < 7; i++) clank(o, .04 + i * .082, .2 + i * .02, 300 + i * 70, 4600, 34, 11); mix(o, S.servo(2), .2, .02); mix(o, mul(osc(.72, t => 62 * Math.pow(12, t / .72), saw), t => (t / .72) ** 2 * .5), .5); mix(o, fin(S.boom(1)), .95, .6); [0, 4, 7, 12, 16].forEach((n, i) => { const f = 523 * Math.pow(2, n / 12); modes(o, [[f, 2.6, .17], [f * 2.756, 6, .07], [f * 5.4, 12, .03]], .64 + i * .035); }); return o; }, // 장갑판이 차례로 맞물리고 터진다
    jet() { // 머리 위를 낮게 가르고 지나간다
      const d = 2.8, P = 1.05, r = t => Math.sqrt(48 * 48 + (215 * (t - P)) ** 2), src = mix(mix(filt(brown(d, .1), 'bp', 380, .4), filt(noise(d), 'bp', 1700, .5), .7), osc(d, () => 2650, p => Math.sin(p) + .4 * Math.sin(1.5 * p)), .07); const c = chatter(.003, .7, 1.2); mul(src, () => c()); for (let t = 0; t < d; t += rr(.004, .02)) mix(src, blast(rr(.0005, .0015), 1), rr(.1, .4), t);
      const a = new Float32Array(src.length), c0 = r(0); for (let i = 0; i < a.length; i++) { const t = i / R, p = ((t - (r(t) - c0) / 340) * .72) * R, j = Math.max(0, Math.floor(p)), f = p - j; if (j + 1 < src.length) a[i] = (src[j] * (1 - f) + src[j + 1] * f) * Math.pow(48 / r(t), 1.25); } return sat(mul(unit(filt(a, 'lp', t => t < P ? 3500 + 6500 * t / P : 9500 * ex(-(t - P) * 2.4) + 420, .6)), t => Math.min(1, t * 6) * Math.min(1, (d - t) * 2.5)), 2);
    },
    hole() { const d = 2.4, o = buf(d); mix(o, mul(osc(d, t => 150 * ex(-t * 1.1) + 26), t => Math.min(1, t * 6) * Math.min(1, (d - t) * 3)), .8); mix(o, mul(filt(brown(d, .1), 'bp', t => 2400 * ex(-t * 1.5) + 90, 1.6), t => .3 + .7 * Math.abs(Math.sin(t * (9 + t * 9)))), 1.3); mix(o, mul(osc(d, t => 520 * ex(-t * .9) + 6 * Math.sin(t * 40)), t => .12 * Math.min(1, (d - t) * 2))); return mul(sat(o, 1.6), t => Math.min(1, t * 5) * Math.min(1, (d - t) * 6)); }, // 공간이 빨려든다
    dk() { const o = buf(.32); mix(o, mul(osc(.32, t => 48 + 170 * ex(-t * 46)), decay(12)), 1); mix(o, blast(.0009, 1), .5); return mix(o, hiss(.02, 3200, .7, 230, .0003), .5); }, // 북: 발판이 가죽을 때리는 딱 + 몸통
    ds() { const o = buf(.3), e = buf(.05); tick(e, 0, .0012, 1); ring(o, mix(buf(.3), e), [[186, 24, .8], [331, 34, .5], [520, 50, .35]], .8); return mix(o, mul(mix(filt(noise(.3), 'bp', 2100, .5), filt(noise(.3), 'hp', 5200), .5), decay(17, .001)), 1.2); },
    dh() { return mul(ring(buf(.09), noise(.09), [[6200, 700, .5], [8350, 800, .6], [10900, 900, .5], [13200, 900, .4]], 1), decay(58)); }, dO() { return mul(ring(buf(.34), noise(.34), [[5900, 500, .5], [8100, 600, .6], [10700, 700, .5]], 1), decay(12)); },
    /* ---------- 깔리는 소리 ---------- */
    road() { return loop(4, .4, D => { const w = filt(brown(D, .001), 'lp', 1), a = mix(filt(brown(D, .012), 'lp', 240), filt(brown(D, .16), 'bp', 900, .4), .55); let i = 0; mul(a, () => 1 + w[i++] * .25); for (let t = .3; t < D; t += rr(.5, 1.3)) { const l = rr(.5, .9); mix(a, mul(filt(noise(l), 'bp', s => 1500 - s * 700, .5), s => Math.pow(Math.sin(Math.PI * Math.min(1, s / l)), 3)), rr(.1, .32), t); } return a; }); }, // 노면 소음과 스쳐 가는 바퀴
    idle() { return loop(3, .3, D => { const o = buf(D); for (const [f, g] of [[25.3, 1], [29.1, .8], [21.7, .9], [33.4, .5]]) { let p = Math.random(), a = 1; const e = buf(D); for (let i = 0; i < e.length; i++) { p += f / R; if (p > 1) { p--; a = rr(.7, 1.1); } e[i] = a * ex(-p * 8) * (1 - p * 3) + rn() * .1 * ex(-p * 5); } mix(o, mix(filt(e, 'bp', rr(80, 130), 1.2), filt(e, 'bp', rr(260, 420), 1.4), .5), g); } return o; }); } // 막힌 차들의 공회전
  };
  // [변주 수, 표본율, 우선순위(작을수록 먼저)]
  const LIST = {
    click: [3, 32000, 0], flip: [4, 32000, 0], slap: [4, 32000, 0], deny: [1, 16000, 0], bell: [1, 32000, 0], coin: [4, 32000, 0], hit: [6, 32000, 1], shot: [5, 32000, 1], boom0: [4, 32000, 1], boom1: [4, 24000, 1], launch: [4, 32000, 1], crash: [5, 32000, 1], zap: [4, 32000, 1],
    vinyl: [3, 32000, 1], tear: [3, 32000, 1], slide: [3, 32000, 1], riffle: [3, 32000, 1], pop: [3, 32000, 0], tok: [3, 32000, 1], nSan: [1, 22050, 2], nSea: [1, 22050, 2], nBridge: [1, 22050, 3], nCity: [1, 22050, 3], nCanyon: [1, 16000, 3], nSnow: [1, 22050, 3], nSpiral: [1, 22050, 3], nHome: [1, 22050, 3],
    laserA: [3, 32000, 1], laserL: [1, 32000, 1], cam: [3, 32000, 1], flameA: [3, 16000, 1], flameL: [1, 24000, 1], horn: [3, 24000, 1], honk: [5, 24000, 1], cast: [1, 24000, 1], servo: [3, 24000, 2], latch: [3, 32000, 2], rlM: [3, 24000, 2], rlG: [3, 32000, 2], rlH: [3, 16000, 2], rlE: [3, 24000, 2],
    boom2: [3, 24000, 2], launchB: [3, 24000, 2], rail: [3, 32000, 2], hook: [3, 32000, 2], saw: [3, 24000, 2], drone: [3, 24000, 2], heliL: [1, 16000, 2], skid: [3, 24000, 2], vroom: [3, 16000, 2], siren: [3, 16000, 2], road: [1, 16000, 1], idle: [1, 8000, 2], charge: [1, 24000, 2], evolve: [1, 24000, 3], jet: [1, 24000, 3], hole: [1, 16000, 3], rip: [4, 32000, 2], foil: [3, 32000, 2], thud: [1, 8000, 3], dk: [1, 24000, 0], ds: [2, 32000, 0], dh: [1, 32000, 0], dO: [1, 32000, 0]
  };
  const loud = a => { const n = Math.floor(.1 * R), k = 1 - ex(-TA * 220 / R); let y = 0, s = 0, m = 0; for (let i = 0; i < a.length + n; i++) { if (i < a.length) { y += (a[i] - y) * k; const h = a[i] - y; s += h * h; } if (i >= n) { const j = i - n; if (j < a.length) { W += (a[j] - W) * k; const h = a[j] - W; s -= h * h; } } if (s > m) m = s; } W = 0; return Math.min(6, .2 / Math.sqrt(m / n + 1e-9)); }; let W = 0; // 휴대폰 스피커가 낼 수 있는 대역의 순간 음량을 재서 모든 소리를 같은 크기로 맞추는 배율
  const DR = { dk: 1.8, ds: 1.8, shot: 2.4, hit: 3, cam: 3.4, slap: 2.4, flip: 2.4, click: 2, latch: 2.6, rlM: 2.4, rlG: 2.6, rlH: 2.2, rlE: 2, boom0: 1.7, boom1: 1.9, boom2: 2.4, evolve: 2.6, crash: 1.6, rail: 2.2, zap: 2, launch: 1.6, launchB: 1.8, cast: 1.6, foil: 1.8, rip: 1.5, hook: 1.8, honk: 1.4, idle: 1.6 };
  return { LIST, make(k, v = 0) { R = LIST[k][1]; return fin(S[k](v), /L$|road|idle|^n[A-Z]/.test(k), DR[k]); }, loud };
};
