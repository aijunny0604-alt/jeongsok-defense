'use strict';
/* 영구 저장: 카드 보관함, 덱, 금고 코인, 합성·판매, 일일 보상. 화면은 그리지 않는다(collection.js 담당).
   카드 한 장 = { id, holo } / holo: 0 기본, 1 홀로그램, 2 황금 / 보관 열쇠 = id + ['', '*', '#'][holo] */
const KEY = 'jeongsok.v2.', MEM = {}, store = (k, v) => { const s = JSON.stringify(v); try { v === null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, s); delete MEM[k]; } catch (e) { MEM[k] = s; } }, load = k => { try { return JSON.parse(k in MEM ? MEM[k] : localStorage.getItem(KEY + k)); } catch (e) { return null; } }; // MEM: 저장이 막힌 환경에서는 화면을 닫을 때까지만 기억한다
const FIN = [{ name: KE('기본', 'Basic'), mark: '', x: 1, sell: 1 }, { name: KE('홀로그램', 'Holo'), mark: '*', x: 1.5, sell: 3 }, { name: KE('황금', 'Gold'), mark: '#', x: 2.2, sell: 9 }];
const ck = c => c.id + FIN[c.holo | 0].mark, unck = k => ({ id: k.replace(/[*#]$/, ''), holo: k.endsWith('#') ? 2 : k.endsWith('*') ? 1 : 0 });
const finName = c => (c.holo ? FIN[c.holo].name + ' ' : '') + U[c.id].name;

// 부대: 서로 다른 무기를 2·3·5종 배치하면 그 부대 피해가 오른다
const SQUAD = [
  { key: 'sky', name: KE('폭격 부대', 'Bombers'), col: '#ff6a3d', ids: ['msl1', 'msl2', 'msl6', 'heli', 'drone', 'nuke'] },
  { key: 'volt', name: KE('번개 부대', 'Volts'), col: '#4fc4ff', ids: ['beam', 'cam', 'zap', 'rail', 'laser', 'sat'] },
  { key: 'iron', name: KE('강철 부대', 'Irons'), col: '#ffc62b', ids: ['horn', 'cone', 'cop', 'fire', 'tow', 'saw', 'dump', 'lord'] }
], SQB = n => n >= 5 ? .65 : n >= 3 ? .35 : n >= 2 ? .15 : 0, squadOf = id => SQUAD.findIndex(s => s.ids.includes(id));
// 부대 특성: 3종과 5종에서 켜진다. 부대마다 싸우는 방식이 달라진다. 효과는 game.js 의 squadHit·hurt
const SQT = [[[KE('융단 폭격', 'Carpet Bombing'), KE('폭발 범위 +25%', 'Blast radius +25%')], [KE('연쇄 폭발', 'Chain Blast'), KE('맞힌 자리에서 가끔 한 번 더 터진다', 'Hits sometimes explode once more')]], [[KE('감전', 'Shock'), KE('맞은 차가 가끔 0.6초 멈춘다', 'Hit cars sometimes freeze for 0.6s')], [KE('과전류', 'Overload'), KE('맞은 차가 피해를 30% 더 받는다', 'Hit cars take 30% more damage')]], [[KE('묵직한 압박', 'Heavy Pressure'), KE('맞은 차가 느려지고 교통 흐름 감소 -12%', 'Hit cars slow down, flow loss -12%')], [KE('밀어내기', 'Push Out'), KE('맞은 차를 가끔 1차로 밖으로 쫓아낸다', 'Sometimes kicks hit cars out of the fast lane')]]];
const squadCount = L => { const S = SQUAD.map(() => new Set()); for (const c of L) if (c) { const i = squadOf(c.id); if (i >= 0) S[i].add(c.id); } return S.map(s => s.size); };

const Vault = (() => {
  const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const MISSION = [{ key: 'kills', name: KE('정속충 100대 부수기', 'Destroy 100 lane hogs'), need: 100, coin: 80 }, { key: 'packs', name: KE('카드팩 5개 뜯기', 'Open 5 card packs'), need: 5, coin: 80 }, { key: 'waves', name: KE('구간 10개 뚫기', 'Clear 10 waves'), need: 10, coin: 120 }];
  const PACKS = [{ key: 'basic', name: KE('참교육 카드팩', 'Justice Card Pack'), price: 300, min: 1, d: KE('5장, 희귀 이상 1장 확정', '5 cards, 1 Rare or better') }, { key: 'gold', name: KE('황금 카드팩', 'Gold Card Pack'), price: 2500, min: 3, d: KE('5장, 레전드리 이상 1장 확정', '5 cards, 1 Legendary or better'), hot: 1 }];
  // 평생 퀘스트: 단계마다 보상을 받는다. at은 지금까지의 기록
  const QUEST = [
    { key: 'kills', name: KE('정속충 소탕', 'Lane Hog Sweep'), unit: KE('대', ''), at: () => best.total || 0, need: [100, 500, 2000, 10000], coin: [150, 400, 1000, 4000] },
    { key: 'wave', name: KE('최고 구간 돌파', 'Best Wave'), unit: KE('구간', ''), at: () => best.wave || 0, need: [10, 20, 30, 40], coin: [200, 600, 1500, 4000] },
    { key: 'dex', name: KE('카드 도감 채우기', 'Fill the Album'), unit: KE('종', ' types'), at: () => Object.keys(dex).length, need: [10, 20, 40, 60], coin: [200, 500, 1500, 6000] },
    { key: 'boss', name: KE('보스 참교육', 'Boss Justice'), unit: KE('명', ''), at: () => v.s.boss || 0, need: [3, 15, 50, 150], coin: [150, 500, 1500, 4000] },
    { key: 'chests', name: KE('보물상자 열기', 'Open Chests'), unit: KE('개', ''), at: () => v.s.chests || 0, need: [3, 15, 50, 150], coin: [150, 400, 1200, 3500] },
    { key: 'forge', name: KE('카드 합성', 'Card Fusion'), unit: KE('번', ''), at: () => v.s.forge || 0, need: [3, 15, 50, 150], coin: [150, 400, 1200, 3500] }
  ];
  const DECK = 8, SELL = [5, 15, 60, 250, 1000];
  let cards = load('album') || {}, dex = load('dex'), v = { coin: 0, decks: [[], [], []], at: 0, day: '', free: 0, m: {}, got: {}, s: {}, q: {}, total: 0 }; { const o = load('vault') || {}; for (const k in o) if (o[k] !== null && (!(k in v) || (typeof o[k] === typeof v[k] && Array.isArray(o[k]) === Array.isArray(v[k])))) v[k] = o[k]; v.decks = [0, 1, 2].map(i => Array.isArray(v.decks[i]) ? v.decks[i].filter(q => typeof q === 'string' && U[unck(q).id]) : []); v.at = v.decks[v.at] ? v.at : 0; }
  for (const k in cards) if (!U[unck(k).id] || !(cards[k] > 0)) delete cards[k];
  if (!dex) { dex = {}; for (const k in cards) dex[k] = 1; }
  if (!v.init) { v.init = 1; if (best.wave) v.s.runs = 3; for (const id of ['cop', 'beam', 'horn']) { cards[id] = (cards[id] || 0) + 1; dex[id] = 1; } v.decks[0] = ['horn', 'beam', 'cop']; v.coin += 300; }
  const listeners = new Set(), save = () => { store('album', cards); store('dex', dex); store('vault', v); for (const f of listeners) f(); };
  const roll = () => { if (v.day !== day()) { v.day = day(); v.free = 1; v.m = {}; v.got = {}; } };
  roll(); save();
  const need = L => { const n = {}; for (const k of L) n[k] = (n[k] || 0) + 1; return n; };
  const count = c => cards[typeof c === 'string' ? c : ck(c)] || 0;
  const add = c => { const k = ck(c), n = !dex[k]; cards[k] = (cards[k] || 0) + 1; dex[k] = 1; v.total++; save(); return n; };
  // 덱에 들어간 장수만큼은 팔거나 합성에 쓰지 못한다
  const locked = k => Math.max(0, ...v.decks.map(d => need(d)[k] || 0)), spare = k => Math.max(0, count(k) - locked(k));
  const take = (k, n) => { cards[k] -= n; if (cards[k] <= 0) delete cards[k]; };
  const price = c => SELL[U[c.id].t] * FIN[c.holo | 0].sell;
  const coin = n => { v.coin = Math.max(0, v.coin + n); save(); return v.coin; };
  const eat = (k, n) => { n = Math.min(n, spare(k)); if (n > 0) { take(k, n); save(); } return n; }; // 육성 재료로 먹인다
  function sell(c, n = 1) { const k = ck(c); n = Math.min(n, spare(k)); if (n < 1) return 0; take(k, n); return coin2(price(c) * n); }
  const coin2 = g => { coin(g); return g; };
  // 합성 1: 완전히 같은 카드 3장 → 다음 마감(기본 → 홀로그램 → 황금)
  const canPolish = c => (c.holo | 0) < 2 && spare(ck(c)) >= 3;
  function polish(c) { if (!canPolish(c)) return null; take(ck(c), 3); const r = { id: c.id, holo: (c.holo | 0) + 1 }; r.fresh = add(r); stat('forge', 1); return r; }
  // 합성 2: 같은 등급 아무 카드 5장 → 한 등급 위 무작위 1장. 재료 자동 고르기는 남는 장수가 많은 기본 카드부터
  const autoPick = t => { const L = []; for (const k in cards) { const c = unck(k); if (U[c.id].t === t) for (let i = 0; i < spare(k); i++) L.push([k, c.holo * 100 - spare(k) + i + (i === cards[k] - 1 ? 50 : 0)]); } return L.sort((a, b) => a[1] - b[1]).slice(0, 5).map(x => x[0]); };
  function fuse(L) { if (L.length !== 5) return null; const t = U[unck(L[0]).id].t, n = need(L); if (t > 3 || L.some(k => U[unck(k).id].t !== t) || Object.keys(n).some(k => spare(k) < n[k])) return null; for (const k in n) take(k, n[k]); const r = { id: pick(UNITS.filter(u => u.t === t + 1)).id, holo: rollFin() }; r.fresh = add(r); stat('forge', 1); return r; }
  // 덱: 최대 8장, 등급만큼 힘이 든다(일반 1 ~ 신화 5). 한도는 최고 기록이 오르면 커진다
  const cap = () => 14 + Math.min(12, Math.floor((best.wave || 0) / 3)), costOf = L => L.reduce((a, k) => a + U[unck(k).id].t + 1, 0);
  const deck = (i = v.at) => v.decks[i].filter(k => count(k) > 0);
  function why(L, k) { if (L.length >= DECK) return KE('덱은 8장까지다', 'A deck holds up to 8 cards'); if (costOf(L) + U[unck(k).id].t + 1 > cap()) return KE('덱 힘이 모자라다. 최고 기록을 올리면 늘어난다', 'Not enough deck cost. Beat your best wave to raise it'); if ((need(L)[k] || 0) >= count(k)) return KE('가진 장수를 다 넣었다', `You've added every copy you own`); return ''; }
  const setDeck = (i, L) => { v.decks[i] = L; save(); }, useDeck = i => { v.at = i; save(); };
  // 추천 덱: 가진 카드로만, 한도 안에서 자동으로 짠다
  function recommend(kind) { // 'sky' | 'volt' | 'iron' | 'mix'
    const s = SQUAD.find(q => q.key === kind), L = [], val = k => { const c = unck(k), u = U[c.id]; return Math.pow(2.1, u.t) * FIN[c.holo].x; };
    const own = Object.keys(cards).sort((a, b) => val(b) - val(a)), fits = k => !why(L, k), ids = () => new Set(L.map(k => unck(k).id));
    if (s) { const m = []; for (const id of s.ids) { const k = own.find(q => unck(q).id === id); if (k) m.push(k); } m.sort((a, b) => U[unck(a).id].t - U[unck(b).id].t); for (const k of m.slice(0, 3)) if (fits(k)) L.push(k); for (const k of m.slice(3).reverse()) if (fits(k)) L.push(k); }
    else for (let t = 0; t < 3; t++) { const k = own.find(q => U[unck(q).id].t === t && !ids().has(unck(q).id)); if (k && fits(k)) L.push(k); }
    for (const k of own) if (!ids().has(unck(k).id) && fits(k)) L.push(k); return L;
  }
  const RECO = [...SQUAD.map(s => ({ key: s.key, name: s.name, col: s.col })), { key: 'mix', name: KE('골고루', 'Balanced'), col: '#7dffb0' }];
  // 한 판이 끝나면 금고로 들어오는 코인
  // 판이 끝나면 남은 전투 코인의 25%도 넘어온다(한 구간에 5까지). 안 쓰고 모으는 게 무기를 사는 것보다 이득이 되지 않게 한도를 둔다. g.rest는 이번에 넘어온 양
  const REST = .25, RESTMAX = 5;
  function bank(g) { const c = Math.max(g.carried | 0, Math.min(Math.round((+g.gold || 0) * REST), g.wave * RESTMAX)), b = Math.max(0, Math.round(g.wave * 10 + g.kills * .6 + Math.max(0, g.wave - 10) * 8) - (g.banked | 0)); g.rest = c - (g.carried | 0); g.carried = c; g.banked = (g.banked | 0) + b; const x = g.hot ? Math.round((b + g.rest) * .5) : 0; g.hotC = (g.hotC | 0) + x; const n = b + g.rest + x; if (n > 0) coin(n); return n; } // hot: 오늘의 보너스 맵이면 코인 +50%
  function buy(key, free) { const p = PACKS.find(q => q.key === key); if (!p) return null; roll(); if (free) { if (!v.free) return null; v.free = 0; } else { if (v.coin < p.price) return null; v.coin -= p.price; } const a = [0, 0, 0, 0, p.min].map(m => card(m)).sort((x, y) => U[x.id].t - U[y.id].t); for (const c of a) c.fresh = add(c); prog('packs', 1); return a; }
  // 한 통: 팩 10개. 한 팩씩 꺼내 뜯는다. 낱개로 살 때보다 싸고, 통 안에 레전드리 이상 1장이 꼭 들어 있다
  const BOX = { name: KE('참교육 카드팩 한 통', 'Justice 10-Pack Box'), price: 2700, n: 10 };
  function buyBox() { if (v.coin < BOX.price) return null; v.coin -= BOX.price; const hit = Math.floor(rnd(BOX.n)), P = []; for (let i = 0; i < BOX.n; i++) { const a = [0, 0, 0, 0, i === hit ? 3 : 1].map(m => card(m)).sort((x, y) => U[x.id].t - U[y.id].t); for (const c of a) c.fresh = add(c); P.push(a); } prog('packs', BOX.n); return P; }
  // 유리 진열장: 날마다 바뀌는 낱장 4장. 같은 날은 누구나 같은 카드
  function singles() { let s = [...day()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); s = Math.imul(s ^ s >>> 15, 2654435761) >>> 0; s = (s ^ s >>> 14) >>> 0; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const had = []; return [1, 2, 2, 3].map((t, i) => { const L = UNITS.filter(u => u.t === t && !had.includes(u.id)), c = { id: L[Math.floor(r() * L.length)].id, holo: r() < .3 ? 1 : 0 }; had.push(c.id); return { ...c, i, price: [0, 120, 480, 2400][t] * (c.holo ? 3 : 1), sold: !!(v.sold && v.sold[day() + i]) }; }); }
  function buySingle(i) { const c = singles()[i]; if (!c || c.sold || v.coin < c.price) return null; v.coin -= c.price; v.sold = { [day() + i]: 1, ...Object.fromEntries(Object.entries(v.sold || {}).filter(([k]) => k.startsWith(day()))) }; const r = { id: c.id, holo: c.holo }; r.fresh = add(r); return r; }
  // 처음에는 단순하게: 판을 거듭하면 메뉴가 하나씩 열린다
  const unlocked = k => (v.s.runs || 0) >= ({ book: 1, shop: 1, deck: 2, forge: 3, quest: 1 }[k] || 0);
  const prog = (k, n) => { roll(); v.m[k] = (v.m[k] || 0) + n; save(); };
  const missions = () => { roll(); return MISSION.map(m => ({ ...m, now: Math.min(m.need, v.m[m.key] || 0), done: (v.m[m.key] || 0) >= m.need, got: !!v.got[m.key] })); };
  const stat = (k, n) => { v.s[k] = (v.s[k] || 0) + n; save(); };
  const quests = () => QUEST.map(q => { const i = v.q[q.key] || 0, all = i >= q.need.length, j = Math.min(i, q.need.length - 1), now = q.at(); return { key: q.key, name: q.name, unit: q.unit, step: i, steps: q.need.length, need: q.need[j], coin: q.coin[j], now: Math.min(now, q.need[j]), done: !all && now >= q.need[j], all }; });
  function claimQuest(k) { const q = quests().find(x => x.key === k); if (!q || !q.done) return 0; v.q[k] = q.step + 1; coin(q.coin); return q.coin; }
  const alarm = () => !!(v.free || missions().some(m => m.done && !m.got) || quests().some(q => q.done)); // 받을 보상이 있나
  function claim(k) { const m = missions().find(q => q.key === k); if (!m || !m.done || m.got) return 0; v.got[k] = 1; coin(m.coin); return m.coin; }
  return { st: k => v.s[k] || 0, get cards() { return cards; }, get dex() { return dex; }, get coin() { return v.coin; }, get at() { return v.at; }, get free() { roll(); return v.free; }, get total() { return v.total; }, DECK, PACKS, RECO, count, spare, locked, add, price, addCoin: coin, sell, canPolish, polish, eat, autoPick, fuse, cap, costOf, deck, why, setDeck, useDeck, recommend, bank, buy, prog, missions, claim, stat, quests, claimQuest, alarm, BOX, buyBox, singles, buySingle, unlocked, onChange: f => { listeners.add(f); return () => listeners.delete(f); } };
})();
const collect = c => G.demo ? false : Vault.add(c);
const albumBonus = () => G.demo ? 0 : Object.keys(Vault.dex).length * .01;
// 앱(아이폰)에서만 채워지는 연결 고리. 웹에서는 광고 관련 버튼을 숨긴다
const Native = window.Native || { app: false, hasAd: false, haptic: null, ad: async () => false };
