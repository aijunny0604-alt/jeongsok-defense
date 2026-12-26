'use strict';
/* 육성: 두고두고 키우는 것은 모두 여기에 있다(저장 열쇠 'grow').
   무기 숙련도 Grow.of(id): 전투에서 쓰거나 겹치는 카드를 먹이면 오른다. 30레벨까지, 5레벨마다 특성 하나.
   내 레벨 Grow.lv, 특기 SKILL: 레벨마다 1점. 다 찍을 수 없어서 고르는 맛이 있다. 되돌리기는 공짜.
   정체 단계 tier(맵마다 0부터 끝없이): 깨면 다음 단계가 열린다. 단계마다 규칙 MODS 가 붙고 보스가 떨어뜨리는 카드가 좋아진다.
   판이 끝나면 pay(판, 이겼나)를 한 번 부른다. 이미 받은 구간(G.gw)은 다시 주지 않는다. 져도 경험치는 남는다. */
const Grow = (() => {
  const WMAX = 30, need = l => Math.round(80 * Math.pow(1.28, l - 1)), needP = l => Math.round(120 * Math.pow(1.11, l - 1));
  const TRAIT = [[5, '긴 팔', '사거리 +10%', { r: 1.1 }], [10, '빠른 손', '연사 +12%', { rate: 1.12 }], [15, '묵직한 한 방', '피해 +15%', { dmg: 1.15 }], [20, '선봉', '2레벨로 소환', { lv: 2 }], [25, '달인', '연사 +12%, 피해 +15%', { rate: 1.12, dmg: 1.15 }], [30, '각성', '진화한 채로 소환', { lv: 3 }]];
  const SKILL = [ // [열쇠, 이름, 설명(한 점마다), 한도, 묶음]
    ['dmg', '화력', '모든 피해 +3%', 20, 0], ['crit', '급소', '치명타 확률 +1%p', 10, 0], ['boss', '거물 사냥', '보스 피해 +5%', 10, 0],
    ['seed', '비상금', '시작 코인 +12', 10, 1], ['gold', '알뜰 정산', '구간 코인 +4%', 10, 1], ['cheap', '단골', '카드팩 값 -2%', 10, 1],
    ['rage', '뒷목', '참교육 충전 +6%', 10, 2], ['tap', '손맛', '직접 쏘는 유도탄 +12%', 10, 2], ['guard', '평정심', '교통 흐름 감소 -3%', 10, 2],
    ['luck', '금손', '보스가 좋은 카드를 떨어뜨린다', 10, 3], ['exp', '눈썰미', '무기 경험치 +5%', 10, 3]];
  const GROUP = ['화력', '살림', '지휘', '운'];
  const MODS = [['fast', '과속 단속', '정속충이 18% 빠르게 지나간다'], ['hard', '강철 차체', '체력 +30%, 대신 코인 +25%'], ['crowd', '명절 대이동', '정속충이 30% 더 온다'], ['cold', '방전', '참교육이 느리게 찬다. 직접 쏘는 유도탄은 2배'], ['poor', '긴축 재정', '구간 코인 -20%, 무기 경험치 +40%'], ['big', '화물 연대', '트럭과 버스가 몰려온다']];
  const d = { w: {}, px: 0, sk: {}, tiers: {}, day: '', h: {}, c: {}, fl: {}, hon: '', ...(load('grow') || {}) }; for (const k of ['w', 'sk', 'tiers', 'h', 'c', 'fl']) if (!d[k] || typeof d[k] !== 'object') d[k] = {};
  if (!load('grow') && best.total) d.px = best.total * 2; // 육성이 생기기 전부터 달려 온 사람은 그만큼 레벨을 받고 시작한다
  const save = () => { memo = {}; store('grow', d); }; let memo = {};
  const lvOf = (x, f, max = 999) => { let l = 1; while (l < max && x >= f(l)) x -= f(l++); return { lv: l, x: l >= max ? 0 : x, n: f(l) }; };
  const wx = id => lvOf(d.w[id] || 0, need, WMAX), me = () => lvOf(d.px, needP), sk = k => d.sk[k] || 0, used = () => Object.values(d.sk).reduce((a, b) => a + b, 0), left = () => Math.max(0, me().lv - 1 - used());
  function of(id) { // 전투가 쓰는 값. 1레벨이면 null
    if (memo[id] !== undefined) return memo[id]; const l = wx(id).lv; if (l < 2) return memo[id] = null; const o = { l, dmg: 1 + (l - 1) * .06, rate: 1, r: 1, lv: 1 };
    for (const [n, , , q] of TRAIT) if (l >= n) for (const k in q) o[k] = k === 'lv' ? q[k] : o[k] * q[k]; return memo[id] = o;
  }
  /* ---- 정체 단계 ---- */
  const top = k => d.tiers[k] === undefined ? (Stage.of(k) ? 1 : 0) : d.tiers[k] + 1, sel = k => Math.min(top(k), d.sel && d.sel[k] !== undefined ? d.sel[k] : top(k)), pickTier = (k, n) => { d.sel = { ...(d.sel || {}), [k]: Math.max(0, Math.min(top(k), n)) }; save(); };
  const mods = (k, n) => { if (n < 1) return []; const i = MAPS.findIndex(m => m.key === k), a = (i + n) % MODS.length, L = [a]; if (n > 5) L.push((a + 1 + n % (MODS.length - 1)) % MODS.length); return [...new Set(L)].map(q => MODS[q]); };
  const tierN = n => n ? '정체 ' + n + '단계' : '보통', has = m => !!(G.tier && !G.demo && G.mods && G.mods.includes(m)), T = () => G.demo ? 0 : G.tier | 0;
  // 순찰대 지원: 같은 맵에서 두 번 넘게 지면 한 번마다 체력 8%씩(30%까지) 깎아 준다. 깨면 사라진다
  const relief = () => 1 - Math.min(.3, Math.max(0, (d.fl[MAP.key] | 0) - 1) * .08), help = () => G.demo ? 1 : G.help ??= relief(), fail = () => { d.fl[MAP.key] = (d.fl[MAP.key] | 0) + 1; store('grow', d); };
  const start = () => { G.tier = sel(MAP.key); G.mods = mods(MAP.key, G.tier).map(m => m[0]); G.gw = 0; G.help = relief(); };
  /* ---- 보스가 떨어뜨리는 카드 ---- */
  const odds = n => { const q = 1 + n * .22 + (sk('luck') + bf('luck')) * .06, a = [55, 32, 11, 1.8, .2].map((v, t) => v * Math.pow(q, t)), s = a.reduce((x, y) => x + y); return a.map(v => v / s * 100); };
  function roll(n) { let x = Math.random() * 100, t = 0; const o = odds(n); while (t < 4 && (x -= o[t]) > 0) t++; const y = Math.random() * 100, h = y < .6 + n * .15 ? 2 : y < 5 + n ? 1 : 0; const c = { id: pick(UNITS.filter(u => u.t === t)).id, holo: h }; c.fresh = Vault.add(c); return c; }
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); };
  /* ---- 판 정산 ---- */
  /* ---- 계급장과 칭호 ----
     계급은 내 레벨로 오른다(CLASS, flow.js). 칭호는 업적으로 얻고 하나만 단다. 단 칭호의 버프만 걸린다 */
  const RC = ['#9fb0b8', '#7dffb0', '#46c8ff', '#b58cff', '#ffd21f', '#ff9a3c', '#ff5a3c', '#ff6bd6', '#e8f4ff', '#ffe14d'];
  const badge = (k = Goal.lv()) => { const c = RC[k], n = k % 3 + 1; return `<svg class="bdg" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2l16 5v15c0 10-7 16-16 20C11 38 4 32 4 22V7z" fill="#12181a" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>${k > 5 ? `<path d="M20 7l2.4 4.900 5.400.700-4 3.700 1 5.300-4.800-2.600-4.800 2.600 1-5.300-4-3.700 5.400-.700z" fill="${c}"/>` : ''}${Array.from({ length: n }, (_, i) => `<path d="M11 ${(k > 5 ? 27 : 17) + i * (k > 5 ? 5 : 7)}l9-5 9 5" fill="none" stroke="${c}" stroke-width="${k > 5 ? 3 : 4}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`; };
  const cn = k => d.c[k] || 0, vs = k => Vault.st(k), maxW = () => Math.max(...UNITS.map(u => wx(u.id).lv)), nW = l => UNITS.filter(u => wx(u.id).lv >= l).length, maxT = () => Math.max(0, ...Object.values(d.tiers)), dexN = () => Object.keys(Vault.dex).length;
  const HONOR = [ // [열쇠, 이름, 얻는 법, 지금, 필요, 버프, 버프 설명, 등급]
    ['k1', '정속충 사냥꾼', '정속충 100대 부수기', () => best.total || 0, 100, { dmg: .02 }, '모든 피해 +2%', 0], ['ult', '뒷목 잡은 자', '참교육 30번 쓰기', () => cn('ult'), 30, { rage: .1 }, '참교육 충전 +10%', 0], ['toss', '강속구 투수', '카드 100장 던지기', () => cn('toss'), 100, { toss: .4 }, '던진 카드 피해 +40%', 1], ['tap', '손가락 저격수', '유도탄 1,000번 직접 쏘기', () => cn('tap'), 1000, { tap: .25 }, '직접 쏘는 유도탄 +25%', 1],
    ['perf', '정타의 달인', '퍼펙트 200번', () => cn('perf'), 200, { crit: .02, rage: .08 }, '치명타 확률 +2%p, 참교육 충전 +8%', 1], ['sp', '필살 지휘관', '필살기 300번 쓰기', () => cn('sp'), 300, { dmg: .04 }, '모든 피해 +4%', 1], ['lose', '오뚝이', '20번 지고 또 일어나기', () => cn('lose'), 20, { guard: .08, seed: 40 }, '흐름 감소 -8%, 시작 코인 +40', 1], ['w15', '한 우물', '무기 하나를 15레벨로', maxW, 15, { exp: .12 }, '무기 경험치 +12%', 1], ['chest', '보물 트럭 단골', '보물상자 50개 열기', () => vs('chests'), 50, { gold: .08 }, '구간 코인 +8%', 1], ['map', '전국 1차로 해방군', '맵 8곳 모두 개통', () => MAPS.filter(m => Stage.of(m.key)).length, 8, { dmg: .05 }, '모든 피해 +5%', 2],
    ['neat', '무결점 운전', '교통 흐름 80% 위로 지키며 10번 클리어', () => cn('neat'), 10, { guard: .12 }, '흐름 감소 -12%', 2], ['combo', '연쇄 참교육러', '60연쇄 달성', () => cn('combo'), 60, { crit: .03 }, '치명타 확률 +3%p', 2], ['boss', '보스 전문 상담사', '보스 100명 부수기', () => vs('boss'), 100, { boss: .12 }, '보스 피해 +12%', 2], ['forge', '명장', '카드 합성 50번', () => vs('forge'), 50, { exp: .2 }, '무기 경험치 +20%', 2],
    ['dex', '카드 수집가', '도감 40종', dexN, 40, { luck: 4 }, '보스 드롭 운 +4', 2], ['star', '별 헤는 밤', '별 24개 모으기', () => MAPS.reduce((a, m) => a + Stage.of(m.key), 0), 24, { gold: .15 }, '구간 코인 +15%', 2], ['k2', '1만 대의 전설', '정속충 10,000대 부수기', () => best.total || 0, 10000, { dmg: .08 }, '모든 피해 +8%', 3], ['t5', '정체 해결사', '정체 5단계 클리어', maxT, 5, { boss: .2 }, '보스 피해 +20%', 3],
    ['w20', '무기고의 주인', '무기 5종을 20레벨로', () => nW(20), 5, { dmg: .06, exp: .1 }, '모든 피해 +6%, 무기 경험치 +10%', 3], ['w30', '각성자', '무기 하나를 30레벨로', maxW, 30, { crit: .06 }, '치명타 확률 +6%p', 3], ['wave', '끝을 본 자', '40구간 도달', () => best.wave || 0, 40, { rage: .25 }, '참교육 충전 +25%', 3], ['full', '살아 있는 도감', '도감 60종 완성', dexN, 60, { luck: 8, dmg: .06 }, '드롭 운 +8, 모든 피해 +6%', 4],
    ['t10', '지옥 정체 생존자', '정체 10단계 클리어', maxT, 10, { dmg: .12 }, '모든 피해 +12%', 4], ['k3', '10만 대의 신화', '정속충 100,000대 부수기', () => best.total || 0, 100000, { dmg: .15 }, '모든 피해 +15%', 4], ['all', '전설의 정비사', '무기 20종 모두 20레벨', () => nW(20), 20, { dmg: .1, crit: .05 }, '모든 피해 +10%, 치명타 +5%p', 4], ['t20', '1차로의 왕', '정체 20단계 클리어', maxT, 20, { dmg: .15, boss: .15 }, '모든 피해 +15%, 보스 피해 +15%', 4]];
  const HC = ['#c9d6d2', '#5cc8ff', '#c08bff', '#ffc62b', '#ff6a4a'], honor = () => HONOR.find(h => h[0] === d.hon) || null, bf = k => { const h = honor(); return h && h[5][k] || 0; };
  function check(quiet) { let n = 0; for (const h of HONOR) if (!d.h[h[0]] && h[3]() >= h[4]) { d.h[h[0]] = 1; n++; if (!d.hon) d.hon = h[0]; if (!quiet) news.push(h); } if (n) store('grow', d); return n; }
  const news = []; function tell() { // 전투 중 소식: 레벨 업, 진급, 칭호
    if (!news.length || G.demo || G.mode !== 'play') return; const h = news.shift(); banner('칭호 「' + h[1] + '」', h[6], HC[h[7]], 2.2); Snd.clear(); if (news.length) later(2.4, tell);
  }
  function wave() { // 구간을 뚫을 때마다 바로 경험치가 오른다
    if (G.demo) return; const a = me().lv, k = Goal.lv(); cnMax('combo', G.maxCombo); pay(G, false); const b = me().lv, z = Goal.lv(); hud(); check();
    if (b > a) later(1.5, () => { if (G.demo) return; banner(z > k ? '진급! ' + CLASS[z][1] : '레벨 업! Lv.' + b, z > k ? 'Lv.' + b + ' · 모든 피해 +3%' : '특기 점수 +' + (b - a), z > k ? RC[z] : '#ffe14d', 2.2); Snd.evolve(z > k ? 3 : 1); buzz([20, 40, 60]); const e = $('myR'); if (e) { e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); const q = e.getBoundingClientRect(); FM.pop(q.left + 22, q.top + 24, z > k ? 340 : 220, RC[z]); } }); later(b > a ? 4 : 1.5, tell);
  }
  const add = (k, n = 1) => { if (!G.demo) d.c[k] = cn(k) + n; }, cnMax = (k, v) => { if (v > cn(k)) d.c[k] = v; };
  function hud() { const e = $('myR'); if (!e) return; const m = me(), k = Goal.lv(), t = k + '|' + m.lv; if (e.dataset.k !== t) { e.dataset.k = t; e.innerHTML = badge(k) + `<b>${m.lv}</b><u></u>`; e.setAttribute('aria-label', '내 레벨 ' + m.lv + ', ' + CLASS[k][1]); } e.lastChild.style.setProperty('--w', m.x / m.n * 100 + '%'); }
  const rank = () => CLASS[Goal.lv()][1], call = () => { const h = honor(); return h && Math.random() < .5 ? h[1] : rank(); }, thanks = () => pick(['감사합니다 ' + call() + '님!', call() + '님 최고!', '역시 ' + call() + '!']), fear = () => pick([call() + ' 떴다!', '저 사람 ' + call() + ' 아냐?', '하필 ' + call() + '라니']);
  function pay(g, win) {
    if (!g || g.demo) return null; const n = g.tier | 0, w = Math.max(0, (g.wave | 0) - (g.gw | 0)), poor = (g.mods || []).includes('poor'); const acc = g.acc || (g.acc = { w: {}, px: 0, a: me() }), out = x => g.paid = { drop: [], tier: n, ...x, a: acc.a, z: me(), px: acc.px, w: Object.entries(acc.w).map(([id, q]) => ({ id, ...q })).sort((p, q) => q.x - p.x) }; if (!w && !win) return g.paid || (acc.px ? out({}) : null); g.gw = Math.max(g.gw | 0, g.wave | 0);
    const m = {}; for (const u of g.units || []) { if (!u) continue; const id = Array.isArray(u) ? u[0] : u.id; if (U[id]) m[id] = (m[id] || 0) + Math.sqrt(Array.isArray(u) ? 100 : (u.dm || 0) + 1); } const s = Object.values(m).reduce((a, b) => a + b, 0) || 1;
    const pool = w * 24 * (1 + n * .35) * (win ? 1.5 : 1) * (poor ? 1.4 : 1) * (1 + sk('exp') * .05 + bf('exp')), px = Math.round(w * 12 * (1 + n * .2) + (win ? 120 * (1 + n * .3) : 0)), res = { drop: [] };
    for (const id in m) { const x = Math.round(pool * m[id] / s), was = wx(id).lv, q = acc.w[id] || (acc.w[id] = { x: 0, was }); d.w[id] = (d.w[id] || 0) + x; q.x += x; } d.px += px; acc.px += px;
    if (win) { const key = g.map || MAP.key; delete d.fl[key]; const first = d.tiers[key] === undefined || d.tiers[key] < n; if (first) d.tiers[key] = n; res.open = first ? n + 1 : 0; if (first && d.sel) delete d.sel[key]; let k = 1 + (first && n ? 1 : 0); if (d.day !== today()) { d.day = today(); k++; res.day = 1; } while (k--) res.drop.push(roll(n)); if ((g.low1 ?? 100) >= 80) d.c.neat = cn('neat') + 1; }
    save(); return out(res);
  }
  const spareN = id => [0, 1, 2].reduce((a, h) => { const c = { id, holo: h }, k = ck(c); return a + Math.max(0, Math.min(Vault.spare(k), Vault.count(k) - 1)); }, 0);
  const FEED = [10, 25, 90, 400, 1600], FH = [1, 2.5, 8], feedX = id => [0, 1, 2].reduce((a, h) => { const k = ck({ id, holo: h }); return a + Math.max(0, Math.min(Vault.spare(k), Vault.count(k) - 1)) * FEED[U[id].t] * FH[h]; }, 0);
  function feed(id) { const x = feedX(id), a = wx(id).lv; if (!x || a >= WMAX) return 0; for (let h = 0; h < 3; h++) { const k = ck({ id, holo: h }), n = Math.max(0, Math.min(Vault.spare(k), Vault.count(k) - 1)); if (n) Vault.eat(k, n); } d.w[id] = (d.w[id] || 0) + x; save(); return wx(id).lv - a || .5; }
  /* ---------- 화면 ---------- */
  let el, tab = 'w', back = null, open_ = ''; const num = n => Math.round(n).toLocaleString('ko-KR'), bar = (a, b) => `<u style="--w:${Math.max(2, Math.min(100, a / b * 100))}%"></u>`;
  function build() { el = document.createElement('div'); el.className = 'modal'; el.id = 'growM'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '육성'); el.innerHTML = '<header><button data-g="x" aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2>육성</h2></header><div class="gwT"></div><div class="gwS" role="tablist"><button data-g="tab" data-v="w">무기</button><button data-g="tab" data-v="s">특기<i></i></button><button data-g="tab" data-v="h">계급·칭호</button></div><div class="gwB"></div>'; document.body.append(el); el.onclick = e => { const b = e.target.closest('[data-g]'); if (b) act(b); }; el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); }
  function head() { const m = me(), p = left(); el.querySelector('.gwT').innerHTML = `${badge()}<b>Lv.${m.lv}</b><span><i>${rank()}${honor() ? `<s style="color:${HC[honor()[7]]}">「${honor()[1]}」</s>` : ''}</i><em>${num(m.x)} / ${num(m.n)}</em>${bar(m.x, m.n)}</span>`; for (const b of el.querySelectorAll('.gwS button')) b.setAttribute('aria-selected', b.dataset.v === tab); const q = el.querySelector('.gwS i'); q.textContent = p || ''; q.hidden = !p; }
  function body() {
    const B = el.querySelector('.gwB'), y = B.scrollTop; if (tab === 'w') {
      const own = u => [0, 1, 2].some(h => Vault.dex[ck({ id: u.id, holo: h })]), L = UNITS.slice().sort((a, b) => own(b) - own(a) || wx(b.id).lv - wx(a.id).lv || (d.w[b.id] || 0) - (d.w[a.id] || 0) || b.t - a.t);
      B.innerHTML = L.map(u => { const o = own(u), q = wx(u.id), nx = TRAIT.find(t => q.lv < t[0]), x = feedX(u.id), on = open_ === u.id; if (!o) return `<div class="gwU no" style="--c:${TIERS[u.t].col}"><img alt="" src="${Models.shots[u.id]}"><div><b>${u.name}</b><small>${TIERS[u.t].name} · 아직 못 만난 무기</small></div></div>`;
        return `<div class="gwU${on ? ' on' : ''}" style="--c:${TIERS[u.t].col}"><button class="gwR" data-g="unit" data-v="${u.id}" aria-expanded="${on}"><img alt="" src="${Models.shots[u.id]}"><div><b>${u.name}<em>Lv.${q.lv}</em></b>${q.lv < WMAX ? bar(q.x, q.n) : bar(1, 1)}<small>${nx ? `${nx[0]}레벨 특성 · ${nx[1]}` : '모든 특성 달성'}</small></div>${x && q.lv < WMAX ? '<i class="up"></i>' : ''}</button>${on ? `<div class="gwD"><p>피해 <b>+${(q.lv - 1) * 6}%</b><span>${q.lv < WMAX ? `다음 레벨까지 ${num(q.n - q.x)}` : '최고 레벨'}</span></p><ul>${TRAIT.map(t => `<li class="${q.lv >= t[0] ? 'ok' : ''}"><i>${t[0]}</i><b>${t[1]}</b><span>${t[2]}</span></li>`).join('')}</ul><button class="go" data-g="feed" data-v="${u.id}" ${x && q.lv < WMAX ? '' : 'disabled'}>${q.lv >= WMAX ? '다 키웠다' : x ? `겹치는 카드 ${spareN(u.id)}장 먹이기 <small>경험치 +${num(x)}</small>` : '겹치는 카드가 없다'}</button></div>` : ''}</div>`; }).join('');
    } else if (tab === 'h') { const k = Goal.lv(), lv = me().lv;
      B.innerHTML = `<div class="gwL">${CLASS.map((c, i) => `<div class="${i === k ? 'me' : i < k ? 'ok' : ''}">${badge(i)}<b>${c[1]}</b><small>Lv.${c[0]}</small></div>`).join('')}</div><p class="gwP">계급마다 모든 피해 +3%, 시작 코인 +12</p><h3>칭호 <small>${Object.keys(d.h).length}/${HONOR.length} · 하나를 골라 달면 버프가 걸린다</small></h3>` + HONOR.slice().sort((a, b) => (d.hon === b[0]) - (d.hon === a[0]) || (d.h[b[0]] | 0) - (d.h[a[0]] | 0) || a[7] - b[7]).map(h => { const o = d.h[h[0]], n = Math.min(h[4], h[3]()), on = d.hon === h[0]; return `<div class="gwK gwH2${on ? ' on' : ''}${o ? '' : ' no'}" style="--c:${HC[h[7]]}"><div><b>${h[1]}</b><small>${h[6]}</small>${o ? '' : bar(n, h[4]) + `<small>${h[2]} · ${num(n)}/${num(h[4])}</small>`}</div>${o ? `<button data-g="hon" data-v="${h[0]}">${on ? '빼기' : '달기'}</button>` : ''}</div>`; }).join('');
    } else B.innerHTML = `<p class="gwP">남은 특기 점수 <b>${left()}</b><button data-g="reset" ${used() ? '' : 'disabled'}>다시 찍기</button></p>` + GROUP.map((n, g) => `<h3>${n}</h3>` + SKILL.filter(s => s[4] === g).map(s => `<div class="gwK"><div><b>${s[1]}</b><small>${s[2]}</small>${bar(sk(s[0]), s[3])}</div><em>${sk(s[0])}/${s[3]}</em><button data-g="sk" data-v="${s[0]}" aria-label="${s[1]} 올리기" ${left() && sk(s[0]) < s[3] ? '' : 'disabled'}>+</button></div>`).join('')).join('');
    B.scrollTop = y;
  }
  const paint = () => { head(); body(); };
  function act(b) {
    const v = b.dataset.v; ({
      x: close, tab: () => { if (tab === v) return; tab = v; Snd.flip(); paint(); el.querySelector('.gwB').scrollTop = 0; }, unit: () => { open_ = open_ === v ? '' : v; Snd.click(); body(); },
      feed: () => { const r = feed(v); if (!r) return Snd.deny(); r >= 1 ? Snd.evolve(1) : Snd.merge(); buzz(30); paint(); const e = el.querySelector('.gwU.on'); if (e) { e.classList.add('hit'); const q = e.getBoundingClientRect(); if (r >= 1) FM.pop(q.left + 40, q.top + 36, 220, '#ffd21f'); } },
      sk: () => { const s = SKILL.find(q => q[0] === v); if (!left() || sk(v) >= s[3]) return Snd.deny(); d.sk[v] = sk(v) + 1; save(); Snd.level(sk(v)); buzz(12); paint(); }, hon: () => { d.hon = d.hon === v ? '' : v; save(); d.hon ? Snd.slap() : Snd.flip(); buzz(12); paint(); }, reset: () => { d.sk = {}; save(); Snd.flip(); paint(); }
    })[b.dataset.g]();
  }
  function open(f, t) { if (!el) build(); check(1); back = f || null; if (t) tab = t; else if (left()) tab = 's'; G.mode = 'meta'; modal('growM'); paint(); Snd.click(); }
  function close() { Snd.click(); el.hidden = true; if (back) back(); else startDemo(); }
  /* 판이 끝난 화면에 붙는 결과: 떨어진 카드, 내 레벨, 무기 경험치 */
  function show(id, before, r) {
    let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; e.className = 'gwO'; before.before(e); } e.hidden = !r; if (!r) return; const up = r.z.lv - r.a.lv;
    e.innerHTML = (r.drop.length ? `<p class="gwH">보스가 떨어뜨린 카드${r.day ? '<em>오늘 첫 클리어 +1</em>' : ''}</p><div class="gwC">${r.drop.map((c, i) => `<div class="mini" style="--i:${i}">${face(c, c.fresh ? '<em>NEW</em>' : '')}</div>`).join('')}</div>` : '')
      + `<div class="gwM${up ? ' up' : ''}"><b>Lv.${r.z.lv}</b><span><i>${up ? '레벨 업! 특기 점수 +' + up : '내 경험치 +' + num(r.px)}</i>${bar(r.z.x, r.z.n)}</span></div><div class="gwW">${r.w.slice(0, 4).map(q => { const n = wx(q.id); return `<div class="${n.lv > q.was ? 'up' : ''}"><img alt="${U[q.id].name}" src="${Models.shots[q.id]}"><b>Lv.${n.lv}</b>${bar(n.x, n.n)}<small>+${num(q.x)}</small></div>`; }).join('')}</div>` + (r.open ? `<p class="gwN">${tierN(r.open)} 열림</p>` : '');
    if (up) setTimeout(() => Snd.evolve(1), 900);
  }
  function tips() { // 졌을 때 지금 바로 할 수 있는 일을 단추로 보여 준다
    const I = { up: '<path d="M12 4l7 8h-4v7H9v-7H5z"/>', card: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 9h6M9 13h6"/>', shop: '<path d="M4 8h16l-1 12H5zM8 8a4 4 0 0 1 8 0"/>', star: '<path d="M12 3l2.700 6 6.300.700-4.700 4.300 1.300 6.400L12 17.200 6.400 20.400l1.300-6.400L3 9.700 9.300 9z"/>', map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>' }, L = [], back = f => () => { Snd.click(); Over.close(); f(); };
    const bad = misplaced(); if (bad) L.push(['map', bad.u.name + ', 명당에 세우지 않았다', '가장 센 무기를 빛나는 자리로 끌어 옮기면 ' + bad.s.n, '다시 도전', () => $('again').click()]);
    const p = left(); if (p) L.push(['up', '특기 점수 ' + p + '점이 남았다', '화력이나 평정심을 찍으면 바로 강해진다', '찍기', back(() => open(null, 's'))]);
    const f = UNITS.filter(u => wx(u.id).lv < WMAX && feedX(u.id)).sort((a, b) => feedX(b.id) - feedX(a.id))[0]; if (f) L.push(['star', U[f.id].name + ' 키우기', '겹치는 카드 ' + spareN(f.id) + '장이 있다. 경험치 +' + num(feedX(f.id)), '먹이기', back(() => { open_ = f.id; open(null, 'w'); })]);
    if (Vault.unlocked('deck')) { const now = Vault.deck(), pw = K => K.reduce((a, k) => a + Math.pow(2.1, U[unck(k).id].t) * FIN[unck(k).holo].x, 0), r = Vault.RECO.map(q => [q, Vault.recommend(q.key)]).sort((a, b) => pw(b[1]) - pw(a[1]))[0]; if (r && pw(r[1]) > pw(now) * 1.15) L.push(['card', '더 센 덱을 짤 수 있다', '가진 카드로 ' + r[0].name + ' 덱을 추천한다', '덱 보기', back(() => go2('deck'))]); }
    if (Vault.unlocked('shop') && (Vault.free || Vault.coin >= 300)) L.push(['shop', Vault.free ? '오늘의 무료 카드팩' : '카드팩을 살 수 있다', Vault.free ? '하루 한 번, 공짜로 뜯자' : '금고 코인 ' + num(Vault.coin), '가기', back(() => Shop.open())]);
    if (!honor() && Object.keys(d.h).length) L.unshift(['star', '칭호를 달지 않았다', '달기만 해도 버프가 걸린다', '달기', back(() => open(null, 'h'))]);
    if (L.length < 3 && MAPS.some(m => Stage.of(m.key))) L.push(['map', '깬 맵에서 카드 모으기', '정체 단계를 올리면 보스 드롭이 좋아진다', '맵 고르기', back(() => Maps.open())]);
    let e = $('oTips'); if (!e) { e = document.createElement('div'); e.id = 'oTips'; $('oGrow') && !$('oGrow').hidden ? $('oGrow').before(e) : $('oGoal').before(e); } e.hidden = !L.length; e.innerHTML = '<h3>이렇게 하면 강해진다</h3>' + L.slice(0, 3).map((q, i) => `<button data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[q[0]]}</svg><span><b>${q[1]}</b><small>${q[2]}</small></span><em>${q[3]}</em></button>`).join(''); [...e.querySelectorAll('button')].forEach((b, i) => { b.onclick = L[i][4]; });
  }
  return { tips, of, sk, me, left, wx, top, sel, pickTier, mods, tierN, odds, has, start, pay, feed, feedX, open, close, show, roll, WMAX, TRAIT, SKILL, get data() { return d; }, save,
    hard: () => { const h = T() ? 13.5 + MAPS.indexOf(MAP) * 1.1 : MAP.hard || 1; return h < 3 ? h : h * Math.min(1, .5 + G.wave * .1); }, // 처음 다섯 구간은 몸풀기. // 정체 단계에서는 앞쪽 맵도 만만하지 않게 바탕 체력을 맞춘다
    help, fail, hp: () => help() * Math.pow(1.3, T()) * (has('hard') ? 1.3 : 1), badge, honor, rank, thanks, fear, wave, hud, n: add, check, HONOR, toss: () => G.demo ? 1 : 1 + bf('toss'), power: () => G.demo ? 1 : (1 + sk('dmg') * .03) * (1 + bf('dmg')), crit: () => G.demo ? 0 : sk('crit') * .01 + bf('crit'), boss: () => G.demo ? 1 : 1 + sk('boss') * .05 + bf('boss'), rage: () => G.demo ? 1 : (1 + sk('rage') * .06 + bf('rage')) * (has('cold') ? .6 : 1), tap: () => G.demo ? 1 : (1 + sk('tap') * .12 + bf('tap')) * (has('cold') ? 2 : 1), guard: () => G.demo ? 1 : 1 - sk('guard') * .03 - bf('guard'), gold: () => G.demo ? 1 : (1 + sk('gold') * .04 + bf('gold')) * (has('hard') ? 1.25 : 1) * (has('poor') ? .8 : 1), cheap: () => G.demo ? 1 : 1 - sk('cheap') * .02, seed: () => sk('seed') * 12 + bf('seed') };
})();
