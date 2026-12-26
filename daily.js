'use strict';
/* 오늘의 도전과 출석 도장. 날짜로 정해지는 맵·규칙 둘·덱 8장·보스로 8구간을 달린다. 육성·도감·유도탄 강화는 걸리지 않아 누구나 같은 조건이다(G.daily).
   저장 'daily' { day, best, star, tries, days 도전한 날 수, stamp 찍은 도장 수, sday 마지막으로 찍은 날 }. 도장은 하루 빠져도 지워지지 않는다 */
const Daily = (() => {
  const d = { day: '', best: 0, star: 0, tries: 0, days: 0, stamp: 0, sday: '', ...(load('daily') || {}) }, save = () => store('daily', d), GOALW = 8;
  const key = () => { const t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }, no = () => { const t = new Date(); return Math.max(1, Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(2026, 11, 26)) / 864e5) + 1); };
  const roll = () => { if (d.day !== key()) { d.day = key(); d.best = d.star = d.tries = 0; } };
  function plan() { // 오늘의 조건: 날짜가 씨앗이다. 맵은 여덟 날 동안 겹치지 않고, 규칙은 적 쪽 하나와 내 쪽 하나다
    let s = [...key()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 77); s = Math.imul(s ^ s >>> 15, 2654435761) >>> 0; s = Math.imul(s ^ s >>> 13, 3266489917) >>> 0; s = (s ^ s >>> 16) >>> 0; const r = n => { s = (s * 1664525 + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); }, map = MAPS[(no() * 3 + 1) % MAPS.length], M = k => Grow.MODS.find(q => q[0] === k), m = [M(['hard', 'crowd', 'big'][r(3)]), M(['fast', 'cold', 'poor'][r(3)])], deck = [];
    for (const t of [0, 0, 1, 1, 2, 2, 3, 3]) { const Q = UNITS.filter(u => u.t === t && !deck.includes(u.id)); deck.push(Q[r(Q.length)].id); } return { map, mods: m, deck, fin: r(5), n: no() };
  }
  const hot = m => { const L = MAPS.filter(q => Stage.open(q)); if (L.length < 3) return false; const p = plan().map; return m === (L.includes(p) ? p : L[no() % L.length]); }; // 오늘의 보너스 맵: 열린 맵이 셋 이상일 때. 오늘의 도전 맵이 아직 잠겼으면 열린 맵에서 고른다
  const MILE = [[7, KE('칭호 「오늘도 출근」 + 노을 연기', 'Title “Clocked In” + Sunset smoke')], [30, KE('칭호 「개근상」 + 은하수 연기', 'Title “Perfect Attendance” + Milky Way smoke')], [100, KE('칭호 「1차로 붙박이」', 'Title “Fast Lane Regular”')]];
  function mile(hit) { // 도전한 날 수. 하루 빠져도 줄지 않는다
    const q = hit ? MILE.find(m => m[0] === d.days) : null; if (q) return `<div class="ml hit"><b>${KE(`도전 ${q[0]}일 달성!`, `${q[0]} days of challenges!`)}</b><small>${q[1]}${KE(' 획득', ' unlocked')}</small></div>`;
    const n = MILE.find(m => m[0] > d.days); return n ? `<div class="ml"><b>${KE(`도전한 날 ${d.days}일`, `Days played: ${d.days}`)}<em>${KE(`${n[0]}일 선물까지 ${n[0] - d.days}일`, `${n[0] - d.days} to go`)}</em></b><i><u style="width:${d.days / n[0] * 100}%"></u></i><small>${n[0]}${KE('일 : ', ' days: ')}${n[1]}</small></div>` : `<div class="ml"><b>${KE(`도전한 날 ${d.days}일`, `Days played: ${d.days}`)}</b></div>`;
  }
  function start() { roll(); d.tries++; save(); close(); begin(null, plan()); }
  function rules(p) { // begin 이 판을 만든 직후에 부른다
    G.daily = p; G.dayL = []; G.mods = p.mods.map(m => m[0]); G.tier = 0; G.help = 1; MAP.goal = GOALW; MAP.fin = [p.fin]; G.hand = p.deck.slice(0, 3).map(id => ({ id, holo: 0 })); G.pile = p.deck.slice(3); G.gold = 150;
  }
  const tick = () => { if (G.daily && G.wave) G.dayL[G.wave] = Math.min(G.dayL[G.wave] ?? 100, G.life); };
  const score = win => Math.round(Math.max(0, Math.min(GOALW, G.wave) - (win ? 0 : 1)) * 200 + G.kills * 10 + (G.maxCombo | 0) * 15 + (win ? 1500 + G.life * 10 + Math.max(0, 600 - G.t) * 3 : 0));
  /* ---- 상 ---- */
  const card = t => { const c = { id: pick(UNITS.filter(u => u.t === t)).id, holo: Math.random() < .12 ? 1 : 0 }; c.fresh = Vault.add(c); return c; };
  const PRIZE = [[100, -1], [250, 1], [0, 2]], STAMP = [[100, -1], [0, 1], [200, -1], [0, 2], [300, -1], [500, -1], [0, 3]];
  const give = ([c, t]) => { if (c) Vault.addCoin(c); return { coin: c, card: t < 0 ? null : card(t) }; }, name = ([c, t]) => t < 0 ? num(c) : TIERS[t].name + KE(' 카드', ' card');
  const num = v => Math.round(v).toLocaleString(), claimable = () => d.sday !== key();
  function stamp() { if (!claimable()) return null; const g = give(STAMP[d.stamp % 7]); d.stamp++; d.sday = key(); save(); return g; }
  let last = null;
  function end(win) {
    const s = score(win), st = win ? (Math.min(...G.dayL.filter(v => v !== undefined), 100) >= 50 ? 3 : 2) : G.wave > 4 ? 1 : 0, got = []; roll(); const day1 = d.dday !== key(); if (day1) { d.dday = key(); d.days++; } for (let i = d.star; i < st; i++) got.push(give(PRIZE[i])); const rec = s > d.best; d.star = Math.max(d.star, st); d.best = Math.max(d.best, s); save();
    const p = G.daily; last = { s, st, win, rec, n: p.n, w: Math.min(GOALW, G.wave), kills: G.kills, combo: G.maxCombo | 0, day1, dl: Array.from({ length: GOALW }, (_, i) => G.dayL[i + 1]) }; G.mode = win ? 'win' : 'over'; Hand.drop(); $('toast').hidden = true; G.show = 0; Vault.prog('kills', G.kills); best.total += G.kills; store('best', best); Vault.stat('runs', 1); Grow.save(); Grow.check(1); Snd.music(false); win ? Snd.clear() : Snd.over(); const g = G; setTimeout(() => { if (G === g) panel(got); }, win ? 500 : 1000);
  }
  const sq = (v, i, w, win) => v === undefined || i >= w ? '⬛' : !win && i === w - 1 ? '🟥' : v >= 70 ? '🟩' : v >= 35 ? '🟨' : '🟧';
  const text = r => `LANE HOG SMASH · ${KE('오늘의 도전', 'Daily')} #${r.n}\n${'⭐'.repeat(r.st)}${'☆'.repeat(3 - r.st)} ${num(r.s)}\n${r.dl.map((v, i) => sq(v, i, r.w, r.win)).join('')}\n🚗 ${r.kills}  🔥 x${r.combo}`;
  async function share(b) { const t = text(last); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ text: t }); else await navigator.clipboard.writeText(t); b.textContent = KE('복사했다!', 'Copied!'); } catch (e) { if (e && e.name === 'AbortError') return; const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); b.textContent = KE('복사했다!', 'Copied!'); } catch (x) { /* 복사 못 함 */ } a.remove(); } Snd.pop(3); }
  /* ---- 화면 ---- */
  let el = null; const S = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 2.200l3 6.300 6.900.900-5 4.800 1.200 6.900L12 17.800l-6.100 3.300 1.200-6.900-5-4.800 6.900-.900z"/></svg>`, box = g => `${g.coin ? `<span class="c"><i></i>+${num(g.coin)}</span>` : ''}${g.card ? `<span class="k">${face(g.card, g.card.fresh ? '<em>NEW</em>' : '')}</span>` : ''}`;
  function build() { el = document.createElement('div'); el.id = 'dyM'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', KE('오늘의 도전', 'Daily Challenge')); document.body.append(el); el.onclick = e => { if (e.target === el) leave(); }; }
  const head = p => `<header><b>${KE('오늘의 도전', 'Daily Challenge')} <em>#${p.n}</em></b><button class="x" aria-label="${KE('닫기', 'Close')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header>`;
  const hold0 = () => { const t = new Date(), m = Math.max(0, Math.floor((new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1) - t) / 6e4)); return KE(`${Math.floor(m / 60)}시간 ${m % 60}분 뒤 새 도전`, `New in ${Math.floor(m / 60)}h ${m % 60}m`); };
  const fit = () => el.querySelectorAll('.dk span,.k').forEach(q => q.style.setProperty('--f', q.clientWidth / 216));
  function open(msg = '') {
    if (!el) build(); roll(); const p = plan(), c = claimable(), at = d.stamp % 7, done = c ? at : (at || 7);
    el.innerHTML = `<div>${head(p)}<div class="mp">${Maps.shot(p.map) ? `<img alt="" src="${Maps.shot(p.map)}">` : ''}<div><b>${p.map.name}</b><small>${KE('8구간 · 모두 같은 조건 · 육성 효과 없음', '8 waves · same rules for all · no upgrades')}</small></div><time>${hold0()}</time></div>
      <div class="md">${p.mods.map(m => `<p><b>${m[1]}</b>${m[2]}</p>`).join('')}</div><div class="dk">${p.deck.map(id => `<span>${face({ id, holo: 0 })}</span>`).join('')}</div>
      <div class="pz">${PRIZE.map((q, i) => `<div class="${d.star > i ? 'got' : ''}">${S(d.star > i)}<b>${[KE('5구간 도착', 'Reach wave 5'), KE('보스 격파', 'Beat the boss'), KE('흐름 50% 지키기', 'Flow above 50%')][i]}</b><small>${q[0] ? num(q[0]) + KE('코인', ' coins') : ''}${q[0] && q[1] >= 0 ? ' + ' : ''}${q[1] >= 0 ? TIERS[q[1]].name + KE(' 카드', ' card') : ''}</small></div>`).join('')}</div>
      ${mile()}
      <button class="go">${d.tries ? KE('다시 도전', 'Try Again') : KE('도전 시작', 'Start Challenge')}${d.best ? `<small>${KE('오늘 최고', `Today's best`)} ${num(d.best)}</small>` : ''}</button>
      <section><h3>${KE('출석 도장', 'Daily Stamps')}<small>${KE('하루 빠져도 사라지지 않는다', 'Miss a day? You keep them')}</small></h3><div class="st">${STAMP.map((q, i) => `<div class="${i < done ? 'ok' : c && i === at ? 'now' : ''}"><i>${i + 1}</i><b>${q[1] >= 0 ? `<u class="t${q[1]}" style="--c:${TIERS[q[1]].col}"></u>` : '<u class="cn"></u>'}</b><small>${q[0] || KE(TIERS[q[1]].name, TIERS[q[1]].name.slice(0, 6))}</small></div>`).join('')}</div>${c ? `<button class="cl">${KE('오늘 도장 찍기', `Get Today's Stamp`)}</button>` : `<p class="ms">${msg || KE('오늘 도장을 찍었다. 내일 또 만나자', 'Stamped today. See you tomorrow!')}</p>`}</section></div>`;
    el.hidden = false; el.scrollTop = 0; fit(); el.querySelector('.x').onclick = leave; el.querySelector('.go').onclick = () => { Snd.init(); Snd.slap(); start(); }; const b = el.querySelector('.cl'); if (b) b.onclick = () => { const i = d.stamp % 7, g = stamp(); if (!g) return; Snd.init(); Snd.slap(); Snd.thump(1); setTimeout(() => g.card ? Snd.summon(U[g.card.id].t) : Snd.coin(), 180); buzz([25, 20, 40]); open(box(g)); const q = el.querySelectorAll('.st>div')[i]; if (q) q.classList.add('hit'); Title.touch && Title.touch(); dot(); };
  }
  function panel(got) { // 결과: 점수, 구간 색띠, 상, 자랑하기
    if (!el) build(); const r = last, p = plan(); modal(''); el.innerHTML = `<div class="rs">${head({ n: r.n })}<div class="sr">${[0, 1, 2].map(i => S(r.st > i)).join('')}</div><h2>${r.win ? KE('개통 성공!', 'ROAD CLEARED!') : KE(`${r.w}구간에서 막혔다`, `Jammed at wave ${r.w}`)}</h2><div class="sc"><b>0</b>${r.rec ? `<em>${KE('오늘 최고!', `TODAY'S BEST!`)}</em>` : `<small>${KE('오늘 최고', `Today's best`)} ${num(d.best)}</small>`}</div><div class="bx">${r.dl.map((v, i) => `<i style="--d:${i * .09}s">${sq(v, i, r.w, r.win)}</i>`).join('')}</div><p class="nm">🚗 ${r.kills} · 🔥 x${r.combo}</p>${got.length ? `<div class="gt">${got.map(box).join('')}</div>` : ''}${mile(r.day1)}<button class="go sh">${KE('결과 자랑하기', 'Share Result')}</button><button class="alt ag">${KE('다시 도전', 'Try Again')}</button><button class="alt ot">${KE('처음 화면', 'Main Menu')}</button></div>`;
    el.hidden = false; el.scrollTop = 0; fit(); el.querySelector('.x').onclick = leave; el.querySelector('.ot').onclick = leave; el.querySelector('.ag').onclick = () => { Snd.slap(); start(); }; el.querySelector('.sh').onclick = e => share(e.currentTarget);
    [...el.querySelectorAll('.sr svg.on')].forEach((q, i) => { q.style.setProperty('--d', .3 + i * .3 + 's'); setTimeout(() => { Snd.slap(); Snd.combo(5 + i * 4); buzz(25); }, 320 + i * 300); }); const b = el.querySelector('.sc b'), t0 = performance.now(), f = () => { if (!b.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 1100); b.textContent = num(r.s * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); }; f(); void p;
  }
  const close = () => { if (el) { el.hidden = true; el.innerHTML = ''; } }, leave = () => { Snd.click(); close(); if (!G.demo) startDemo(); };
  function dot() { const b = $('dyB'); if (!b) return; roll(); b.hidden = !(Vault.st('runs') > 0 || best.wave > 0); b.querySelector('u').hidden = !(claimable() || !d.tries); b.querySelector('small').textContent = d.best ? num(d.best) : '#' + no(); document.body.classList.toggle('dyO', !b.hidden); }
  addEventListener('load', () => { $('dyB').addEventListener('click', () => { Snd.init(); Snd.click(); open(); }); dot(); });
  return { hot, start, rules, tick, end, open, close, dot, plan, stamp, text: () => last && text(last), get data() { return d; }, get on() { return !!el && !el.hidden; } };
})();
