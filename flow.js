'use strict';
/* 전투의 흐름: 멈추지 않는 3택 띠(Pick), 4구간마다 몰려오는 러시(Rush), 계급과 다음 목표(Goal).
   긴장과 이완: 전조 → 세 번의 물결 → 돌파 → 숨 고르기와 보상 선택 */

/* ---------- 3택 띠. 게임은 계속 달리고, 시간이 지나면 첫 번째를 고른 것으로 친다 ---------- */
const Pick = (() => {
  const el = document.createElement('div'); el.id = 'pick'; el.hidden = true; el.setAttribute('role', 'group'); document.body.append(el);
  const rv = document.createElement('div'); rv.id = 'rushV'; document.body.append(rv); let q = [], cur = null, g0 = null, busy = 0;
  function reset() { q = []; cur = null; busy = 0; el.hidden = true; }
  const has = k => (cur && cur.k === k) || q.some(o => o.k === k);
  function push(o) { if (cur && !cur.T && o.T) { q.unshift(cur); cur = null; busy = 0; } q.push(o); q.sort((a, b) => !a.T - !b.T); if (!cur) next(); } // 시간이 있는 것 먼저. 융합은 기다려 준다
  function next() {
    cur = q.shift() || null; el.classList.remove('out'); if (!cur) { el.hidden = true; return; } if (cur.ok && !cur.ok()) return next(); cur.t = cur.T; el.hidden = false; el.style.setProperty('--c', cur.col); el.style.setProperty('--p', 1); el.setAttribute('aria-label', cur.t0);
    el.innerHTML = `<header>${cur.pre || ''}<b>${cur.t0}</b>${cur.t1 || ''}${cur.no ? `<button class="no">${KE('나중에', 'Later')}</button>` : ''}</header><div class="o">${cur.o.map(o => o.html ? `<button class="${o.pk ? 'pk' : 'cd'}" style="--k:${o.c || '#fff'}">${o.html}</button>` : `<button style="--k:${o.c || '#fff'}"><b>${o.n}</b><span>${o.d}</span></button>`).join('')}</div><i${cur.T ? '' : ' hidden'}></i>`;
    [...el.querySelectorAll('.o button')].forEach((b, i) => { b.onclick = () => choose(i); }); { const b = el.querySelector('.no'); if (b) b.onclick = () => { cur.no(); Snd.click(); next(); }; } Snd.flip();
  }
  function choose(i, auto) {
    if (!cur || busy || G.mode !== 'play') return; const c = cur; if (c.ok && !c.ok()) return next(); busy = 1; el.querySelectorAll('.o button')[i].classList.add('hit'); el.classList.add('out'); if (!auto) { Snd.slap(); buzz(16); }
    c.cb(i); const g = G; setTimeout(() => { busy = 0; if (g !== G || cur !== c) return; next(); }, 330);
  }
  function tick(dt) { if (g0 !== G) { g0 = G; reset(); } if (!cur || busy) return; if (cur.ok && !cur.ok()) return next(); if (!cur.T) return; cur.t -= dt; el.style.setProperty('--p', Math.max(0, cur.t / cur.T)); if (cur.t <= 0) choose(0, 1); }
  const sync = () => { const v = !!cur && G.mode === 'play' && !G.demo && g0 === G && !hold.c; if (el.hidden === v) el.hidden = !v; const r = !!(G.rush && !G.cleared && !G.demo); if (document.body.classList.contains('rush') !== r) document.body.classList.toggle('rush', r); };
  return { push, has, tick, sync, reset, choose, get cur() { return cur; } };
})();

/* ---------- 러시: 4구간마다. 약한 정속충이 세 번에 나눠 몰려온다. 그동안 직접 쏘는 유도탄이 빨라지고 세진다 ---------- */
const RUSH = [
  { n: KE('출근길 러시', 'Morning Rush'), d: KE('전부 1차로로 쏟아진다', 'Everyone floods the fast lane'), p: ['sedan', 'compact', 'sedan', 'block'] },
  { n: KE('화물차 대행렬', 'Truck Convoy'), d: KE('느리고 단단한 놈들이 줄지어 온다', 'Slow, tough, and in a line'), p: ['truck', 'van', 'truck', 'compact'] },
  { n: KE('관광철 대란', 'Tour Bus Mayhem'), d: KE('노래 틀고 단체로 막는다', 'Singing and blocking together'), p: ['bus', 'van', 'camper', 'sedan'] },
  { n: KE('명절 귀성길', 'Holiday Traffic'), d: KE('올 수 있는 놈은 다 온다', 'Everyone who can come, comes'), p: ['sedan', 'truck', 'race', 'bus', 'compact', 'brake'] }
];
const Rush = {
  peek: w => Rush.due(w) ? RUSH[(w / 4 - 1) % RUSH.length] : null,
  due: w => !G.demo && w % 4 === 0 && w % 5 !== 0 && !Stage.due(w),
  start(w) {
    const R = RUSH[(w / 4 - 1) % RUSH.length], n = Math.min(24, 12 + Math.floor(w * .5)); G.rush = { R, hp: .7 + Math.min(.3, w * .02), cut: [Math.round(n * 2 / 3), Math.round(n / 3)] }; G.queue = Array.from({ length: n }, () => pick(R.p.filter(k => BAD[k].w <= w + 3))); G.spGap = 6.4 / n; G.spT = 2.6; G.waveT = 40;
    banner(R.n, R.d, '#ff5a3c', 2.5); Snd.siren(1); later(1.5, () => Snd.charge()); later(2.5, () => { trauma(.35); Snd.boom(1); }); if (!load('rushT')) { store('rushT', 1); toast(KE('러시! 직접 눌러 쏘는 유도탄이 두 배로 세다', 'RUSH! Missiles you fire yourself hit twice as hard'), 3600); }
  },
  gap() { if (!G.rush || !G.rush.cut.includes(G.queue.length)) return 0; G.rush.cut = G.rush.cut.filter(n => n !== G.queue.length); later(2, () => { if (G.rush && !G.cleared) { banner(G.rush.cut.length ? KE('또 온다!', 'MORE COMING!') : KE('마지막 물결!', 'LAST ONES!'), '', '#ff8a4a', 1.1); Snd.honk(1.2); trauma(.2); } }); return 3.1; },
  end() { // 돌파: 한꺼번에 풀어 준다
    const R = G.rush.R; G.rush = null; G.life = Math.min(100, G.life + 25); G.waveT = Math.max(G.waveT, 5.5); const c = Math.round((40 + G.wave * 10) * (MAP.coin || 1)); G.gold += c; banner(R.n + KE(' 돌파!', ' cleared!'), KE('코인 +', 'Coins +') + c + KE(', 숨 돌릴 시간', ', catch your breath'), '#7dffb0', 2.4); Snd.merge(); flash('#d8ffe8', .22); buzz([20, 40, 60]); G.fever = Math.max(G.fever, 3);
    const a = PERKS.filter(p => P(p.id) < p.max).sort(() => Math.random() - .5).slice(0, 3);
    later(1.4, () => Perk.offer(KE('돌파 보상', 'Rush Reward'), a));
  }
};

/* ---------- 융합은 띠로 고른다(시간 제한 없음). 보물상자는 저절로 받고, 맵을 깬 뒤에만 크게 연다 ---------- */
/* 특기 카드 셋: 다섯 구간마다, 러시를 뚫었을 때. 고른 특기는 그 판 끝까지 간다 */
const Perk = (() => {
  const C = { a: [KE('공격', 'ATK'), '#ff7a4d'], m: [KE('살림', 'Eco'), '#ffd21f'], s: [KE('지원', 'Support'), '#5cc8ff'] }, K = { multi: 'a', aoe: 'a', dmg: 'a', spd: 'a', crit: 'a', chain: 'a', tap: 'a', gold: 'm', cheap: 'm', luck: 'm', rage: 's', cap: 's', cool: 's' };
  const I = { multi: 'M7 20V9l2-4 2 4v11zM14 20v-9l2-4 2 4v9z', aoe: 'M12 2l2.500 6 6-2-3 5.500 5 3.500-6 .500.500 6.500-5-4-5 4 .500-6.500-6-.500 5-3.500L3.500 6l6 2z', dmg: 'M5 19l9-9M14 4l6 6-3 3-6-6zM4 20l3-1-2-2z', spd: 'M3 6l7 6-7 6zM12 6l7 6-7 6z', crit: 'M12 4a8 8 0 1 0 .1 0M12 9a3 3 0 1 0 .1 0M12 1v5M12 18v5M1 12h5M18 12h5', chain: 'M12 2c4 5 6 7 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 1-3 0-6 0-9z', gold: 'M12 3a9 9 0 1 0 .1 0M12 7v10M9 9.500h5M9 14.500h6', cheap: 'M4 4h8l9 9-8 8-9-9zM8 8v.1', tap: 'M10 21v-6l-3-3 2-2 2 2V5a1.500 1.500 0 0 1 3 0v6l5 1.500V21z', luck: 'M12 12c-5-1-7-4-5-7s5 0 5 4c0-4 3-7 5-4s0 6-5 7zM12 12c1 5 4 7 7 5s0-5-4-5M12 12c-1 5-4 7-7 5s0-5 4-5M12 12v10', rage: 'M13 2L5 14h6l-1 8 8-12h-6z', cap: 'M8 21L11 3M16 21L13 3M12 6v3M12 12v3M12 18v3', cool: 'M12 4a9 9 0 1 0 .1 0M12 8v5l3 2M9 1h6' };
  function offer(t, L) {
    if (G.demo || Pick.has('perk')) return; const a = L || PERKS.filter(p => P(p.id) < p.max).sort(() => Math.random() - .5).slice(0, 3); if (!a.length) return; Snd.clear();
    Pick.push({ k: 'perk', T: 0, t0: t, t1: KE('이번 판 끝까지', 'Lasts this run'), col: '#ffe14d', o: a.map(p => { const c = C[K[p.id]] || C.a, n = P(p.id); return { n: p.n, c: c[1], pk: 1, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[p.id] || I.dmg}"/></svg><small>${c[0]}</small><b>${p.n}</b><span>${p.d}</span><u>${p.max < 9 ? Array.from({ length: p.max }, (_, i) => `<s class="${i < n ? 'on' : i === n ? 'nx' : ''}"></s>`).join('') : n ? KE('지금 ' + n + '단계', 'Now Lv.' + n) : ''}</u>` }; }),
      cb: i => { const k = a[i].id; G.perk[k] = P(k) + 1; if (k === 'cap') G.life = Math.min(100, G.life + 30); Snd.summon(3); Snd.slap(); buzz([15, 30, 30]); if (G.cleared) mid(); ui(); } });
  }
  return { offer };
})();
const FCOL = ['#e8efe9', '#7fd0ff', '#d9a2ff', '#ffd35a', '#ff8a5c'];
const Flow = {
  tick(dt) {
    Pick.tick(dt); if (G.demo) return;
    if (G.cleared && !G.show && !G.won && G.wave && G.wave % 5 === 0 && G.perkAt !== G.wave) { G.perkAt = G.wave; later(1, () => Perk.offer(KE('특기 고르기', 'Pick a Perk'))); } // 5구간마다. 싸움 화면 그대로, 고를 때까지 정비 시간이 멈춘다
    if (G.cleared && !G.show && G.chests.length && (G.chT = (G.chT || 0) + dt) > 1) { // 싸우는 중에는 고르게 하지 않는다. 지금 가장 쓸모 있는 것을 알아서 준다
      G.chT = 0; const g = G.chests.shift(), L = lootOffers(g), o = (G.life < 55 && L.find(q => q.key === 'heal')) || L.find(q => q.key === 'card') || L.find(q => q.key === 'up') || L[0]; Vault.stat('chests', 1); LOOT[o.key].use(o.v); Snd.coin(); toast(CHEST[g].name + ' : ' + o.name + ', ' + o.text, 2600); mid(); ui(); }
    if ((G.fzT = (G.fzT || 0) - dt) < 0) { G.fzT = .4; if (!Pick.has('fuse') && !Coach.on) { const id = Flow.fusable(); if (id) Flow.fuse(id); } }
  },
  /* 융합 미리 보기: 이 무기로 바꾸면 도로 위 전체 화력이 몇 % 오르내리나, 부대는 어떻게 되나 */
  peek(id, to) {
    const A = G.units.filter(u => u && !(u.drop > 0)), use = A.filter(u => u.id === id && u.lv < 3).slice(0, 3), sum = Board.sum;
    const at = (use.find(u => spotOf(u.cell)) || use[0]).cell, w = Grow.of(to), nu = { id: to, cell: at, f: 0, holo: Math.max(...use.map(u => u.holo | 0)), lv: Math.max(...use.map(u => u.lv), w ? w.lv : 1), ...cellXY(at) }, B = A.filter(u => !use.includes(u)).concat(nu), q = squadOf(to), n0 = squadCount(A)[q], n1 = squadCount(B)[q];
    return { pc: Math.round((sum(B) / Math.max(1, sum(A)) - 1) * 100), q, n0, n1, sp: spotOf(at) };
  },
  fusable() { const n = {}, no = G.fzNo || {}; for (const u of G.units) if (u && !(no[u.id] >= G.wave) && u.lv < 3 && u.drop <= 0 && !(u.evo > 0) && U[u.id].t < 4 && (n[u.id] = (n[u.id] || 0) + 1) >= 3) return u.id; return null; },
  fuse(id) {
    const L = UNITS.filter(u => u.t === U[id].t + 1).sort(() => Math.random() - .5).slice(0, 2), S = u => SQUAD[squadOf(u.id)]; Snd.latch();
    Pick.push({ k: 'fuse', T: 0, t0: KE('융합', 'Fuse'), t1: KE('3장 → 1장', '3 → 1'), col: FCOL[U[id].t + 1], ok: () => G.units.filter(u => u && u.id === id && u.lv < 3).length >= 3, no: () => { (G.fzNo ||= {})[id] = G.wave; }, pre: `<span class="mt">${face({ id, holo: 0 }).repeat(3)}</span>`, o: L.map(u => { const p = Flow.peek(id, u.id), s = S(u); return { n: u.name, c: FCOL[u.t], html: `<span class="cf">${face({ id: u.id, holo: 0 })}</span><span class="ct"><b>${u.name}</b><span class="cr">${reachTag(u.id)}${roleTag(u.id)}</span><span class="cp ${p.pc >= 0 ? 'up' : 'dn'}">${KE('전체 화력', 'Power')} <strong>${p.pc >= 0 ? '▲' : '▼'}${Math.abs(p.pc)}%</strong></span><span class="cs" style="color:${s.col}">${KE(`${s.name} ${p.n0 === p.n1 ? p.n1 : p.n0 + '→' + p.n1}종${SQB(p.n1) ? ' +' + Math.round(SQB(p.n1) * 100) + '%' : ''}`, `${s.name} x${p.n0 === p.n1 ? p.n1 : p.n0 + '→' + p.n1}${SQB(p.n1) ? ' +' + Math.round(SQB(p.n1) * 100) + '%' : ''}`)}</span></span>` }; }), cb: i => { merge(id, L[i].id); if (G.cleared) mid(); } });
  }
};

/* ---------- 계급과 다음 목표. 져도 쌓이고, 다음에 무엇을 할지 늘 하나는 보인다 ---------- */
const CLASS = [[1, KE('초보운전', 'Student Driver')], [4, KE('경적 장인', 'Horn Artisan')], [8, KE('2차로 모범운전자', 'Model Driver')], [13, KE('상향등 달인', 'High-Beam Master')], [19, KE('암행 단속반', 'Undercover Cop')], [26, KE('고속도로 순찰대장', 'Highway Captain')], [34, KE('1차로 수호자', 'Fast Lane Guardian')], [43, KE('정속충의 재앙', `Hog's Worst Nightmare`)], [53, KE('1차로 해방군', 'Fast Lane Liberator')], [65, KE('고속도로의 신', 'God of the Highway')]]; // [내 레벨, 계급]
const Goal = (() => {
  const sum = () => ({ min: 0, ...(load('sum') || {}) }), xp = () => Grow.me().lv, lvOf = n => { let k = 0; while (k + 1 < CLASS.length && n >= CLASS[k + 1][0]) k++; return k; }, lv = () => lvOf(xp());
  const time = m => m < 60 ? Math.round(m) + KE('분', 'm') : Math.floor(m / 60) + KE('시간 ', 'h ') + Math.round(m % 60) + KE('분', 'm'), fuel = m => (m * .03).toFixed(1) + 'L'; // 막힌 길에서 1분 서 있으면 기름 0.03L쯤으로 셈한다
  let up = null; if (load('class') === null || load('class') === undefined) store('class', lv());
  function settle(g) { // 판이 끝날 때 한 번
    if (g && g.saved) store('sum', { min: sum().min + g.saved }); const was = load('class') | 0, now = lv(); up = null; if (now > was) { const c = 150 * (now * (now + 1) - was * (was + 1)) / 2; store('class', now); Vault.addCoin(c); up = { now, c }; }
  }
  const bonus = () => G.demo ? 0 : lv() * .03, start = () => lv() * 12;
  function list(more = 0) { // 가까운 목표부터
    const L = [], n = xp(more), k = lvOf(n), m = Maps.want ? Maps.want() : MAP; if (CLASS[k + 1]) L.push({ n: KE(`진급 : ${CLASS[k + 1][1]}`, `Rank up: ${CLASS[k + 1][1]}`), a: n - CLASS[k][0], b: CLASS[k + 1][0] - CLASS[k][0], u: KE('레벨', 'Level') });
    const s = MAPS.find(q => !Stage.of(q.key)); if (s) L.push({ n: KE(`개통 : ${s.name}`, `Open: ${s.name}`), a: Math.min(s.goal, Maps.best(s.key) || 0), b: s.goal, u: KE('구간', ''), top: 1 }); else { const z = MAPS.find(q => Stage.of(q.key) < 3); if (z) L.push({ n: KE(`별 3개 : ${z.name}`, `3 stars: ${z.name}`), a: Stage.of(z.key), b: 3, u: KE('개', ''), top: 1 }); }
    for (const q of Vault.quests()) if (!q.all && !q.done) L.push({ n: q.name, a: q.now, b: q.need, u: q.unit }); return L.sort((a, b) => (b.top | 0) - (a.top | 0) || b.a / b.b - a.a / a.b);
  }
  const row = g => `<div class="g"><span>${g.n}</span><em>${Math.floor(g.a).toLocaleString()}/${g.b.toLocaleString()}${g.u}</em><u style="--w:${Math.max(3, Math.min(100, g.a / g.b * 100))}%"></u></div>`;
  function html(n, more = 0) { const k = lvOf(xp(more)); const h = Grow.honor(); return `<p class="rk${up ? ' up' : ''}"><span>${Grow.badge(k)}<b>Lv.${xp()}</b> ${up ? KE('진급! ', 'RANK UP! ') : ''}${CLASS[k][1]}</span><small>${up ? KE('코인 +', 'Coins +') + up.c : h ? KE('「', '“') + h[1] + KE('」', '”') : KE('피해 +', 'Damage +') + k * 3 + '%'}</small></p>` + list(more).slice(0, n).map(row).join(''); }
  function paint() { // 첫 화면
    let e = $('tGoal'); if (!e) { e = document.createElement('div'); e.id = 'tGoal'; e.className = 'goal'; $('tBody').prepend(e); } up = null; const s = sum().min; e.hidden = !best.total && !s; if (!e.hidden) e.innerHTML = html(1) + (s ? `<p class="sum">${KE(`지금까지 되찾은 시간 ${time(s)}, 아낀 기름 ${fuel(s)}`, `Time you've won back: ${time(s)}, fuel saved: ${fuel(s)}`)}</p>` : '');
  }
  function put(id, before, n, more) { let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; e.className = 'goal'; before.before(e); } e.innerHTML = html(n, more); }
  return { settle, bonus, start, list, html, paint, put, time, fuel, sum, lv, get up() { return up; } };
})();
