'use strict';
/* 유도탄 이펙트: 연기 색, 탄두 색, 명중 효과. 겉모습만 바뀌고 세기는 같다. 상점에서 금고 코인으로 산다.
   SKINS[i] = [이름, 값, 연기 어두운 색, 연기 밝은 색, 불꽃 색, 탄두 색, 명중 효과] / 연기는 fx.js 의 꼬리 셰이더가, 탄두는 models.js 의 'msl'+i 가 쓴다 */
const SKINS = [
  ['기본 불꽃', 0, '#99919f', '#fffbf5', '#ff781a', '#e5231b', ''], ['파란 연기', 0, '#2f63c8', '#a9dcff', '#4fb4ff', '#1f6fe0', 'ring'], ['초록 매연', 500, '#2c7a3a', '#b8f7a0', '#6dff5a', '#2f9e3f', 'ring'], ['분홍 솜사탕', 700, '#d65a9c', '#ffd9ee', '#ff7ac2', '#ff6db3', 'puff'],
  ['보라 밤하늘', 1000, '#3c2a86', '#c5a8ff', '#a66bff', '#6a35d0', 'star'], ['얼음 서리', 1400, '#5fa9c9', '#f2fdff', '#9ff0ff', '#7fd8ee', 'star'], ['황금 꼬리', 2000, '#a86f12', '#fff0b0', '#ffd21f', '#f0b010', 'gold'], ['무지개', 3000, '#8060ff', '#ffffff', '#ff5ab0', '#ffffff', 'party']];
const Skins = (() => {
  const d = { at: 1, own: [0, 1], ...(load('skins') || {}) }; if (!SKINS[d.at]) d.at = 1; const has = i => d.own.includes(i) || !SKINS[i][1], save = () => store('skins', d);
  const hex = (i, k) => { const c = parseInt(SKINS[i][k].slice(1), 16); return [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
  function hit(m) { // 명중: 이펙트마다 다른 뒷맛. 눈부시지 않게 조금만
    const s = SKINS[m.sk], k = s && s[6]; if (!k || FX.p.length > PMAX * .7) return; const x = m.x, y = m.y; if (Math.random() < .5) FX.ring.push({ x, y, r: 6, R: 44, t: 0, d: .3, w: 4, c: s[4] });
    if (k === 'star') spark(x, y, 5, s[3], 16); else if (k === 'gold') { for (let i = 0; i < 3; i++) part('gold', x + rnd(-14, 14), y + rnd(-14, 14), rnd(-40, 40), rnd(-40, 40), .7, 12, 1, 14, 60); } else if (k === 'puff') { for (let i = 0; i < 2; i++) part('white', x + rnd(-16, 16), y + rnd(-12, 12), rnd(-20, 20), rnd(-20, 20), .6, 20, 0, 14, 40); }
    else if (k === 'party') for (let i = 0; i < 5; i++) FX.p.push({ db: 'chunk|' + pick(['#ff5a6e', '#ffd21f', '#5cc8ff', '#7dffb0', '#c08bff']), x, y, z: 16 + lz(x, y), vx: rnd(-90, 90), vy: rnd(-90, 90), vz: rnd(120, 240), a: rnd(TAU), b: rnd(TAU), va: rnd(-12, 12), t: 0, d: .7, s: rnd(.3, .55) });
  }
  let el, sel = 0, raf = 0, after = null;
  function paint() {
    el.querySelector('.skC b').textContent = Vault.coin.toLocaleString(); el.querySelector('.skL').innerHTML = SKINS.map((s, i) => `<button data-i="${i}" class="${i === sel ? 'on' : ''}" style="--a:${s[2]};--b:${s[3]};--c:${s[4]}"><i></i><b>${s[0]}</b><small>${d.at === i ? '사용 중' : has(i) ? '보유' : s[1].toLocaleString() + ' 코인'}</small></button>`).join('');
    const s = SKINS[sel], g = el.querySelector('.go'); g.textContent = d.at === sel ? '사용 중' : has(sel) ? '이걸로 쏘기' : s[1].toLocaleString() + ' 코인에 사기'; g.disabled = d.at === sel || (!has(sel) && Vault.coin < s[1]);
  }
  function show(t0) { // 미리 보기: 유도탄이 원을 그리며 연기를 남긴다
    const c = el.querySelector('canvas'), x = c.getContext('2d'), T = []; let q = 0; const step = n => { if (el.hidden) return; raf = requestAnimationFrame(step); const t = (n - t0) / 1000, w = c.width, h = c.height, s = SKINS[sel], X = w / 2 + Math.cos(t * 2.3) * w * .34, Y = h / 2 + Math.sin(t * 4.6) * h * .27, A = Math.atan2(Math.cos(t * 4.6) * 4.6 * h * .27, -Math.sin(t * 2.3) * 2.3 * w * .34); if (n - q > 16) { q = n; T.push([X, Y, n, Math.random() * 6]); while (T.length > 60) T.shift(); }
      x.clearRect(0, 0, w, h); T.forEach((p, i) => { const a = (n - p[2]) / 900; if (a > 1) return; x.globalAlpha = (1 - a) * .75; const r = 5 + a * 19; x.fillStyle = sel === 7 ? `hsl(${(p[2] * .25) % 360} 90% 66%)` : a < .1 ? s[4] : i % 2 ? s[3] : s[2]; x.beginPath(); x.arc(p[0] + Math.sin(p[3]) * a * 9, p[1] + Math.cos(p[3]) * a * 9, r, 0, TAU); x.fill(); }); x.globalAlpha = 1;
      x.save(); x.translate(X, Y); x.rotate(A); x.fillStyle = '#fbfbf6'; x.strokeStyle = '#14181a'; x.lineWidth = 3; x.beginPath(); x.roundRect(-22, -8, 34, 16, 4); x.fill(); x.stroke(); x.fillStyle = s[5]; x.beginPath(); x.moveTo(12, -8); x.quadraticCurveTo(30, -4, 32, 0); x.quadraticCurveTo(30, 4, 12, 8); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-22, -8); x.lineTo(-32, -17); x.lineTo(-10, -8); x.moveTo(-22, 8); x.lineTo(-32, 17); x.lineTo(-10, 8); x.fill(); x.stroke(); x.restore(); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(step);
  }
  function open(cb) {
    if (!el) { el = document.createElement('div'); el.id = 'skM'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '유도탄 이펙트'); el.innerHTML = '<div class="skB"><header><h2>유도탄 이펙트</h2><span class="skC"><i></i><b></b></span><button class="skX" aria-label="닫기"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header><canvas width="640" height="260"></canvas><p>모양만 바뀌고 세기는 똑같다</p><div class="skL"></div><button class="go"></button></div>'; document.body.append(el);
      el.querySelector('.skX').onclick = close; el.querySelector('.skL').onclick = e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.i; Snd.click(); paint(); } }; el.querySelector('.go').onclick = () => { const s = SKINS[sel]; if (!has(sel)) { if (Vault.coin < s[1]) return Snd.deny(); Vault.addCoin(-s[1]); d.own.push(sel); Snd.clear(); } else Snd.slap(); d.at = sel; save(); buzz(20); tone(); paint(); }; el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }); }
    after = cb || null; sel = d.at; el.hidden = false; Snd.click(); paint(); show(performance.now());
  }
  function close() { el.hidden = true; cancelAnimationFrame(raf); Snd.click(); if (after) after(); }
  const tone = () => { document.documentElement.style.setProperty('--msl', SKINS[d.at][5]); document.documentElement.style.setProperty('--msl2', SKINS[d.at][3]); }; tone();
  return { get at() { return d.at; }, set at(v) { d.at = v; tone(); }, open, hit, hex, has };
})();
