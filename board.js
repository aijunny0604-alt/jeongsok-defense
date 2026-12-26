'use strict';
/* 배치도: 위에서 내려다본 지도에 놓인 무기를 모두 보여 준다. 무기를 고르면 자리마다 옮겼을 때 전체 화력이 몇 % 바뀌는지 뜬다. 누르거나 끌어서 옮기고 맞바꾼다.
   화력 셈 Board.sum: 피해 × 연사 × 레벨 × 명당 × 부대, 그리고 사거리 안에 도로가 얼마나 드는지(covers). 융합 미리 보기(flow.js)도 이것을 쓴다 */
const Board = (() => {
  const one = (u, b) => { const D = stat(u); return D.dmg * (D.n || 1) * D.rate * lvMul(u.lv || 1) * FIN[u.holo | 0].x * (1 + (b[squadOf(u.id)] || 0)) * (D.r ? Math.min(1, covers(u) * 1.7) : 1); };
  const sum = L => { const b = squadCount(L).map(SQB); return L.reduce((a, u) => a + one(u, b), 0); }, live = () => G.units.filter(u => u && !(u.drop > 0));
  const at = (u, i) => ({ ...u, ...cellXY(i), cell: i, st: null, cvK: null });
  function gain(a, b) { // a 자리 무기를 b 자리로(있으면 맞바꾸기) 옮길 때 전체 화력 변화 %
    const u = G.units[a], v = G.units[b], L = live(), s = sum(L); if (!u || !s) return 0; return Math.round((sum(L.filter(q => q !== u && q !== v).concat(at(u, b), v ? at(v, a) : [])) / s - 1) * 100);
  }
  function move(a, b) { const u = G.units[a], v = G.units[b]; if (!u || a === b || !openCell(b) || (v && v.drop > 0) || u.drop > 0) return false; G.units[b] = u; G.units[a] = v; for (const [q, i] of [[u, b], [v, a]]) if (q) Object.assign(q, cellXY(i), { cell: i, pop: .15, tg: null }); Snd.slap(); buzz(12); return true; }
  let el = null, sel = -1, B = null, tm = 0, dg = null, key = '';
  function build() {
    el = document.createElement('div'); el.id = 'plan'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '배치도'); el.innerHTML = '<header><b>배치도</b><span class="pw"></span><button class="px" aria-label="닫기"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header><div class="pm"><svg class="pr" aria-hidden="true"></svg><div class="pc"></div></div><footer></footer><i class="gh" hidden></i>'; document.body.append(el);
    el.querySelector('.px').onclick = close; const pc = el.querySelector('.pc'), gh = el.querySelector('.gh');
    const over = e => { let b = -1, m = 40; for (const q of pc.children) { const r = q.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < m) { m = d; b = +q.dataset.i; } } return b; };
    pc.addEventListener('pointerdown', e => { const q = e.target.closest('button'); if (!q) { if (sel >= 0) { sel = -1; draw(1); } return; } e.preventDefault(); const i = +q.dataset.i; if (sel >= 0 && sel !== i) { if (move(sel, i)) { sel = -1; ui(); } draw(1); return; } if (!G.units[i]) return; if (sel === i) { sel = -1; draw(1); return; } sel = i; dg = { i, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, o: -1 }; Snd.click(); draw(1); });
    addEventListener('pointermove', e => { if (!dg || e.pointerId !== dg.id) return; if (!dg.on && Math.hypot(e.clientX - dg.x, e.clientY - dg.y) > 9 && G.units[dg.i]) { dg.on = true; gh.style.backgroundImage = `url(${Models.shots[G.units[dg.i].id]})`; gh.hidden = false; } if (!dg.on) return; gh.style.transform = `translate(${e.clientX - 28}px,${e.clientY - 44}px)`; const o = over(e); if (o !== dg.o) { dg.o = o; for (const q of pc.children) q.classList.toggle('ov', +q.dataset.i === o && o !== dg.i); if (o >= 0) buzz(5); } });
    const up = e => { if (!dg || e.pointerId !== dg.id) return; const d = dg; dg = null; gh.hidden = true; if (d.on) { if (e.type === 'pointerup' && d.o >= 0 && move(d.i, d.o)) ui(); sel = -1; draw(1); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function frame() { // 열린 자리가 꽉 차게 잘라 보여 준다
    const C = CELLS.map((c, i) => [c, i]).filter(q => openCell(q[1])), X = C.map(q => q[0].x), Y = C.map(q => q[0].y), m = 44; const x0 = Math.min(...X) - m, x1 = Math.max(...X) + m, y0 = Math.min(...Y) - m, y1 = Math.max(...Y) + m; B = { x0, y0, w: x1 - x0, h: y1 - y0, C: C.map(q => q[1]) };
    const pm = el.querySelector('.pm'); pm.style.aspectRatio = B.w + '/' + B.h; pm.style.setProperty('--ar', B.w / B.h); let d = ''; for (let s = 0; s <= LEN; s += 14) { const p = pos(s, 30); d += (d ? 'L' : 'M') + p.x.toFixed(0) + ' ' + p.y.toFixed(0); }
    const v = el.querySelector('.pr'); v.setAttribute('viewBox', [x0, y0, B.w, B.h].join(' ')); v.innerHTML = `<path d="${d}" stroke="#10181a" stroke-width="104"/><path d="${d}" stroke="#4a5560" stroke-width="94"/><path d="${d}" stroke="#ffffff59" stroke-width="2.500" stroke-dasharray="13 13"/><circle class="rc" r="0"/>`;
  }
  function draw(now) {
    if (!el || el.hidden) return; if (G.mode !== 'play' || G.demo) return close(); if (!now && performance.now() < tm) return; tm = performance.now() + 400; const k = MAP.key + G.stage; if (key !== k) { key = k; frame(); } if (sel >= 0 && !G.units[sel]) sel = -1;
    const L = live(), tot = Math.max(1, L.reduce((a, u) => a + (u.dps || 0), 0)), pc = el.querySelector('.pc'), su = G.units[sel];
    if (!dg || !dg.on) pc.innerHTML = B.C.map(i => { const u = G.units[i], c = CELLS[i], sp = spotOf(i), n = su && i !== sel ? gain(sel, i) : null; return `<button data-i="${i}" class="${u ? '' : 'em'}${i === sel ? ' on' : ''}${sp ? ' sp' : ''}" style="left:${(c.x - B.x0) / B.w * 100}%;top:${(c.y - B.y0) / B.h * 100}%;--c:${u ? TIERS[U[u.id].t].col : '#ffffff40'};--s:${sp ? sp.col : 'transparent'}" aria-label="${u ? U[u.id].name + ' 레벨 ' + u.lv : '빈자리'}${sp ? ', ' + sp.n : ''}">${u ? `<img alt="" draggable="false" src="${Models.shots[u.id]}"><b>${u.lv}</b>` : sp ? `<span class="sn">${sp.s}</span>` : ''}${n !== null ? `<strong class="${n > 0 ? 'gU' : n < 0 ? 'gD' : ''}">${n > 0 ? '+' : ''}${n}%</strong>` : u ? `<strong>${Math.round((u.dps || 0) / tot * 100)}%</strong>` : ''}</button>`; }).join('');
    const rc = el.querySelector('.rc'), r = su ? stat(su).r : 0; if (su && r) { rc.setAttribute('cx', su.x); rc.setAttribute('cy', su.y); } rc.setAttribute('r', r || 0); el.querySelector('.pw').innerHTML = `예상 화력 <b>${fmt(sum(L) * power())}</b>`;
    const D = su && U[su.id], sp = su && spotOf(su.cell), cv = su && D.r ? Math.round(covers(su) * 100) : 100, s = su && SQUAD[squadOf(su.id)];
    el.querySelector('footer').innerHTML = su ? `<div><b>${D.name}</b> Lv.${su.lv} ${reachTag(su.id)} ${roleTag(su.id)}</div><p>${D.r ? (cv < 5 ? '<strong>길에 안 닿는 자리다</strong>' : `길의 ${cv}%에 닿는다`) : '어디든 닿는다'} · ${sp ? `<em style="color:${sp.col}">명당 ${sp.n}</em>` : '명당 아님'} · <em style="color:${s.col}">${s.name}</em></p><p class="h">${roleTxt(su.id)} · 숫자는 옮길 때 전체 화력 변화</p>` : '<p>무기를 누르면 자리마다 화력이 얼마나 바뀌는지 보인다</p><p class="h">누르거나 끌어서 옮긴다. 무기 위에 놓으면 서로 바뀐다</p>';
  }
  function open() { if (G.mode !== 'play' || G.demo) return; if (!el) build(); if (Mgr.open) Mgr.toggle(false); Hand.drop(); G.sel = -1; sel = -1; dg = null; key = ''; el.hidden = false; Snd.click(); draw(1); ui(); }
  function close() { if (!el || el.hidden) return; el.hidden = true; sel = -1; dg = null; Snd.click(); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && el && !el.hidden) { e.stopImmediatePropagation(); close(); } }, true);
  return { open, close, draw, move, gain, sum, get on() { return !!el && !el.hidden; } };
})();
