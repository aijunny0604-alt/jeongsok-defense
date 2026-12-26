/* 맵 목록과 공용 소품, 맵 교체·고르기 화면. 맵 하나하나는 maps/<열쇠>.js 에 있고 addMap 으로 등록한다(쓰는 법: MAP_GUIDE.md).
   Maps: use(key) 맵 교체, want() 고른 맵, open(back) 맵 고르는 화면, record(wave) 맵별 기록 */
const MapKit = (() => {
  const PI = Math.PI, C3 = THREE;
  /* ---------- 여러 맵이 함께 쓰는 소품 ---------- */
  const pineB = (top = '#ffffff', cap) => { const b = new Build().cyl(0, .6, 0, .22, .16, 1.4, '#6b4c33', 'y', 6); [[1.8, 1.5, 2.1], [2.9, 1.15, 1.9], [3.9, .75, 1.7]].forEach(([y, r, h]) => { b.add(new C3.ConeGeometry(r, h, 8), top, 0, y, 0); if (cap) b.add(new C3.ConeGeometry(r * .74, h * .6, 8), cap, 0, y + h * .24, 0); }); return b; };
  const leafB = () => { const b = new Build().cyl(0, .8, 0, .26, .18, 1.8, '#6b4c33', 'y', 6); [[0, 2.5, 0, 1.35], [.8, 2.1, .3, .95], [-.7, 2.2, -.4, 1], [.1, 3.3, -.2, .95]].forEach(([x, y, z, r]) => b.add(new C3.IcosahedronGeometry(r, 1), '#ffffff', x, y, z)); return b; };
  const rockB = (c = '#8f8779') => new Build().add(new C3.DodecahedronGeometry(1, 0), c);
  const car = (b, x, y, z, a, col) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v, h, w, hh, d, k) => b.box(x + u * c + v * s, y + h, z - u * s + v * c, w, hh, d, k, 0, a, 0); P(0, 0, .55, 4, .7, 1.9, col); P(-.2, 0, 1.15, 2.1, .6, 1.6, '#2c3a4c'); P(-.2, 0, 1.5, 1.9, .1, 1.6, col); P(0, 0, .22, 3.2, .3, 2, '#17191b'); };
  const place = (K, L, r, h) => L.filter(([x, z]) => K.free(x, z, r, h));
  const quads = (L, map, cols, rows, o = {}) => { // 그림 한 장(칸 나눔)에서 잘라 쓰는 간판 묶음 [칸, x, y, z, w, h, 회전]
    const P = [], U = [], I = []; L.forEach(([n, x, y, z, w, h, a = 0], i) => { const u = n % cols / cols, v = 1 - (Math.floor(n / cols) + 1) / rows, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2; P.push(x - c, y - h / 2, z + s, x + c, y - h / 2, z - s, x + c, y + h / 2, z - s, x - c, y + h / 2, z + s); U.push(u, v, u + 1 / cols, v, u + 1 / cols, v + 1 / rows, u, v + 1 / rows); const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
    const g = new C3.BufferGeometry(); g.setAttribute('position', new C3.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new C3.Float32BufferAttribute(U, 2)); g.setIndex(I); return new C3.Mesh(g, new C3.MeshBasicMaterial({ map, ...o }));
  };
  const sail = c => { const b = new Build().ext([[-1.9, .1], [-1.5, -.6], [1.4, -.6], [2.3, .2]], 1.3, '#ffffff', 0, .12); b.box(.1, .22, 0, 3.4, .12, 1.4, '#c98f55').cyl(.2, 2.5, 0, .07, .07, 4.8, '#8a5a34', 'y', 6); b.ext([[-1.7, .8], [.05, .8], [.05, 4.7]], .1, c, 0, .02).ext([[.35, .8], [1.9, .8], [.35, 4]], .1, '#ffffff', 0, .02); return b; },
    fish = c => new Build().ext([[-2.6, .5], [-2.3, -.7], [2, -.7], [3.2, 1]], 1.8, c, 0, .16).box(0, .56, 0, 4.6, .14, 1.8, '#e9dfc6').rb(-.9, 1.5, 0, 1.6, 1.7, 1.5, '#ffffff', .1).box(-.9, 1.7, 0, 1.66, .5, 1.56, '#26475c').rb(-.9, 2.45, 0, 1.9, .2, 1.8, '#f0483e', .06).cyl(1.2, 2, 0, .06, .06, 3, '#8a5a34', 'y', 6), boatB = (kind, c = '#ff6f5e') => kind === 'fish' ? fish(c) : sail(c); // 배: 'sail' 돛단배, 'fish' 고깃배. 길이 약 5
  return { PI, C3, boatB, pineB, leafB, rockB, car, place, quads };
})();
const MAPS = [];
function addMap(f) { const m = typeof f === 'function' ? f(MapKit) : f, i = MAPS.findIndex(q => q.key === m.key); if (i >= 0) MAPS[i] = m; else MAPS.push(m); if (MAPS.length === 1) Plan.use(m); return m; } // 등록한 차례가 여는 차례

/* ---------- 맵 고르기·기록 ---------- */
const Maps = (() => {
  const VER = 2, get = k => MAPS.find(m => m.key === k), top = () => Math.max(0, best.wave || 0), unlocked = m => Stage.open(m), rec = () => { const r = load('mapbest') || {}; if (!r.san && top() && !Object.keys(r).length) r.san = top(); return r; }; // 예전 기록은 산골 고속도로 기록으로 친다
  const want = () => { const m = get(load('map')); return m && unlocked(m) ? m : MAPS[0]; };
  function use(key) { const m = get(key) || MAPS[0]; if (MAP !== m || !World.ready) World.load(m); return m; }
  const apply = key => use(key || want().key), choose = key => { const m = get(key); if (!m || !unlocked(m)) return false; store('map', key); return true; };
  const eul = t => t + ((t.charCodeAt(t.length - 1) - 44032) % 28 ? KE('을', '') : KE('를', '')); // 받침에 맞춰 을/를
  const seenL = () => { const s = load('mapseen'); return Array.isArray(s) ? s : ['san']; };
  function record(w, k = MAP.key) { if (!get(k)) return; const r = rec(); r[k] = Math.max(r[k] || 0, w); store('mapbest', r); const s = seenL(); if (!s.includes(k)) { s.push(k); store('mapseen', s); } }
  const news = () => { const s = seenL(); return MAPS.filter(m => unlocked(m) && !s.includes(m.key)); }; // 열렸지만 아직 구경 안 한 맵

  /* 약도: 진짜 사진이 나오기 전까지, 그리고 사진을 못 찍는 기기에서 쓴다 */
  function sketch(m, w = 300, h = 400) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = Plan.road(m).R, P = R.P.slice(R.i0, R.i1); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const p of P) { a = Math.min(a, p.x); b = Math.max(b, p.x); e = Math.min(e, p.z); f = Math.max(f, p.z); }
    const s = Math.min((w - 70) / (b - a), (h - 60) / (f - e)), X = p => w / 2 + (p.x - (a + b) / 2) * s, Y = p => h / 2 + (p.z - (e + f) / 2) * s, q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, m.tone[0]); q.addColorStop(1, m.tone[1]); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = m.tone[2]; g.globalAlpha = .5; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(i * 97 % w, i * 61 % h, 6 + i % 4 * 4, 0, TAU); g.fill(); } g.globalAlpha = 1; g.lineJoin = g.lineCap = 'round';
    for (const [l, k] of [[13.5, '#17141f'], [11.8, '#5b5f6e'], [.5, '#ffd21f']]) { g.lineWidth = l * s; g.strokeStyle = k; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))); g.stroke(); } return c.toDataURL('image/jpeg', .8);
  }
  const shots = {}; function shotOf(m) { const v = load('mapshot'); if (v && v.ver === VER) Object.assign(shots, v.s); return shots[m.key]; }
  function shoot(m) { try { use(m.key); shots[m.key] = World.photo(480, 640, [10, 14, 10, 14]).toDataURL('image/jpeg', .82); store('mapshot', { ver: VER, s: shots }); } catch (e) { console.warn(e); } return shots[m.key]; }

  /* 고르는 화면: 큰 사진 카드를 옆으로 넘긴다 */
  let el, row, dots, go, at = 0, tm = 0, backF = null, goF = null, opened = false; const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/></svg>';
  function build() {
    el = document.createElement('div'); el.className = 'modal'; el.id = 'maps'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', KE('맵 고르기', 'Pick a Map'));
    el.innerHTML = `<header><button id="mapX" aria-label="${KE('뒤로', 'Back')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${KE('어디로 갈까', 'Where to?')}</h2></header><div id="mapRow" tabindex="-1"></div><div id="mapDots" aria-hidden="true"></div><button class="go" id="mapGo"></button>`; document.body.append(el);
    row = el.querySelector('#mapRow'); dots = el.querySelector('#mapDots'); go = el.querySelector('#mapGo'); el.querySelector('#mapX').onclick = () => close(false); go.onclick = depart; row.addEventListener('scroll', () => { const i = near(); if (i !== at) { at = i; mark(); } clearTimeout(tm); tm = setTimeout(develop, 260); }, { passive: true });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(false); const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); slide(at + d); } }); addEventListener('resize', () => opened && slide(at, true)); let sx = 0, sl = 0, dn = false; // 마우스로도 끌어 넘긴다
    row.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; dn = true; sx = e.clientX; sl = row.scrollLeft; }); addEventListener('pointermove', e => { if (dn && Math.abs(e.clientX - sx) > 5) { row.classList.add('grab'); row.scrollLeft = sl - (e.clientX - sx); } }); addEventListener('pointerup', e => { if (!dn) return; dn = false; if (row.classList.contains('grab')) { const d = e.clientX - sx, i = Math.abs(d) > 50 ? clamp(from - Math.sign(d), 0, MAPS.length - 1) : from; row.classList.remove('grab'); slide(i); } }); let from = 0; row.addEventListener('pointerdown', () => { from = at; });
  }
  const near = () => { const c = row.scrollLeft + row.clientWidth / 2; let b = 0, d = 1e9; [...row.children].forEach((k, i) => { const q = Math.abs(k.offsetLeft + k.offsetWidth / 2 - c); if (q < d) { d = q; b = i; } }); return b; };
  function slide(i, now) { i = clamp(i, 0, MAPS.length - 1); const k = row.children[i]; row.scrollTo({ left: k.offsetLeft + k.offsetWidth / 2 - row.clientWidth / 2, behavior: now || reduce ? 'auto' : 'smooth' }); }
  function tiers() { // 깬 맵은 정체 단계를 골라 다시 도전한다
    MAPS.forEach((m, i) => { const e = row.children[i].querySelector('.mapT'); if (!e) return; const n = Grow.sel(m.key), t = Grow.top(m.key), o = Grow.odds(n), L = Grow.mods(m.key, n); e.innerHTML = `<button aria-label="${KE('단계 내리기', 'Lower level')}" ${n ? '' : 'disabled'}>-</button><div><b>${Grow.tierN(n)}</b><span>${L.length ? L.map(q => '<em>' + q[1] + '</em> ' + q[2]).join('<br>') : KE('기본 규칙', 'Normal rules')}</span><span>${KE(`보스 드롭 : 레전드리 이상 ${(o[3] + o[4]).toFixed(1)}%`, `Boss drop: Legendary+ ${(o[3] + o[4]).toFixed(1)}%`)}</span></div><button aria-label="${KE('단계 올리기', 'Raise level')}" ${n < t ? '' : 'disabled'}>+</button>`; const [a, b] = e.querySelectorAll('button'), go = d => ev => { ev.stopPropagation(); Grow.pickTier(m.key, n + d); Snd.flip(); tiers(); }; a.onclick = go(-1); b.onclick = go(1); });
  }
  function mark() { const m = MAPS[at], ok = unlocked(m); [...row.children].forEach((k, i) => k.classList.toggle('on', i === at)); [...dots.children].forEach((k, i) => k.classList.toggle('on', i === at)); go.textContent = ok ? KE('여기로 출동', 'GO!') : Stage.prev(m).name + KE('부터 깨자', ' first'); go.classList.toggle('lock', !ok); go.setAttribute('aria-disabled', !ok); if (ok) { const s = seenL(); if (!s.includes(m.key)) { s.push(m.key); store('mapseen', s); } } }
  function develop() { // 멈춰 선 카드의 진짜 3D 사진을 한 장 찍어 바꿔 끼운다. 한 번 찍으면 저장해 둔다
    if (!opened) return; const m = MAPS[at], im = row.children[at].querySelector('img'); if (shots[m.key]) return; requestAnimationFrame(() => setTimeout(() => { if (!opened || MAPS[at] !== m) return; const u = shoot(m); if (u) { im.classList.add('dev'); im.src = u; setTimeout(() => im.classList.remove('dev'), 500); } }, 0));
  }
  function open(back, start) { // back: 뒤로 눌렀을 때, start: 출동 눌렀을 때(없으면 새 판 시작)
    if (opened) return; if (!el) build(); opened = true; backF = back; goF = start; if (G) G.mode = 'meta'; const r = rec(), nw = news().map(m => m.key);
    row.innerHTML = MAPS.map((m, i) => { const ok = unlocked(m); return `<article class="mapC${ok ? '' : ' locked'}" data-i="${i}" style="--a:${m.tone[0]};--b:${m.tone[1]}"><img draggable="false" alt="${KE(`${m.name} 모습`, `View of ${m.name}`)}" src="${shotOf(m) || sketch(m)}">${Daily.hot(m) ? `<em class="hot">${KE('오늘 코인 +50%', 'Coins +50% today')}</em>` : nw.includes(m.key) ? `<em>${KE('새 맵', 'New map')}</em>` : ''}${ok ? '' : `<i class="lk">${LOCK}<span>${KE(`${eul(Stage.prev(m).name)} 깨면 열린다`, `Clear ${eul(Stage.prev(m).name)} to open`)}</span></i>`}<div><h3>${m.name}${Stage.of(m.key) ? `<span class="st" role="img" aria-label="${KE(`별 ${Stage.of(m.key)}개`, `${Stage.of(m.key)} stars`)}">${[1, 2, 3].map(q => `<svg viewBox="0 0 24 24"${q <= Stage.of(m.key) ? ' class="on"' : ''}><path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9z"/></svg>`).join('')}</span>` : ''}</h3><p>${m.twist}</p><small>${ok ? (r[m.key] ? `${KE('이 맵 최고', 'Best here')} <b>` + waveN(r[m.key]) + `</b>` : `${KE('목표', 'Goal')} <b>` + waveN(m.goal) + `</b>`) : m.desc}</small>${ok && Stage.of(m.key) ? '<div class="mapT"></div>' : ''}</div></article>`; }).join('');
    dots.innerHTML = MAPS.map(() => '<i></i>').join(''); [...row.children].forEach((k, i) => k.addEventListener('click', () => { if (i !== at) slide(i); })); modal('maps'); tiers(); at = MAPS.indexOf(want()); slide(at, true); mark(); go.focus({ preventScroll: true }); clearTimeout(tm); tm = setTimeout(develop, 420); Snd.click();
  }
  function depart() { const m = MAPS[at]; if (!opened) return; if (!choose(m.key)) { Snd.deny(); go.classList.remove('no2'); void go.offsetWidth; go.classList.add('no2'); return; } close(true); }
  function close(ok) { if (!opened) return; opened = false; clearTimeout(tm); Snd.click(); if (ok) { modal(''); if (goF) goF(); else { startDemo(); ask(() => begin()); } } else { startDemo(); if (backF) backF(); } }
  return { get cur() { return MAP; }, get all() { return MAPS; }, use, apply, want, choose, unlocked, record, news, best: k => rec()[k] || 0, open, close, get opened() { return opened; }, sketch, shoot, shot: m => shotOf(m) || sketch(m) };
})();
