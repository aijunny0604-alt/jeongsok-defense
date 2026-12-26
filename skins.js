'use strict';
/* 유도탄 이펙트: 연기 색, 탄두 색, 명중 효과. 겉모습만 바뀌고 세기는 같다. 상점에서 금고 코인으로 산다(화면은 silo.js).
   SKINS[i] = [이름, 값, 연기 어두운 색, 연기 밝은 색, 불꽃 색, 탄두 색, 명중 효과] / 연기는 fx.js 의 꼬리 셰이더가, 탄두는 models.js 의 'msl'+i 가 쓴다 */
const SKINS = [
  [KE('기본 불꽃', 'Basic Flame'), 0, '#99919f', '#fffbf5', '#ff781a', '#e5231b', ''], [KE('파란 연기', 'Blue Smoke'), 0, '#2f63c8', '#a9dcff', '#4fb4ff', '#1f6fe0', 'ring'], [KE('초록 매연', 'Green Fumes'), 500, '#2c7a3a', '#b8f7a0', '#6dff5a', '#2f9e3f', 'ring'], [KE('분홍 솜사탕', 'Cotton Candy'), 700, '#d65a9c', '#ffd9ee', '#ff7ac2', '#ff6db3', 'puff'],
  [KE('보라 밤하늘', 'Purple Night'), 1000, '#3c2a86', '#c5a8ff', '#a66bff', '#6a35d0', 'star'], [KE('얼음 서리', 'Frost'), 1400, '#5fa9c9', '#f2fdff', '#9ff0ff', '#7fd8ee', 'star'], [KE('황금 꼬리', 'Golden Tail'), 2000, '#a86f12', '#fff0b0', '#ffd21f', '#f0b010', 'gold'], [KE('무지개', 'Rainbow'), 3000, '#8060ff', '#ffffff', '#ff5ab0', '#ffffff', 'party'],
  [KE('노을 드라이브', 'Sunset Drive'), 1, '#8a3a6e', '#ffc9a0', '#ff8a4a', '#e8586a', 'star', 7], [KE('은하수', 'Milky Way'), 1, '#1f3f7a', '#d8fff4', '#7df0d8', '#2a6f9e', 'gold', 30]]; // 끝의 숫자: 오늘의 도전을 한 날 수로만 얻는다
const Skins = (() => {
  const d = { at: 1, own: [0, 1], ...(load('skins') || {}) }; if (!SKINS[d.at]) d.at = 1; const has = i => d.own.includes(i) || !SKINS[i][1] || (SKINS[i][7] && ((load('daily') || {}).days | 0) >= SKINS[i][7]), save = () => store('skins', d);
  const hex = (i, k) => { const c = parseInt(SKINS[i][k].slice(1), 16); return [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
  function hit(m) { // 명중: 이펙트마다 다른 뒷맛. 눈부시지 않게 조금만
    const s = SKINS[m.sk], k = s && s[6]; if (!k || FX.p.length > PMAX * .7) return; const x = m.x, y = m.y; if (Math.random() < .5) FX.ring.push({ x, y, r: 6, R: 44, t: 0, d: .3, w: 4, c: s[4] });
    if (k === 'star') spark(x, y, 5, s[3], 16); else if (k === 'gold') { for (let i = 0; i < 3; i++) part('gold', x + rnd(-14, 14), y + rnd(-14, 14), rnd(-40, 40), rnd(-40, 40), .7, 12, 1, 14, 60); } else if (k === 'puff') { for (let i = 0; i < 2; i++) part('white', x + rnd(-16, 16), y + rnd(-12, 12), rnd(-20, 20), rnd(-20, 20), .6, 20, 0, 14, 40); }
    else if (k === 'party') for (let i = 0; i < 5; i++) FX.p.push({ db: 'chunk|' + pick(['#ff5a6e', '#ffd21f', '#5cc8ff', '#7dffb0', '#c08bff']), x, y, z: 16 + lz(x, y), vx: rnd(-90, 90), vy: rnd(-90, 90), vz: rnd(120, 240), a: rnd(TAU), b: rnd(TAU), va: rnd(-12, 12), t: 0, d: .7, s: rnd(.3, .55) });
  }
  const tone = () => { document.documentElement.style.setProperty('--msl', SKINS[d.at][5]); document.documentElement.style.setProperty('--msl2', SKINS[d.at][3]); }; tone();
  return { get at() { return d.at; }, set at(v) { d.at = v; tone(); }, gain(i) { if (!d.own.includes(i)) d.own.push(i); d.at = i; save(); tone(); }, use(i) { d.at = i; save(); tone(); }, hit, hex, has };
})();
