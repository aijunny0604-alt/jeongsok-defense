'use strict';
/* 배치도: 위에서 내려다본 지도에 놓인 무기를 모두 보여 준다. 무기를 고르면 자리마다 옮겼을 때 전체 화력이 몇 % 바뀌는지 뜬다. 누르거나 끌어서 옮기고 맞바꾼다. 위 단추로 자리 밑 글자(특성·화력·사거리)를 바꾼다. 아무것도 안 골랐을 때 아래 상황판은 상대별 화력과 가장 좋은 옮기기 한 번(best)을 알려 준다.
   화력 셈 Board.sum: 피해 × 연사 × 레벨 × 명당 × 부대, 그리고 사거리 안에 도로가 얼마나 드는지(covers). 융합 미리 보기(flow.js)도 이것을 쓴다 */
const Board = (() => {
  const one = (u, b) => { const D = stat(u); return D.dmg * (D.n || 1) * D.rate * lvMul(u.lv || 1) * FIN[u.holo | 0].x * (1 + (b[squadOf(u.id)] || 0)) * (D.r ? Math.min(1, covers(u) * 1.7) : 1); };
  const sum = L => { const b = squadCount(L).map(SQB); return L.reduce((a, u) => a + one(u, b), 0); }, live = () => G.units.filter(u => u && !(u.drop > 0));
  const at = (u, i) => ({ ...u, ...cellXY(i), cell: i, st: null, cvK: null });
  function gain(a, b) { // a 자리 무기를 b 자리로(있으면 맞바꾸기) 옮길 때 전체 화력 변화 %
    const u = G.units[a], v = G.units[b], L = live(), s = sum(L); if (!u || !s) return 0; return Math.round((sum(L.filter(q => q !== u && q !== v).concat(at(u, b), v ? at(v, a) : [])) / s - 1) * 100);
  }
  function move(a, b) { const u = G.units[a], v = G.units[b]; if (!u || a === b || !openCell(b) || (v && v.drop > 0) || u.drop > 0) return false; G.units[b] = u; G.units[a] = v; for (const [q, i] of [[u, b], [v, a]]) if (q) Object.assign(q, cellXY(i), { cell: i, pop: .15, tg: null }); Snd.tok(v ? -3 : 0); if (v) setTimeout(() => Snd.tok(2), 70); buzz(12); return true; }
  let el = null, sel = -1, B = null, tm = 0, dg = null, key = '', view = load('pv') | 0, tip = null, tipK = '';
  const VIEW = [KE('특성', 'Traits'), KE('화력', 'Power'), KE('사거리', 'Range')], q$ = s => el.querySelector(s);
  function best() { // 한 번 옮겨 화력이 가장 많이 느는 자리. 배치가 바뀔 때만 다시 센다
    const k = G.units.map((u, i) => u ? u.id + u.lv + (u.drop > 0) : '').join() + G.stage; if (k === tipK) return tip; tipK = k; tip = null; for (const a of B.C) if (G.units[a]) for (const b of B.C) { if (b === a || (G.units[b] && b < a)) continue; const n = gain(a, b); if (n > (tip ? tip.n : 3)) tip = { a, b, n }; } return tip;
  }
  function build() {
    el = document.createElement('div'); el.id = 'plan'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', KE('배치도', 'Map Plan')); el.innerHTML = `<header><b>${KE('배치도', 'Map Plan')}</b><span class="pw"></span><button class="px" aria-label="${KE('닫기', 'Close')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header><div class="pt" role="group" aria-label="${KE('보기', 'View')}">${VIEW.map((v, i) => `<button data-v="${i}">${v}</button>`).join('')}</div><div class="pm"><svg class="pr" aria-hidden="true"></svg><div class="pc"></div></div><footer></footer>`; document.body.append(el); const gh = document.createElement('div'); gh.id = 'planG'; gh.hidden = true; gh.innerHTML = '<img alt=""><b></b>'; document.body.append(gh);
    q$('.px').onclick = close; const pc = q$('.pc'), gi = gh.firstChild, gb = gh.lastChild;
    q$('.pt').onclick = e => { const v = e.target.closest('button'); if (!v) return; view = +v.dataset.v; store('pv', view); Snd.click(); draw(1); };
    q$('footer').addEventListener('click', e => { if (!e.target.closest('.bt') || !tip) return; const t = tip; if (move(t.a, t.b)) { ui(); draw(1); pop(t.b); } });
    const UP = e => e.pointerType === 'mouse' ? 0 : 34; // 손가락에 가리지 않게 그림과 놓는 점을 손끝 위로 띄운다
    const over = e => { let b = -1, m = 46; const y = e.clientY - UP(e); for (const q of pc.children) { const r = q.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - y); if (d < m) { m = d; b = +q.dataset.i; } } return b; };
    const pop = i => { const q = pc.querySelector(`[data-i="${i}"]`); if (q) q.classList.add('pop'); };
    // 손가락은 다시 그려지지 않는 판(pc)이 붙잡는다. 칸이 붙잡으면 다시 그릴 때 끌기가 끊긴다
    pc.addEventListener('pointerdown', e => { if (dg) return; e.preventDefault(); try { pc.setPointerCapture(e.pointerId); } catch (x) { /* 합성 이벤트 */ } const q = e.target.closest('button'); dg = { i: q ? +q.dataset.i : -1, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, o: -1 }; if (q && G.units[dg.i]) q.classList.add('dn'); });
    pc.addEventListener('pointermove', e => { if (!dg || e.pointerId !== dg.id) return; const u = G.units[dg.i]; if (!dg.on) { if (!u || u.drop > 0 || Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 7) return; sel = dg.i; draw(1); dg.on = true; gi.src = Models.shots[u.id]; gh.hidden = false; Snd.pop(3); buzz(10); pc.classList.add('drag'); }
      gh.style.transform = `translate(${e.clientX}px,${e.clientY - UP(e)}px) translate(-50%,-50%)`; const o = over(e); if (o !== dg.o) { dg.o = o; for (const q of pc.children) q.classList.toggle('ov', +q.dataset.i === o && o !== dg.i); const n = o >= 0 && o !== dg.i ? gain(dg.i, o) : null; gb.textContent = n === null ? '' : (n > 0 ? '+' : '') + n + '%'; gb.className = n > 0 ? 'gU' : n < 0 ? 'gD' : ''; if (n !== null) { buzz(5); Snd.click(); } } });
    const up = e => { if (!dg || e.pointerId !== dg.id) return; const d = dg; dg = null; gh.hidden = true; gb.textContent = ''; pc.classList.remove('drag'); if (e.type === 'pointercancel') { sel = -1; return draw(1); }
      if (d.on) { sel = -1; const ok = d.o >= 0 && move(d.i, d.o); if (ok) ui(); draw(1); if (ok) pop(d.o); return; }
      if (d.i < 0) sel = -1; else if (sel >= 0 && sel !== d.i) { const t = sel; sel = -1; if (move(t, d.i)) { ui(); draw(1); return pop(d.i); } } else if (sel === d.i) sel = -1; else if (G.units[d.i]) { sel = d.i; Snd.click(); } draw(1); };
    pc.addEventListener('pointerup', up); pc.addEventListener('pointercancel', up);
    pc.addEventListener('click', e => { const q = e.target.closest('button'); if (e.detail || !q) return; const i = +q.dataset.i; if (sel >= 0 && sel !== i) { if (move(sel, i)) ui(); sel = -1; } else sel = sel === i || !G.units[i] ? -1 : i; draw(1); }); // 글쇠로 누를 때
  }
  function frame() { // 열린 자리가 꽉 차게 잘라 보여 준다
    const C = CELLS.map((c, i) => [c, i]).filter(q => openCell(q[1])), X = C.map(q => q[0].x), Y = C.map(q => q[0].y), m = 44; const x0 = Math.min(...X) - m, x1 = Math.max(...X) + m, y0 = Math.min(...Y) - m, y1 = Math.max(...Y) + m; B = { x0, y0, w: x1 - x0, h: y1 - y0, C: C.map(q => q[1]) };
    const pm = el.querySelector('.pm'); pm.style.aspectRatio = B.w + '/' + B.h; pm.style.setProperty('--ar', B.w / B.h); let d = ''; for (let s = 0; s <= LEN; s += 14) { const p = pos(s, 30); d += (d ? 'L' : 'M') + p.x.toFixed(0) + ' ' + p.y.toFixed(0); }
    const v = el.querySelector('.pr'); v.setAttribute('viewBox', [x0, y0, B.w, B.h].join(' ')); v.innerHTML = `<path d="${d}" stroke="#10181a" stroke-width="104"/><path d="${d}" stroke="#4a5560" stroke-width="94"/><path d="${d}" stroke="#ffffff59" stroke-width="2.500" stroke-dasharray="13 13"/><circle class="rc" r="0"/>`;
  }
  const pct = n => (n > 0 ? '+' : '') + n + '%', cvOf = u => stat(u).r ? Math.round(covers(u) * 100) : 100;
  function under(u, S) { // 자리 밑 글자 [글, 색]
    if (view === 0) { const r = roleOf(u.id); return [r.s, r.c]; } if (view === 1) return [Math.round(S.get(u) * 100) + '%', '#ffe14d']; const r = reachOf(u.id), c = cvOf(u); return [stat(u).r ? KE('길 ', 'Road ') + c + '%' : KE('전체', 'All'), r.c];
  }
  function draw(now) {
    if (!el || el.hidden) return; if (G.mode !== 'play' || G.demo) return close(); if (dg) return; if (!now && performance.now() < tm) return; tm = performance.now() + 400; const k = MAP.key + G.stage; if (key !== k) { key = k; frame(); } if (sel >= 0 && !G.units[sel]) sel = -1;
    const L = live(), sb = squadCount(L).map(SQB), tot = sum(L) || 1, S = new Map(L.map(u => [u, one(u, sb) / tot])), su = G.units[sel]; [...q$('.pt').children].forEach((b, i) => b.classList.toggle('on', i === view));
    q$('.pc').innerHTML = B.C.map(i => { const u = G.units[i], c = CELLS[i], sp = spotOf(i), n = su && i !== sel ? gain(sel, i) : null, w = u && S.has(u) ? under(u, S) : null, bad = w && cvOf(u) < 5; return `<button data-i="${i}" class="${u ? '' : 'em'}${i === sel ? ' on' : ''}${sp ? ' sp' : ''}${bad ? ' bad' : ''}" style="left:${(c.x - B.x0) / B.w * 100}%;top:${(c.y - B.y0) / B.h * 100}%;--c:${u ? TIERS[U[u.id].t].col : '#ffffff40'};--s:${sp ? sp.col : 'transparent'}" aria-label="${u ? U[u.id].name + KE(' 레벨 ', ' level ') + u.lv + ', ' + roleOf(u.id).n : KE('빈자리', 'Empty spot')}${sp ? ', ' + sp.n : ''}">${u ? `<img alt="" draggable="false" src="${Models.shots[u.id]}"><b>${u.lv}</b>` : sp ? `<span class="sn">${sp.s}</span>` : ''}${n !== null ? `<strong class="${n > 0 ? 'gU' : n < 0 ? 'gD' : ''}">${pct(n)}</strong>` : bad ? `<strong class="gX">${KE('안 닿음', 'No reach')}</strong>` : w ? `<strong style="color:${w[1]}">${w[0]}</strong>` : ''}</button>`; }).join('');
    const rc = q$('.rc'), r = su ? stat(su).r : 0; if (su && r) { rc.setAttribute('cx', su.x); rc.setAttribute('cy', su.y); } rc.setAttribute('r', r || 0); q$('.pw').innerHTML = `${KE('예상 화력', 'Power')} <b>${fmt(tot * power())}</b>`; const F = q$('footer');
    if (su) { // 고른 무기
      const D = U[su.id], sp = spotOf(sel), cv = cvOf(su), s = SQUAD[squadOf(su.id)], T = CardStat.of(su, G.sqb[squadOf(su.id)] || 0), c = (n, v, x = '') => `<span class="${x}"><i>${n}</i><b>${v}</b></span>`;
      F.innerHTML = `<div class="fn"><b>${D.name}</b> Lv.${su.lv} ${reachTag(su.id)} ${roleTag(su.id)}</div><div class="st">${c(KE('공격', 'ATK'), fmt(T.atk))}${c(KE('1초에', 'Per sec'), T.rate.toFixed(1) + KE('번', ''))}${c(KE('길 닿음', 'Road reach'), cv + '%', cv < 5 ? 'x' : '')}${c(KE('화력 비중', 'Share'), Math.round((S.get(su) || 0) * 100) + '%')}</div><p>${roleTxt(su.id)} · <em style="color:${s.col}">${s.name}</em> · ${sp ? `<em style="color:${sp.col}">${KE(`명당 ${sp.n}`, `Power spot: ${sp.n}`)}</em>` : KE('명당 아님', 'Not on a power spot')}</p><p class="h">${KE('숫자는 그 자리로 옮길 때 전체 화력 변화', 'Numbers show the change in total power if moved there')}</p>`; return;
    }
    // 상황판: 상대별 화력. 다음 구간이 노리는 특성에는 표시가 붙는다
    const P = {}, N = {}; for (const u of L) { const r = ROLES[u.id]; P[r] = (P[r] || 0) + S.get(u); N[r] = (N[r] || 0) + 1; } const w = G.wave + (G.cleared ? 1 : 0), g = Act.kind(w), want = g === 'fin' || g === 'mid' ? 'boss' : g === 'gold' ? 'heavy' : g === 'rush' ? 'crowd' : '', t = best();
    F.innerHTML = `<div class="ro">${Object.keys(ROLE).map(r => `<span class="${N[r] ? '' : 'z'}${want === r ? ' w' : ''}" style="--c:${ROLE[r].c};--v:${Math.round((P[r] || 0) * 100)}%"><i>${ROLE[r].s}</i><u></u><b>${KE(`${N[r] || 0}대`, `x${N[r] || 0}`)}</b></span>`).join('')}</div><p>${want ? (G.cleared ? KE('다음', 'Next') : KE('이번', 'This')) + ` ${KE('구간은', 'wave:')} <em style="color:${ROLE[want].c}">${ROLE[want].d}</em>. ` + (N[want] ? KE(`${ROLE[want].n} 무기 ${N[want]}대가 맡는다`, `${ROLE[want].n} weapons ready: ${N[want]}`) : KE(`${ROLE[want].n} 무기가 없다`, `you have no ${ROLE[want].n} weapon`)) : KE('막대는 어떤 상대에게 화력이 몰렸는지 보여 준다', 'Bars show which targets your power is good against')}</p>${t ? `<button class="bt"><span>${KE(`추천 : ${U[G.units[t.a].id].name}${G.units[t.b] ? ' ↔ ' + U[G.units[t.b].id].name : KE(' 옮기기', ' (move)')}`, `Tip: ${U[G.units[t.a].id].name}${G.units[t.b] ? ' ↔ ' + U[G.units[t.b].id].name : KE(' 옮기기', ' (move)')}`)}</span><b>${KE(`화력 +${t.n}%`, `Power +${t.n}%`)}</b></button>` : `<p class="h">${KE('지금 배치가 알맞다. 끌어서 자유롭게 바꿔도 된다', 'This layout looks good. Drag anytime to change it')}</p>`}`;
  }
  function open() { if (G.mode !== 'play' || G.demo) return; if (!el) build(); if (Mgr.open) Mgr.toggle(false); Hand.drop(); G.sel = -1; sel = -1; dg = null; key = ''; el.hidden = false; Snd.click(); draw(1); ui(); }
  function close() { if (!el || el.hidden) return; el.hidden = true; $('planG').hidden = true; sel = -1; dg = null; Snd.click(); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && el && !el.hidden) { e.stopImmediatePropagation(); close(); } }, true);
  return { open, close, draw, move, gain, sum, get on() { return !!el && !el.hidden; } };
})();
