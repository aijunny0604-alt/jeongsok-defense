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
    el.innerHTML = `<header><b>${cur.t0}</b>${cur.t1 || ''}</header><div class="o">${cur.o.map(o => `<button style="--k:${o.c || '#fff'}"><b>${o.n}</b><span>${o.d}</span></button>`).join('')}</div><i${cur.T ? '' : ' hidden'}></i>`;
    [...el.querySelectorAll('button')].forEach((b, i) => { b.onclick = () => choose(i); }); Snd.flip();
  }
  function choose(i, auto) {
    if (!cur || busy || G.mode !== 'play') return; const c = cur; if (c.ok && !c.ok()) return next(); busy = 1; el.querySelectorAll('button')[i].classList.add('hit'); el.classList.add('out'); if (!auto) { Snd.slap(); buzz(16); }
    c.cb(i); const g = G; setTimeout(() => { busy = 0; if (g !== G || cur !== c) return; next(); }, 330);
  }
  function tick(dt) { if (g0 !== G) { g0 = G; reset(); } if (!cur || busy) return; if (cur.ok && !cur.ok()) return next(); if (!cur.T) return; cur.t -= dt; el.style.setProperty('--p', Math.max(0, cur.t / cur.T)); if (cur.t <= 0) choose(0, 1); }
  const sync = () => { const v = !!cur && G.mode === 'play' && !G.demo && g0 === G && !hold.c; if (el.hidden === v) el.hidden = !v; const r = !!(G.rush && !G.cleared && !G.demo); if (document.body.classList.contains('rush') !== r) document.body.classList.toggle('rush', r); };
  return { push, has, tick, sync, reset, choose, get cur() { return cur; } };
})();

/* ---------- 러시: 4구간마다. 약한 정속충이 세 번에 나눠 몰려온다. 그동안 직접 쏘는 유도탄이 빨라지고 세진다 ---------- */
const RUSH = [
  { n: '출근길 러시', d: '전부 1차로로 쏟아진다', p: ['sedan', 'compact', 'sedan', 'block'] },
  { n: '화물차 대행렬', d: '느리고 단단한 놈들이 줄지어 온다', p: ['truck', 'van', 'truck', 'compact'] },
  { n: '관광철 대란', d: '노래 틀고 단체로 막는다', p: ['bus', 'van', 'camper', 'sedan'] },
  { n: '명절 귀성길', d: '올 수 있는 놈은 다 온다', p: ['sedan', 'truck', 'race', 'bus', 'compact', 'brake'] }
];
const Rush = {
  due: w => !G.demo && w % 4 === 0 && w % 5 !== 0 && !Stage.due(w),
  start(w) {
    const R = RUSH[(w / 4 - 1) % RUSH.length], n = Math.min(27, 13 + Math.floor(w * .8)); G.rush = { R, hp: .92 + Math.min(.5, w * .03), cut: [Math.round(n * 2 / 3), Math.round(n / 3)] }; G.queue = Array.from({ length: n }, () => pick(R.p.filter(k => BAD[k].w <= w + 3))); G.spGap = 6.4 / n; G.spT = 2.6; G.waveT = 40;
    banner(R.n, R.d, '#ff5a3c', 2.5); vms('긴급 : ' + R.n + ' — ' + R.d); Snd.siren(1); later(1.5, () => Snd.charge()); later(2.5, () => { trauma(.35); Snd.boom(1); }); toast('러시! 직접 눌러 쏘는 유도탄이 두 배로 세다', 3600);
  },
  gap() { if (!G.rush || !G.rush.cut.includes(G.queue.length)) return 0; G.rush.cut = G.rush.cut.filter(n => n !== G.queue.length); later(2, () => { if (G.rush && !G.cleared) { banner(G.rush.cut.length ? '또 온다!' : '마지막 물결!', '', '#ff8a4a', 1.1); Snd.honk(1.2); trauma(.2); } }); return 3.1; },
  end() { // 돌파: 한꺼번에 풀어 준다
    const R = G.rush.R; G.rush = null; G.life = Math.min(100, G.life + 25); G.waveT = Math.max(G.waveT, 5.5); const c = Math.round((40 + G.wave * 10) * (MAP.coin || 1)); G.gold += c; banner(R.n + ' 돌파!', '코인 +' + c + ', 숨 돌릴 시간', '#7dffb0', 2.4); Snd.merge(); flash('#d8ffe8', .22); buzz([20, 40, 60]); G.fever = Math.max(G.fever, 3);
    const a = PERKS.filter(p => P(p.id) < p.max).sort(() => Math.random() - .5).slice(0, 3);
    later(1.4, () => Pick.push({ k: 'perk', T: 9, t0: '돌파 보상', t1: '능력 하나', col: '#7dffb0', o: a.map(p => ({ n: p.n, d: p.d, c: '#d8ffe8' })), cb: i => { const k = a[i].id; G.perk[k] = P(k) + 1; if (k === 'cap') G.life = Math.min(100, G.life + 30); Snd.summon(3); toast(a[i].n + ' : ' + a[i].d, 2200); if (G.cleared) mid(); ui(); } }));
  }
};

/* ---------- 보물상자와 융합도 같은 띠로 고른다. 황금 상자만 예전처럼 크게 연다 ---------- */
const FCOL = ['#e8efe9', '#7fd0ff', '#d9a2ff', '#ffd35a', '#ff8a5c'];
const Flow = {
  tick(dt) {
    Pick.tick(dt); if (G.demo) return;
    if (G.cleared && !G.show && G.chests.length && G.chests[0] < 2 && !Pick.has('chest') && (G.chT = (G.chT || 0) + dt) > 1) { G.chT = 0; const g = G.chests[0], L = lootOffers(g); Vault.stat('chests', 1); G.waveT = Math.max(G.waveT, 3); Snd.clear(); Pick.push({ k: 'chest', T: 8, t0: CHEST[g].name, t1: '하나만 챙기자', col: CHEST[g].col, o: L.map(o => ({ n: o.name, d: o.text, c: '#ffe9a8' })), cb: i => { const o = L[i]; G.chests.shift(); LOOT[o.key].use(o.v); Snd.coin(); toast(o.name + ' : ' + o.text, 2200); if (G.cleared) mid(); ui(); } }); }
    if ((G.fzT = (G.fzT || 0) - dt) < 0) { G.fzT = .4; if (!Pick.has('fuse')) { const id = Flow.fusable(); if (id) Flow.fuse(id); } }
  },
  fusable() { const n = {}; for (const u of G.units) if (u && u.lv < 3 && u.drop <= 0 && !(u.evo > 0) && U[u.id].t < 4 && (n[u.id] = (n[u.id] || 0) + 1) >= 3) return u.id; return null; },
  fuse(id) {
    const L = UNITS.filter(u => u.t === U[id].t + 1).sort(() => Math.random() - .5).slice(0, 2), S = u => SQUAD[squadOf(u.id)]; Snd.latch();
    Pick.push({ k: 'fuse', T: 0, t0: '융합', t1: U[id].name + ' 3대로', col: FCOL[U[id].t + 1], ok: () => G.units.filter(u => u && u.id === id && u.lv < 3).length >= 3, o: L.map(u => ({ n: u.name, d: `${TIERS[u.t].name} · ${S(u) ? S(u).name : ''}`, c: FCOL[u.t] })), cb: i => { merge(id, L[i].id); if (G.cleared) mid(); } });
  }
};

/* ---------- 계급과 다음 목표. 져도 쌓이고, 다음에 무엇을 할지 늘 하나는 보인다 ---------- */
const CLASS = [[1, '초보운전'], [4, '경적 장인'], [8, '2차로 모범운전자'], [13, '상향등 달인'], [19, '암행 단속반'], [26, '고속도로 순찰대장'], [34, '1차로 수호자'], [43, '정속충의 재앙'], [53, '1차로 해방군'], [65, '고속도로의 신']]; // [내 레벨, 계급]
const Goal = (() => {
  const sum = () => ({ min: 0, ...(load('sum') || {}) }), xp = () => Grow.me().lv, lvOf = n => { let k = 0; while (k + 1 < CLASS.length && n >= CLASS[k + 1][0]) k++; return k; }, lv = () => lvOf(xp());
  const time = m => m < 60 ? Math.round(m) + '분' : Math.floor(m / 60) + '시간 ' + Math.round(m % 60) + '분', fuel = m => (m * .03).toFixed(1) + 'L'; // 막힌 길에서 1분 서 있으면 기름 0.03L쯤으로 셈한다
  let up = null; if (load('class') === null || load('class') === undefined) store('class', lv());
  function settle(g) { // 판이 끝날 때 한 번
    if (g && g.saved) store('sum', { min: sum().min + g.saved }); const was = load('class') | 0, now = lv(); up = null; if (now > was) { const c = 150 * (now * (now + 1) - was * (was + 1)) / 2; store('class', now); Vault.addCoin(c); up = { now, c }; }
  }
  const bonus = () => G.demo ? 0 : lv() * .03, start = () => lv() * 12;
  function list(more = 0) { // 가까운 목표부터
    const L = [], n = xp(more), k = lvOf(n), m = Maps.want ? Maps.want() : MAP; if (CLASS[k + 1]) L.push({ n: `진급 : ${CLASS[k + 1][1]}`, a: n - CLASS[k][0], b: CLASS[k + 1][0] - CLASS[k][0], u: '레벨' });
    const s = MAPS.find(q => !Stage.of(q.key)); if (s) L.push({ n: `개통 : ${s.name}`, a: Math.min(s.goal, Maps.best(s.key) || 0), b: s.goal, u: '구간', top: 1 }); else { const z = MAPS.find(q => Stage.of(q.key) < 3); if (z) L.push({ n: `별 3개 : ${z.name}`, a: Stage.of(z.key), b: 3, u: '개', top: 1 }); }
    for (const q of Vault.quests()) if (!q.all && !q.done) L.push({ n: q.name, a: q.now, b: q.need, u: q.unit }); return L.sort((a, b) => (b.top | 0) - (a.top | 0) || b.a / b.b - a.a / a.b);
  }
  const row = g => `<div class="g"><span>${g.n}</span><em>${Math.floor(g.a).toLocaleString()}/${g.b.toLocaleString()}${g.u}</em><u style="--w:${Math.max(3, Math.min(100, g.a / g.b * 100))}%"></u></div>`;
  function html(n, more = 0) { const k = lvOf(xp(more)); const h = Grow.honor(); return `<p class="rk${up ? ' up' : ''}"><span>${Grow.badge(k)}<b>Lv.${xp()}</b> ${up ? '진급! ' : ''}${CLASS[k][1]}</span><small>${up ? '코인 +' + up.c : h ? '「' + h[1] + '」' : '피해 +' + k * 3 + '%'}</small></p>` + list(more).slice(0, n).map(row).join(''); }
  function paint() { // 첫 화면
    let e = $('tGoal'); if (!e) { e = document.createElement('div'); e.id = 'tGoal'; e.className = 'goal'; $('tBody').prepend(e); } up = null; const s = sum().min; e.hidden = !best.total && !s; if (!e.hidden) e.innerHTML = html(1) + (s ? `<p class="sum">지금까지 되찾은 시간 ${time(s)}, 아낀 기름 ${fuel(s)}</p>` : '');
  }
  function put(id, before, n, more) { let e = $(id); if (!e) { e = document.createElement('div'); e.id = id; e.className = 'goal'; before.before(e); } e.innerHTML = html(n, more); }
  return { settle, bonus, start, list, html, paint, put, time, fuel, sum, lv, get up() { return up; } };
})();
