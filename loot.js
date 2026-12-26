'use strict';
/* 보물 트럭과 보물상자. 3구간마다 금빛 트럭이 1차로에 나타나고, 부수면 구간이 끝날 때 상자가 열린다. 셋 중 하나를 고른다.
   여는 화면은 chest.js의 Chest.open(grade, offers, cb(index))가 맡는다. grade 0 나무, 1 은, 2 황금 */
const CHEST = [{ name: KE('나무 상자', 'Wooden Chest'), col: '#c98a4b' }, { name: KE('은 상자', 'Silver Chest'), col: '#cfe0ee' }, { name: KE('황금 상자', 'Gold Chest'), col: '#ffc62b' }];
const LOOT = {
  coin: { n: KE('코인 뭉치', 'Pile of Coins'), w: 5, d: v => KE('코인 +', 'Coins +') + v, v: g => Math.round((90 + G.wave * 22) * (1 + g * .7)), use: v => { G.gold += v; } },
  safe: { n: KE('금고 코인', 'Bank coins'), w: 3, d: v => KE('금고에 +', 'Bank +') + v, v: g => 40 + g * 60 + G.wave * 4, use: v => Vault.addCoin(v) },
  tick: { n: KE('깜짝 카드', 'Surprise Card'), w: 4, d: v => v + KE('장', ''), v: g => 1 + g, use: v => ticket(v) },
  card: { n: KE('빛나는 카드', 'Shiny Card'), w: 4, d: v => TIERS[U[v.id].t].name + ' ' + finName(v), v: g => { const c = card(g + 1); if (!c.holo && Math.random() < .3 + g * .2) c.holo = 1; return c; }, use: v => { collect(v); toHand(v); } },
  ice: { n: KE('빙판 폭탄', 'Ice Bomb'), w: 3, d: v => v + KE('초 동안 정속충이 반속', 's: lane hogs at half speed'), v: g => 14 + g * 6, use: v => { G.ice = v; } },
  rush: { n: KE('연사 부스터', 'Fire Rate Boost'), w: 3, d: v => v + KE('초 동안 연사 1.5배', 's: 1.5x fire rate'), v: g => 25 + g * 10, use: v => { G.boost = v; } },
  heal: { n: KE('응원 폭죽', 'Cheer Fireworks'), w: 3, d: v => KE('교통 흐름 +', 'Traffic flow +') + v, v: g => 20 + g * 10, use: v => { G.life = Math.min(100, G.life + v); } },
  up: { n: KE('강화 키트', 'Upgrade Kit'), w: 3, d: v => KE('무작위 무기 ', 'Upgrades random weapons: ') + v + KE('대 강화', ''), v: g => 2 + g, use: v => { for (let i = 0; i < v; i++) { const L = G.units.filter(u => u && u.lv < LMAX && !(u.drop > 0) && !(u.evo > 0)); if (L.length) levelUp(pick(L), 1); } } },
  ult: { n: KE('참교육 충전기', 'Justice Charger'), w: 2, d: () => KE('참교육 즉시 준비', 'Justice ready now'), v: () => 1, use: () => { G.rage = 100; } }
};
function lootOffers(g) { const out = []; let keys = Object.keys(LOOT).filter(k => !(k === 'heal' && G.life > 85) && !(k === 'ult' && G.rage > 80) && !(k === 'up' && !G.units.some(u => u && u.lv < LMAX))); while (out.length < 3) { let x = rnd(keys.reduce((a, k) => a + LOOT[k].w, 0)), k = keys[0]; for (k of keys) if ((x -= LOOT[k].w) < 0) break; keys = keys.filter(q => q !== k); const v = LOOT[k].v(g); out.push({ key: k, v, name: LOOT[k].n, text: LOOT[k].d(v) }); } return out; }
function openChest() { // 구간을 뚫은 직후 한 번에 하나씩
  if (!G.chests || !G.chests.length || G.mode !== 'play' || G.demo) return false; const g = G.chests.shift(), L = lootOffers(g); Hand.drop(); G.mode = 'chest'; Vault.stat('chests', 1);
  let used = false; const cb = i => { if (used) return; used = true; if (G.mode === 'chest') { G.mode = 'play'; modal(''); } const o = L[i] || L[0]; LOOT[o.key].use(o.v); if (G.cleared) mid(); toast(o.name + ' : ' + o.text, 2600); Snd.coin(); ui(); };
  try { Chest.open(g, L, cb); } catch (e) { console.warn(e); cb(0); } return true;
}
