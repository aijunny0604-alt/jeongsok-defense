'use strict';
/* 카드 설명판: 손패에서 카드를 한 번 누르면 아래 단추 줄 자리에 큰 그림·설명·수치를 편다. 도로 자리는 가리지 않는다 */
const CardStat = (() => {
  const MULTI = { missile: 1, chain: 1, drone: 1 }; // 탄두 추가 능력이 붙는 공격 방식
  const num = v => v >= 1e5 ? fmt(v) : v < 100 && v % 1 > .05 && v % 1 < .95 ? v.toFixed(1) : Math.round(v).toLocaleString();
  // 한 번 쏠 때 주는 피해 합계(치명타·감속 제외). unitTick의 d와 같은 식이다. bonus: 부대 보너스
  function of(u, bonus) { const D = u.f || u.cell !== undefined ? stat(u) : U[u.id], n = (D.n || 1) + (MULTI[D.kind] ? P('multi') : 0); return { atk: D.dmg * n * power() * lvMul(u.lv || 1) * FIN[u.holo | 0].x * (1 + bonus), rate: D.rate * (1 + P('spd') * .22), r: D.r || 0 }; }
  const base = c => num(U[c.id].dmg * (U[c.id].n || 1) * FIN[c.holo | 0].x); // 카드에 찍힌 기본 공격
  return { of, num, base, multi: u => !!MULTI[u.kind], rate: v => +v.toFixed(2) + '', placed: u => of(u, (G.sqb && G.sqb[squadOf(u.id)]) || 0) };
})();
const CardInfo = (() => {
  const box = document.createElement('div'); box.id = 'ci'; box.hidden = true; box.setAttribute('role', 'status'); $('dock').append(box); let key = '', at = 0;
  const cell = (k, v, up) => `<div><i>${k}${up ? ` <em>+${up}</em>` : ''}</i><b${v.length > 5 ? ' class="s"' : ''}>${v}</b></div>`;
  function draw() { // 0.1초마다 불리지만 내용이 바뀔 때만 다시 만든다
    const c = hold.c, show = !!c && !hold.drag && G.mode === 'play'; if (box.hidden === show) { box.hidden = !show; if (!show) key = ''; } if (!show) return;
    const L = G.units.filter(Boolean), k = hold.i + ck(c) + '|' + L.map(u => u.id + u.lv).join() + '|' + P('multi') + P('dmg') + P('spd'); if (k === key) return; const fresh = key.split('|')[0] !== k.split('|')[0]; key = k;
    const u = U[c.id], T = TIERS[u.t], h = c.holo | 0, q = squadOf(c.id), S = SQUAD[q], now = squadCount(L)[q], n = squadCount([...L, c])[q], s = CardStat.of({ id: c.id, holo: h, lv: 1 }, SQB(n)), b0 = u.dmg * (u.n || 1) * FIN[h].x, more = (a, b, f) => a > b * 1.004 ? f(a - b) : '', // 카드에 찍힌 값 그대로 크게, 지금 붙은 보너스는 이름 옆에 +로
      pc = v => Math.round(SQB(v) * 100) + '%';
    const same = L.filter(o => o.id === c.id).sort((a, b) => b.lv - a.lv), m = same.find(o => o.lv < LMAX), tip = m ? `합치면 Lv.${m.lv + 1}` : same.length ? '이미 최대 레벨' : '';
    const sq = SQB(n) ? `${S.name}${tip ? '' : ' ' + n + '종'} +${pc(n)}` : tip ? S.name : `${S.name} 2종이면 +${pc(2)}`;
    box.style.setProperty('--c', T.col); box.style.setProperty('--q', S.col);
    box.innerHTML = `<div class="ciL"><button class="ciA" aria-label="${finName(c)} 크게 보기"><img alt="" draggable="false" src="${Cards.front(c.id, h).url}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M14.500 14.500L21 21M10 7.500v5M7.500 10h5"/></svg>${h ? `<i class="f${h}">${FIN[h].name}</i>` : ''}</button><i class="g">${T.name}</i></div><div class="ciT"><b class="ciN">${u.name}</b><p>${u.d}</p><div class="ciS">${cell('공격', CardStat.base(c), more(s.atk, b0, CardStat.num))}${cell('연사', CardStat.rate(u.rate), more(s.rate, u.rate, CardStat.rate))}${cell('사거리', s.r ? s.r + '' : '무한')}</div></div><div class="ciF">${tip ? `<span class="m">${tip}</span>` : ''}<span class="q${SQB(n) > SQB(now) ? ' new' : ''}">${sq}</span><button class="ciC" aria-label="카드를 코인 ${cashV(c)}으로 바꾸기">팔기 +${cashV(c)}</button></div>${(T => `<div class="ciX"><b>도로에 던지면 ${T.n}</b><span>${T.d}</span></div>`)(tossOf(c))}`;
    if (fresh) { pop$(box, 'in'); at = performance.now(); }
  }
  // 판을 끌면 카드를 끄는 것과 같고, 그림을 누르면 전체 화면으로 크게 본다
  box.addEventListener('pointerdown', e => { if (!hold.c || G.mode !== 'play' || e.target.closest('.ciC')) return; e.preventDefault(); Hand.grab(e, performance.now() - at > 350 && !!e.target.closest('.ciA')); });
  box.addEventListener('click', e => { if (e.target.closest('.ciC')) { if (performance.now() - at > 350) $('cash').click(); return; } if (!e.detail && !CardInfo.touched() && e.target.closest('.ciA') && hold.c) Hand.zoom(); }); // 키보드
  let tt = -1e9; addEventListener('pointerdown', () => { tt = performance.now(); }, true);
  // 손패·판·도로가 아닌 곳을 누르면 닫는다(도로는 ui.js가 처리)
  addEventListener('pointerdown', e => { if (hold.c && !hold.drag && !e.target.closest('#hand .hc,#ci,#stage')) { Hand.drop(); ui(); } }, true);
  return { draw, touched: () => performance.now() - tt < 900 };
})();
