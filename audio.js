// 소리: synth.js가 Worker에서 만든 표본을 받아 거리·좌우·울림을 입혀 튼다. 음원 파일 없음.
// 길: 효과음 → 풀(소리압축) → 제한기 → 스피커, 음악·바탕음 → 눌림(폭발 때 살짝 작아짐) → 풀, 울림은 들판과 터널 두 가지.
const Snd = (() => {
  let ac, out, sfx, wet, wetT, mus, bg, bgS, amb, ambF, idl, again = null, crowd = 0, crowdT = 0, bigT = -9, muted = false, last = {}, nextT = 0, step16 = 0, timer = 0, heat = 0, playing = false; const bank = {}, V = [], held = {}, P = { pan: 0, far: 0, tun: 0, t: -1 }, TA = Math.PI * 2, low = (navigator.deviceMemory || 8) <= 3, MAX = low ? 16 : 26;
  const rn = () => Math.random() * 2 - 1, lim = (v, a, b) => Math.max(a, Math.min(b, v)), clock = () => performance.now();

  /* ---------- 표본 받기: 첫 터치 전부터 뒤에서 만들어 둔다 ---------- */
  const LIST = SYNTH().LIST, cap = n => low ? Math.min(3, n) : n, order = Object.keys(LIST).flatMap(k => Array.from({ length: cap(LIST[k][0]) }, (_, v) => [k, v, LIST[k][2] + v * 1.1])).sort((a, b) => a[2] - b[2]).map(q => q.slice(0, 2)); let got = 0;
  const take = (k, v, a, g) => { (bank[k] || (bank[k] = [])).push({ a, g, R: LIST[k][1] }); got++; };
  function slow() { const Y = SYNTH(), todo = order.slice(got).filter(q => q[1] < 3), go = () => { const [k, v] = todo.shift(); try { const a = Y.make(k, v); take(k, v, a, Y.loud(a)); } catch (e) { /* 소리 없이 진행 */ } if (todo.length) setTimeout(go, 40); }; if (todo.length) go(); } // Worker를 못 쓰는 곳: 하나씩 쉬어 가며 만든다
  setTimeout(() => {
    let w, url, done = false; const fail = () => { if (done) return; done = true; try { w && w.terminate(); } catch (e) { /* 무시 */ } slow(); };
    try { url = URL.createObjectURL(new Blob(['const Y=(' + SYNTH + ')();onmessage=e=>{for(const[k,v]of e.data){const a=Y.make(k,v);postMessage([k,v,a,Y.loud(a)],[a.buffer])}}'], { type: 'text/javascript' })); w = new Worker(url); w.onerror = fail; w.onmessage = e => { if (done) return; take(...e.data); if (got >= order.length) { done = true; w.terminate(); URL.revokeObjectURL(url); } }; w.postMessage(order); setTimeout(() => { if (!got) fail(); }, 6000); } catch (e) { fail(); }
  }, 300);
  function sample(k) { // 같은 변주가 연달아 나오지 않게 고른다. 아직 없으면 null
    const L = bank[k]; if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === L.at) i = (i + 1) % L.length; L.at = i; const q = L[i];
    if (!q.b) { let a = q.a, r = q.R, b; try { b = ac.createBuffer(1, a.length, r); } catch (e) { const m = Math.ceil(22050 / r), o = new Float32Array(a.length * m); for (let j = 0; j < o.length; j++) { const p = j / m, n = Math.floor(p), f = p - n; o[j] = a[n] * (1 - f) + (a[n + 1] || 0) * f; } a = o; b = ac.createBuffer(1, a.length, r * m); } b.copyToChannel ? b.copyToChannel(a, 0) : b.getChannelData(0).set(a); q.b = b; q.a = null; } return q;
  }

  /* ---------- 울림과 출력 ---------- */
  function space(tunnel) { // 들판: 방음벽 → 건너편 산 메아리 / 터널: 촘촘하고 오래 도는 울림
    const r = ac.sampleRate, d = tunnel ? 1.9 : low ? 1 : 1.5, b = ac.createBuffer(2, Math.floor(d * r), r); for (let c = 0; c < 2; c++) {
      const x = b.getChannelData(c); let y = 0; const E = tunnel ? [] : [[.019, .5, .002], [.034, .36, .003], [.058, .24, .005], [.17, .3, .018], [.31, .22, .03], [.52, .15, .045], [.83, .08, .06]].map(([t, g, w]) => [t * (1 + c * .07), g, w]);
      for (let i = 0; i < x.length; i++) { const t = i / r, k = tunnel ? .42 * Math.exp(-t * 2.4) + .06 : .55 * Math.exp(-t * 5) + .05; let e = tunnel ? Math.exp(-t * 3) * (1 + .5 * Math.cos(TA * t * 13)) * Math.min(1, t * 90) : Math.exp(-t * 6.5) * .16; for (const [a, g, w] of E) if (t > a - .001 && t < a + w * 5) e += g * Math.exp(-(t - a) / w); y += (rn() - y) * k; x[i] = y * e / Math.sqrt(k); }
    } return b;
  }
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, comp = (t, k, r, a, l) => { const c = ac.createDynamicsCompressor(); c.threshold.value = t; c.knee.value = k; c.ratio.value = r; c.attack.value = a; c.release.value = l; return c; };
    const glue = comp(-15, 10, 2, .015, .2), wall = comp(-4, 0, 20, .001, .08), trim = gain(.62), pre = gain(.5), clip = ac.createWaveShaper(), n = 4097, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, m = Math.abs(x); cv[i] = Math.sign(x) * (m < .72 ? m : .72 + .24 * Math.tanh((m - .72) / .24)); } clip.curve = cv; // 마지막 안전망: 0.96을 절대 넘지 않는다
    out = gain(muted ? 0 : 1); sfx = gain(.56); mus = gain(.3); bg = gain(1); bgS = gain(.5); bgS.connect(bg); amb = gain(0); idl = gain(0); wet = gain(.3); sfx.connect(glue); mus.connect(bg); amb.connect(bg); idl.connect(bg); bg.connect(glue); glue.connect(trim); trim.connect(wall); wall.connect(pre); pre.connect(clip); clip.connect(out); out.connect(ac.destination);
    const cv1 = ac.createConvolver(); // 울림 재료는 첫 터치를 붙잡지 않게 나중에 채운다
    setTimeout(() => { try { cv1.buffer = space(false); } catch (e) { /* 울림 없이 */ } }, 150); wet.connect(cv1); cv1.connect(glue); if (!low) { wetT = gain(.5); const c2 = ac.createConvolver(); setTimeout(() => { try { c2.buffer = space(true); } catch (e) { /* 울림 없이 */ } }, 900); wetT.connect(c2); c2.connect(glue); }
    ambF = ac.createBiquadFilter(); ambF.type = 'lowpass'; ambF.frequency.value = 900; ambF.connect(amb);
    { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } if (ac.state !== 'running' && ac.resume) ac.resume(); // iOS: 손가락이 닿은 순간 빈 소리를 틀어 잠금을 푼다
    const wake = () => { if (ac.state !== 'running' && !document.hidden) ac.resume(); }; for (const e of ['touchend', 'pointerup', 'keydown']) window.addEventListener(e, wake, { passive: true, capture: true }); document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend && ac.suspend() : ac.resume()); // 전화·앱 전환으로 끊기면 다음 터치에 되살린다
  }
  function bed() { // 도로 바탕음: 같은 표본을 좌우로 어긋나게 돌려 넓게 편다
    const put = (k, dest, rate) => { const q = sample(k); if (!q) return false; for (const c of [-1, 1]) { const s = ac.createBufferSource(); s.buffer = q.b; s.loop = true; s.playbackRate.value = rate * (1 + c * .013); let e = s; if (ac.createStereoPanner) { e = ac.createStereoPanner(); e.pan.value = c * .8; s.connect(e); } e.connect(dest); s.start(now(), c > 0 ? q.b.duration * .47 : 0); } return true; };
    if (!bed.a) bed.a = put('road', ambF, 1); if (!bed.b) bed.b = put('idle', idl, 1);
  }

  let nk = '', nn = null; // 맵의 자연 소리: 정비 시간에는 귀에 들리게, 싸울 때는 뒤로 물러난다
  function nature() {
    const k = typeof MAP !== 'undefined' && MAP ? 'n' + MAP.key[0].toUpperCase() + MAP.key.slice(1) : '', calm = typeof prep === 'function' && prep(), t = now(); if (k !== nk || !nn) { if (nn) { const o = nn; o.g.gain.setTargetAtTime(0, t, .4); o.L.forEach(s => s.stop(t + 2.5)); nn = null; } const q = k && sample(k); if (!q) return; nk = k; const g = ac.createGain(); g.gain.value = 0; g.connect(bg); nn = { g, q: q.g, L: [-1, 1].map(c => { const s = ac.createBufferSource(); s.buffer = q.b; s.loop = true; s.playbackRate.value = 1 + c * .011; let e = s; if (ac.createStereoPanner) { e = ac.createStereoPanner(); e.pan.value = c * .75; s.connect(e); } e.connect(g); s.start(t, c > 0 ? q.b.duration * .5 : 0); return s; }) }; }
    const m = typeof G === 'undefined' || !G ? '' : G.mode; nn.g.gain.setTargetAtTime(document.hidden || m === 'pause' || m === 'over' ? 0 : (G.demo ? .16 : calm ? .24 : .05) * nn.q, t, calm ? .6 : .35);
  }

  /* ---------- 틀기 ---------- */
  const now = () => ac.currentTime, ok = (k, gap) => { if (!ac || muted || ac.state !== 'running') return false; const t = now(); if (t - (last[k] || -9) < gap) return false; last[k] = t; return true; };
  const LIM = { shot: 5, hit: 4, boom0: 3, boom1: 3, boom2: 2, launch: 5, launchB: 3, crash: 3, zap: 3, honk: 3, coin: 3, rail: 2, saw: 2, vroom: 3, horn: 3, siren: 2, bell: 14, drone: 3 }, KEEP = /boom2|evolve|cast|rail|click|flip|slap|bell/;
  const cut = v => { const t = now(); v.end = 0; try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .012); v.s.stop(t + .07); } catch (e) { /* 이미 끝남 */ } };
  function room(k) { // 동시 발음 제한: 같은 소리는 가장 오래된 것부터, 전체가 넘치면 덜 중요한 것부터 끈다. 겹친 수를 돌려준다
    const t = now(); let n = 0, old = null, w = 0; for (const v of V) if (v.end > t) V[w++] = v; V.length = w; for (const v of V) if (v.k === k) { n++; if (!old) old = v; } if (n >= (LIM[k] || 3)) cut(old); else if (V.length >= MAX) cut(V.find(v => !v.keep) || V[0]); return n;
  }
  const where = () => clock() - P.t < 40 ? P : { pan: 0, far: 0, tun: 0 };
  function play(k, v = 1, o = {}) { // v 1 = 휴대폰 대역 기준 약 -14dB. o: r 빠르기, j 흔들림, w 울림, c 가운데, at 뒤로 미룸, lp 막힌 소리
    const q = sample(k); if (!q) return null; const n = room(k), p = o.c ? { pan: 0, far: 0, tun: 0 } : where(), t = now() + (o.at || 0), s = ac.createBufferSource(), g = ac.createGain(), r = (o.r || 1) * (1 + rn() * (o.j ?? .06)); s.buffer = q.b; s.playbackRate.value = r; g.gain.value = v * q.g * (1 - p.far * .6) / Math.sqrt(1 + n * .45) * (o.c ? 1 : .92 + Math.random() * .16); s.connect(g); let e = g;
    if (o.lp || p.far > .12) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = Math.min(o.lp || 2e4, 1500 + 14500 * Math.pow(1 - p.far, 2)); e.connect(f); e = f; } if (p.pan && ac.createStereoPanner) { const a = ac.createStereoPanner(); a.pan.value = p.pan; e.connect(a); e = a; } e.connect(sfx);
    const w = o.w ?? .3; if (w) { const z = ac.createGain(); z.gain.value = w * (1 + p.far * .8) * (1 - p.tun * .6); e.connect(z); z.connect(wet); if (wetT && p.tun > .05) { const y = ac.createGain(); y.gain.value = (w + .15) * p.tun; e.connect(y); y.connect(wetT); } }
    s.start(t); const d = q.b.duration / r, x = { k, s, g, t, end: t + d, keep: KEEP.test(k) }; V.push(x); return x;
  }
  function hold(k, v, d, r = 1) { // 이어지는 소리(광선, 화염, 헬기): 부르는 동안 끊기지 않고 돌다가 d초 뒤 잦아든다
    const t = now(); let h = held[k]; const p = where(); if (!h || h.end <= t) { const q = sample(k); if (!q) return; room(k); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = q.b; s.loop = true; s.playbackRate.value = r * (1 + rn() * .03); g.gain.value = 0; s.connect(g); let e = g, a = null; if (ac.createStereoPanner) { a = ac.createStereoPanner(); a.pan.value = p.pan; e.connect(a); e = a; } e.connect(bgS); const z = ac.createGain(); z.gain.value = .22; e.connect(z); z.connect(wet); s.start(t, Math.random() * q.b.duration); h = held[k] = { k, s, g, a, q: q.g, keep: true }; V.push(h); }
    const G = h.g.gain; G.cancelScheduledValues(t); G.setTargetAtTime(v * h.q * (1 - p.far * .6), t, .025); G.setTargetAtTime(0, t + d, .07); if (h.a) h.a.pan.setTargetAtTime(p.pan, t, .06); h.end = t + d + .4; try { h.s.stop(h.end); } catch (e) { /* 다음에 다시 */ }
  }
  function env(g, t, vol, dur, atk) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
  function tone(type, f0, f1, dur, vol, t = now(), dest = sfx, atk = .003) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, vol, dur, atk); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .02); }
  const semi = n => Math.pow(2, n / 12), bell = (f, v, t, d = .9) => { const x = play('bell', v * 5, { r: f / 880, j: 0, c: 1, w: .35, at: Math.max(0, t - now()) }); if (x) { const g = x.g.gain; g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t + d * .55, d * .22); x.end = Math.min(x.end, t + d * 1.5); } };
  const dip = z => { const t = now(), g = bg.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - z, t, .015); g.setTargetAtTime(1, t + .1 + z * .25, .16 + z * .3); }; // 폭발이 배경을 밀어낸다

  const S = {
    boom(p = 1) { if (p < 0) { if (ok('thud', .1)) play('thud', .55, { c: 1, w: .1, r: 1 + (p + .6) * .5 }); return; } const z = p > 1.8 ? 2 : p > .75 ? 1 : 0; if (!ac) return; const t = now(); crowd *= Math.exp(-(t - crowdT) / .45); crowdT = t; if (!ok('boom' + z, .05 + (2 - z) * .022 * Math.min(4, crowd)) || (z < 2 && t - bigT < .09)) return; // 폭발이 몰리면 잔폭발을 솎고 앞선 꼬리를 줄여 한 방 한 방이 들리게 한다
      if (z) bigT = t; if (crowd > 1) for (const v of V) if (v.b !== undefined && v.b <= z && v.end > t + .7 && v.t < t) { v.g.gain.setTargetAtTime(0, t + .03, .13); v.end = t + .7; v.s.stop(v.end); } const x = play('boom' + z, [1.1, 1.9, 2.3][z] * (.75 + Math.min(p, 2.4) * .2) / (1 + (2 - z) * .07 * crowd), { r: z === 1 ? 1.14 - p * .1 : 1, w: (.22 + p * .1) / (1 + crowd * .35), j: .09 }); if (x) x.b = z; crowd += 1; dip([.15, .4, .65][z] / (1 + crowd * .08)); },
    crash() { if (ok('crash', .07)) play('crash', 1.45, { j: .1, w: .25 }); }, hit(p = 0) { if (!ok('hit', .05 - p * .02)) return; play('hit', .3 + p * .62, { j: .14, w: .08 + p * .1, r: 1.06 - p * .24 }); if (p > .25) S.thump(p); }, // p 0~1: 세게 맞을수록 낮고 크다
    thump(p = .5) { if (!ok('thump', .07)) return; const t = now(), q = where(), v = (.2 + p * .34) * (1 - q.far * .6); tone('sine', 165 - p * 45, 40, .13 + p * .13, v, t, sfx, .002); if (p > .7) dip(.2 + p * .15); } /* 가슴을 치는 낮은 한 방 */, shot() { if (ok('shot', .06)) play('shot', .52, { w: .16, j: .05 }); },
    launch(b = 0, n = 1) { if (!ok('launch', .045)) return; const k = b > .5 ? 'launchB' : 'launch', v = .6 + b * .6; play(k, v, { j: .1 }); for (let i = 1; i < Math.min(n, low ? 2 : 4); i++) play('launch', v * (.6 - i * .1), { at: i * .06 + Math.random() * .02, r: 1.05 + i * .05, j: .1, w: .15 }); }, // n: 잇달아 나가는 발수
    zap() { if (ok('zap', .09)) play('zap', .72, { j: .12 }); }, beam() { if (ok('beam', .14)) play('laserA', .2, { r: 1.35, w: .1, j: .1 }); }, laser() { if (!ok('laser', .03)) return; if (!(held.laserL && held.laserL.end > now())) play('laserA', .5, { w: .2 }); hold('laserL', .42, .2); }, flame() { if (!ok('flame', .03)) return; if (!(held.flameL && held.flameL.end > now())) play('flameA', .5, { w: .2 }); hold('flameL', .42, .22); },
    rail() { if (!ok('rail', .1)) return; play('rail', 1.15, { w: .5, j: .04 }); dip(.25); again = play('rlE', .2, { at: .42, w: .1, j: .03 }); }, // 쏘고 나면 곧바로 다음 발을 충전한다
    honk(l = 1) { if (l && ok('honk', .22)) play('honk', .24 * l, { r: .94 + Math.random() * .12, j: 0, w: .4 }); }, horn() { if (ok('horn', .16)) play('horn', .55, { w: .4, j: .05 }); },
    cam() { if (ok('cam', .15)) play('cam', .5, { w: .15 }); }, saw() { if (ok('saw', .3)) play('saw', .5); }, hook() { if (ok('hook', .15)) play('hook', .72, { w: .25 }); }, drone() { if (ok('drone', .2)) play('drone', .5, { w: .2 }); }, heli() { if (ok('heli', .1)) hold('heliL', .3, 1.25); }, skid() { if (ok('skid', .5)) play('skid', .22, { j: .1 }); }, vroom() { if (ok('vroom', .22)) play('vroom', .55, { j: .1 }); }, coin() { if (ok('coin', .06)) play('coin', .2, { w: .08, j: .05 }); },
    reload(k = 'missile') { if (!ok('re' + k, .18)) return; if (k === 'energy' && again && again.t > now()) { cut(again); again = null; } const [s, v] = { missile: ['rlM', .3], gun: ['rlG', .3], heavy: ['rlH', .4], energy: ['rlE', .24] }[k] || ['rlM', .3]; play(s, v, { w: .12, j: .05 }); }, latch() { if (ok('latch', .06)) play('latch', .3, { w: .1, j: .08 }); }, servo() { if (ok('servo', .14)) play('servo', .15, { w: .06, j: .1 }); },
    combo(n) { if (!ok('combo', .03)) return; bell(392 * semi([0, 2, 4, 7, 9][n % 5] + 12 * Math.min(2, Math.floor(n / 5))), .075, now(), .45); },
    summon(tier) { if (!ok('summon', .05)) return; const t = now(); [[0], [0, 7], [0, 4, 7, 12], [0, 4, 7, 12, 16, 19], [0, 5, 7, 12, 17, 19, 24, 31]][tier].forEach((n, i) => bell(523 * semi(n), .085, t + i * .055, .8 + tier * .25)); if (tier > 2) { play('boom1', 1, { c: 1, w: .5 }); play('foil', .3, { r: 1.4, c: 1 }); } },
    cast(t) { if (ok('cast', .1)) play('cast', .55 + t * .17, { r: 1.12 - t * .06, w: .45, j: .02 }); }, evolve(f) { if (ok('evolve', .3)) { play('evolve', 1.4, { r: 1.08 - f * .05, w: .45, j: 0, c: 1 }); dip(.4); } }, level(n) { if (!ok('level', .05)) return; play('latch', .55); play('slap', .5); bell(440 * semi(n * 2), .08, now() + .05, .6); bell(660 * semi(n * 2), .065, now() + .12, .7); },
    flip() { if (ok('flip', .04)) play('flip', .95, { c: 1, w: .06, j: .1 }); }, slap() { if (ok('slap', .05)) play('slap', .85, { w: .18, j: .07 }); }, rip() { if (ok('rip', .04)) play('rip', .75, { c: 1, w: .06, j: .14 }); }, foil() { if (ok('foil', .1)) play('foil', .75, { c: 1, w: .08 }); },
    vinyl(v = 1) { if (ok('vinyl', .12)) play('vinyl', .62 * v, { c: 1, w: .03, j: .1 }); }, tear() { if (ok('tear', .12)) play('tear', .85, { c: 1, w: .05, j: .06 }); }, slide(v = 1) { if (ok('slide', .035)) play('slide', .42 * v, { c: 1, w: .03, j: .12 }); }, riffle() { if (ok('riffle', .1)) play('riffle', .6, { c: 1, w: .04 }); }, pop(n = 0) { if (ok('pop', .03)) play('pop', .42, { c: 1, w: .05, r: semi([0, 2, 4, 7, 9, 12][n % 6]), j: .02 }); }, tok(n = 0) { if (ok('tok', .04)) play('tok', .7, { w: .1, r: semi(n), j: .04 }); }, // 귓가의 작은 소리
    merge() { if (!ok('merge', .08)) return; const t = now(); play('latch', .7, { r: .8 }); [0, 7, 12, 19].forEach((n, i) => bell(587 * semi(n), .09, t + .1 + i * .05, .9)); },
    siren() { if (ok('siren', .7)) play('siren', .55, { j: .03, w: .45 }); }, charge() { if (ok('charge', .5)) play('charge', .65, { c: 1, w: .3, j: .03 }); }, jet() { if (ok('jet', .5)) { play('jet', 1.6, { w: .45, c: 1, j: .03 }); dip(.45); } }, hole() { if (ok('hole', .5)) { play('hole', .8, { c: 1, w: .4, j: 0 }); play('boom2', .8, { r: .62, c: 1 }); } },
    reel(i) { if (!ok('reel', .02)) return; play('latch', .5, { r: .85 + i * .12, c: 1 }); bell([392, 494, 659][i % 3], .075, now(), .5); }, click() { if (ok('click', .02)) play('click', .34, { c: 1, w: 0, j: .04 }); }, deny() { if (ok('deny', .12)) play('deny', .42, { c: 1, w: .05, j: .02 }); },
    boss() { if (!ok('boss', 1)) return; for (let i = 0; i < 3; i++) play('horn', .85, { at: i * .62, r: .62, w: .8, j: 0, c: 1 }); play('boom2', 1.2, { r: .8, c: 1 }); dip(.6); }, over() { if (ok('over', 1)) { [0, -2, -5, -9, -12].forEach((n, i) => bell(330 * semi(n), .12, now() + i * .26, 1.3)); play('skid', .4, { c: 1 }); play('crash', 1.1, { at: .7, c: 1 }); } },
    clear() { if (ok('clear', .5)) [0, 4, 7, 12, 16].forEach((n, i) => bell(523 * semi(n), .085, now() + i * .07, 1)); }
  };

  /* 158BPM 질주 록. heat(0~1)가 오르면 악기가 늘어난다. 드럼은 샘플, 기타는 왜곡 */
  let gtr; const bass = [0, 0, 12, 0, 0, 12, 0, 10, 0, 0, 12, 0, 3, 5, 6, 5], roots = [0, 0, -4, -2], lead = [12, 0, 15, 0, 17, 18, 17, 15, 12, 0, 10, 12, 0, 15, 0, 10];
  function kitUp() {
    const ws = ac.createWaveShaper(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 7); ws.curve = cv; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2700; f.Q.value = .8; gtr = ac.createGain(); gtr.gain.value = .6; gtr.connect(ws); ws.connect(f); const g = ac.createGain(); g.gain.value = .34; f.connect(g); g.connect(mus);
  }
  const hitD = (k, t, v) => { const q = sample(k); if (!q) return; const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = q.b; a.gain.value = v; s.connect(a); a.connect(mus); s.start(t); };
  function sched() {
    if (ac && ac.state === 'running' && playing) try { nature(); } catch (e) { /* 자연 소리 없이 */ }
    if (ac && ac.state === 'running' && Tune.step()) { nextT = 0; return; } if (!ac || !playing || muted || noTune || ac.state !== 'running') { nextT = 0; return; } if (!gtr) kitUp(); if (nextT < now()) nextT = now() + .05;
    while (nextT < now() + .2) {
      const i = step16 % 16, r = 41.2 * semi(roots[Math.floor(step16 / 16) % 4]), t = nextT; if (i % 4 === 0 || (i === 14 && heat > .3)) hitD('dk', t, .95); if (i % 8 === 4) hitD('ds', t, .7); if (i % 2 === 0 || heat > .5) hitD(i % 8 === 6 ? 'dO' : 'dh', t, .22);
      tone('sawtooth', r * semi(bass[i]), r * semi(bass[i]), .11, .3, t, mus); tone('sine', r * semi(bass[i]), r * semi(bass[i]), .11, .3, t, mus); if (heat > .25 && i % 8 === 0) for (const n of [12, 19, 24]) tone('sawtooth', r * semi(n), r * semi(n), .34, .28, t, gtr); if (heat > .55 && lead[i]) { const f = r * 4 * semi(lead[i] - 12); tone('sawtooth', f, f, .13, .16, t, gtr); } nextT += 60 / 158 / 4; step16++;
    }
  }
  /* 배경음악: 전투는 바탕(A) 위에 격해질수록 브라스(B)가 겹친다. 두 곡을 같이 틀어 두고 소리 크기만 바꾼다. 곡을 못 풀면 위의 합성 음악이 대신 나온다 */
  const Tune = (() => {
    const LEN = { battleA: 16, battleB: 16, boss: 8, title: 8 }, buf = {}, on = {}, D = {}; let bus = null, lp = null, st = 0, open = -1; // D: 맵 곡을 불러온 상태(1 부르는 중, 2 준비됨, -1 실패)
    const dec = (k, t, ok, no) => { const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); ac.decodeAudioData(a.buffer, q => { buf[k] = q; ok(); }, no); };
    /* music.js 는 첫 화면 무게의 절반이라 페이지가 다 뜬 뒤 뒤에서 받는다. 받는 동안은 조용히 기다리고, 못 받으면 합성음이 대신한다 */
    let gotM = 0; function fetchM() { if (gotM || typeof TUNES !== 'undefined') return; gotM = 1; const s = document.createElement('script'); s.src = 'music.js'; s.onload = () => { gotM = 2; if (st === 1) { st = 0; load(); } }; s.onerror = () => { gotM = 0; if (st === 1) st = -1; }; document.head.append(s); }
    addEventListener('load', () => setTimeout(fetchM, 300));
    function load() { if (st) return; st = 1; if (typeof TUNES === 'undefined') return fetchM(); bus = ac.createGain(); bus.gain.value = .62; lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = .5; bus.connect(lp); lp.connect(bg); TUNES.map = TUNES.map || {}; let n = 0; for (const k of Object.keys(LEN)) dec(k, TUNES[k], () => { if (++n === 4) st = 2; }, () => { st = -1; }); }
    function fetchMap(k) { // 맵 곡은 그 맵에 들어갈 때만 불러온다. 앞 맵의 곡은 풀어 둔 소리만 버린다(메모리)
      if (D[k]) return; D[k] = 1; const go = () => { const m = TUNES.map[k]; if (!m) { D[k] = -1; return; } for (const q in D) if (q !== k && D[q] === 2 && !on[q]) { delete buf[q + 'A']; delete buf[q + 'B']; delete D[q]; } let n = 0; const ok = () => { if (++n === 2) D[k] = 2; }, no = () => { D[k] = -1; }; LEN[k + 'A'] = LEN[k + 'B'] = 16 * 112 / m.bpm; dec(k + 'A', m.a, ok, no); dec(k + 'B', m.b, ok, no); };
      if (TUNES.map[k]) return go(); const s = document.createElement('script'); s.src = 'tunes/' + k + '.js'; s.onload = go; s.onerror = () => { D[k] = -1; }; document.head.append(s);
    }
    const start = (k, t) => { const s = ac.createBufferSource(), g = ac.createGain(), L = LEN[k] * 240 / 112; s.buffer = buf[k]; s.loop = true; s.loopStart = .33; s.loopEnd = .33 + L; g.gain.value = 0; s.connect(g); g.connect(bus); s.start(t, .33); return { s, g }; };
    const battle = () => { const k = typeof MAP !== 'undefined' && MAP ? MAP.key : 'san'; if (k === 'san') return 'battle'; fetchMap(k); return D[k] === 2 ? k : D[k] === -1 ? 'battle' : ''; };
    const want = () => { if (muted || noTune || typeof G === 'undefined' || !G || document.hidden) return ''; const m = G.mode; if (m === 'cine') return 'boss'; if (m === 'pause' || m === 'over') return ''; if (G.demo || m === 'win' || m === 'meta') { battle(); return 'title'; } return G.boss && G.boss.st !== 'dying' && G.boss.st !== 'enter' ? 'boss' : battle(); };
    const set = (e, v, d) => { const t = now(); e.g.gain.setTargetAtTime(v, t, d); };
    function step() {
      if (st !== 2) return st === 1; const w = want(), calm = typeof prep === 'function' && prep() ? 1 : 0; if (open !== calm) { open = calm; lp.frequency.cancelScheduledValues(now()); lp.frequency.setTargetAtTime(calm ? 1500 : 18000, now(), calm ? .5 : .16); } // 정비 시간에는 음악이 물속처럼 먹먹해졌다가 시작하면 확 트인다
      for (const k of new Set([...Object.keys(on), w])) { if (!k) continue; const L = k === 'boss' || k === 'title' ? [k] : [k + 'A', k + 'B']; if (k === w && !on[k]) { const t = now() + .04; on[k] = L.map(q => start(q, t)); on[k].off = 0; } const o = on[k]; if (!o) continue; if (k === w) { o.off = 0; set(o[0], k === 'title' ? .8 : 1, .25); if (o[1]) { const h = Math.max(0, Math.min(1, (heat - .12) / .45)); set(o[1], k === 'battle' ? h * 1.15 : .5 + h * .65, .9); } } else { for (const e of o) set(e, 0, .22); if (!o.off) o.off = now(); if (now() - o.off > 1.6) { for (const e of o) { try { e.s.stop(); } catch (x) { /* 이미 멈춤 */ } e.g.disconnect(); } delete on[k]; } } } return true;
    }
    return { load, step, get now() { return st + ':' + Object.keys(on).filter(k => on[k] && !on[k].off).map(k => k + on[k].map(e => e.g.gain.value.toFixed(2))).join(); }, duck(s) { if (!bus) return; const t = now(); bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(.16, t); bus.gain.linearRampToValueAtTime(.62, t + s); } };
  })();
  let noTune = (() => { try { return localStorage.getItem('jeongsok.v2.notune') === 'true'; } catch (e) { return false; } })();
  const safe = {}; for (const k in S) safe[k] = (...a) => { try { S[k](...a); } catch (e) { /* 소리 실패가 게임을 막지 않게 한다 */ } };
  const mouth = { m: null, x: 0, y: 0 }; // 맵 끝 터널 입구
  return {
    init, ...safe, get tune() { return Tune.now; }, music(on) { playing = on; if (!timer) timer = setInterval(sched, 60); if (ac) Tune.load(); }, heat(v) { heat = v; },
    at(x, y) { // 지금부터 나는 소리의 자리(논리 좌표). y까지 주면 화면 중심에서 먼 소리는 작고 먹먹하게, 터널 앞은 터널 울림으로
      P.t = clock(); P.far = P.tun = 0; if (y === undefined || typeof World === 'undefined' || !World.view) { P.pan = lim(x / 330, -.7, .7); return; } const v = World.view, X = x - v.tx * 10, Y = y - v.tz * 10; P.pan = lim(X / 260, -.75, .75); P.far = lim((Math.hypot(X, Y) - 170) / 560, 0, .85);
      if (typeof pos === 'function' && typeof MAP !== 'undefined' && MAP) { if (mouth.m !== MAP) { const q = pos(LEN, 0); mouth.m = MAP; mouth.x = q.x; mouth.y = q.y; } P.tun = lim(1 - Math.hypot(x - mouth.x, y - mouth.y) / 260, 0, 1); }
    },
    road(flow, on) { if (!ac) return; const k = lim((flow - 45) / 65, 0, 1), t = now(); if (on) bed(); amb.gain.setTargetAtTime(on ? .05 + k * .1 : 0, t, .4); idl.gain.setTargetAtTime(on ? .16 * (1 - k) : 0, t, .6); ambF.frequency.setTargetAtTime(260 + k * 3200, t, .5); }, // 막히면 여러 대의 공회전, 뚫리면 시원한 주행풍
    duck(s) { if (!ac) return; Tune.duck(s); const t = now(); mus.gain.cancelScheduledValues(t); mus.gain.setValueAtTime(.05, t); mus.gain.linearRampToValueAtTime(.3, t + s); }, mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 1; }, get muted() { return muted; }, get tunes() { return !noTune; }, set tunes(v) { noTune = !v; },
    get ready() { return got / order.length; }, get voices() { return V.length; },
    test() { const r = {}, Y = SYNTH(); for (const k in LIST) { const t = clock(), a = Y.make(k, 0); let p = 0, s = 0, bad = 0; for (const x of a) { if (!isFinite(x)) bad++; p = Math.max(p, Math.abs(x)); s += x * x; } r[k] = [(a.length / LIST[k][1]).toFixed(2), p.toFixed(2), Math.sqrt(s / a.length).toFixed(3), bad, Math.round(clock() - t)].join(' '); } return r; }
  };
})();
