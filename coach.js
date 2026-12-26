'use strict';
/* 첫 판 길잡이: 처음 온 사람에게는 단추를 한 구간에 하나씩만 연다. 손가락이 할 일을 몸짓으로 보여 준다(움츠림 → 이동 → 놓기).
   걸음 0 카드 놓기 · 1 유도탄 · 2 카드팩 · 3 싱크홀 · 4 참교육 · 5 나머지(끝). 한 번 끝나면 다시 나오지 않는다. body[data-co] 로 숨긴다(grow.css) */
const Coach = (() => {
  let on = false, step = 0, el = null, tip = null, raf = 0, t0 = 0, idle = 0, want = null, wait = 0, held = 0, tap0 = 0;
  const first = () => !load('coach') && !load('taught') && !Vault.st('runs') && !(best.wave > 0);
  const WHAT = [null, ['amo', KE('유도 미사일', 'Homing Missile'), KE('누르면 알아서 조준해 쏜다', 'Tap it. It aims by itself')], ['pack', KE('카드팩', 'Card Pack'), KE('코인으로 뜯어 무기를 늘린다', 'Spend coins to get more weapons')], ['sk', KE('싱크홀', 'Sinkhole'), KE('도로로 끌어다 놓으면 땅이 꺼진다', 'Drag it onto the road to open the ground')], ['ult', KE('참교육', 'Justice'), KE('다 차면 눌러서 도로를 싹 쓴다', 'When full, tap to sweep the whole road')]];
  function build() {
    el = document.createElement('div'); el.id = 'coF'; el.hidden = true; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><svg viewBox="0 0 48 56"><path d="M17 26V8.500a4.500 4.500 0 0 1 9 0V22l11.500 2.400c4 .9 6 3.600 5.500 7.600l-1.500 11C40.700 49 37.500 53 31.500 53H25c-4 0-6.700-1.500-9-4.500L6 36.500c-3-4 1.500-8.500 5.500-5.800z"/></svg>';
    tip = document.createElement('div'); tip.id = 'coT'; tip.hidden = true; tip.setAttribute('role', 'status'); document.body.append(el, tip);
  }
  const mid2 = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r } : null; };
  function cell() { // 손가락이 가리킬 빈자리: 화면 안에서 가운데에 가장 가까운 곳
    const r = cv.getBoundingClientRect(); let b = null, m = 1e9; for (const i of freeCells()) { const c = cellXY(i), p = World.project(c.x, c.y, 0), x = p.x + r.left, y = p.y + r.top; if (x < 44 || x > innerWidth - 44 || y < innerHeight * .2 || y > innerHeight * .62) continue; const d = Math.hypot(x - innerWidth / 2, y - innerHeight * .42) - (spotOf(i) ? 60 : 0); if (d < m) { m = d; b = { x, y }; } } return b;
  }
  function say2(h, x, y) { if (tip.dataset.h !== h) { tip.dataset.h = h; tip.innerHTML = h; tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in'); } tip.hidden = false; const w = tip.offsetWidth, k = tip.offsetHeight; tip.style.left = clamp(x - w / 2, 10, innerWidth - w - 10) + 'px'; tip.style.top = clamp(y - k, 96, innerHeight - k - 10) + 'px'; }
  const hide = () => { if (el) { el.hidden = tip.hidden = true; tip.dataset.h = ''; } want = null; };
  function frame() {
    raf = 0; if (!on) return; raf = requestAnimationFrame(frame); if (!want || G.mode !== 'play' || hold.c || Deal.busy) { el.hidden = tip.hidden = true; t0 = performance.now(); return; }
    const t = (performance.now() - t0) / 1000, a = want.a(), b = want.b && want.b(); if (!a || (want.b && !b)) { el.hidden = tip.hidden = true; return; } el.hidden = false; let x = a.x, y = a.y, s = 1, o = 1, p = 0;
    if (b) { const T = 2.5, u = t % T; if (u < .45) { o = Math.min(1, u * 5); s = 1.25 - .4 * Math.min(1, u / .4); } else if (u < 1.45) { const k = (u - .45), e = k * k * (3 - 2 * k); x += (b.x - x) * e; y += (b.y - y) * e - Math.sin(Math.PI * e) * 26; s = .85; p = 1; } else { x = b.x; y = b.y; const k = Math.min(1, (u - 1.45) / .25); s = .85 + .3 * k; p = u < 1.75 ? 2 : 0; o = 1 - clamp((u - 1.9) / .3, 0, 1); } }
    else { const u = t % 1.3; s = u < .25 ? 1.18 : u < .42 ? 1.18 - .36 * (u - .25) / .17 : .82 + .36 * Math.min(1, (u - .42) / .3); p = u > .38 && u < .8 ? 2 : 0; o = Math.min(1, t * 4); }
    el.style.transform = `translate(${x}px,${y}px)`; el.style.opacity = o; el.lastChild.style.transform = `translate(-32%,-6%) rotate(-12deg) scale(${s})`; el.dataset.p = p; const q = want.at ? want.at() : a; if (q) say2(want.h, q.x, q.r ? q.r.top - 16 : q.y - 60);
  }
  const point = w => { if (!want || want.k !== w.k) t0 = performance.now(); want = w; if (!raf) raf = requestAnimationFrame(frame); };
  const line = i => `<b><em>NEW</em>${WHAT[i][1]}</b>${WHAT[i][2]}`;
  function unlock(i, quiet) { // 새 단추가 튀어나오며 등장한다
    step = i; document.body.dataset.co = i; store('coachAt', i); hide(); if (quiet || i > 4) return; const e = $(WHAT[i][0]); if (!e) return; e.classList.remove('coN'); void e.offsetWidth; e.classList.add('coN'); setTimeout(() => e.classList.remove('coN'), 900); Snd.level(3); buzz(20); setTimeout(() => { const m = on && mid2(e); if (m) FM.pop(m.x, m.y, 190, '#ffe14d'); }, 160); wait = i === 3 ? 5 : 7;
    point({ k: i, h: line(i), a: () => mid2(e), at: () => mid2(e), b: i === 3 ? () => { const c = G.cars.find(c => c.bad && !c.dead && c.s > 60 && c.s < LEN - 120), r = cv.getBoundingClientRect(); if (!c) return null; const q = pos(c.s, c.off), p = World.project(q.x, q.y, 0); return { x: p.x + r.left, y: p.y + r.top }; } : null });
  }
  function begin(fresh0) {
    end(); on = fresh0 ? first() : !load('coach') && load('coachAt') !== null && load('coachAt') !== undefined && !G.daily && G.wave < 5; if (!fresh0 && G.daily) return; if (!on) { if (fresh0 && load('coachAt') !== null && load('coachAt') !== undefined) store('coach', 1); return; }
    if (!el) build(); held = 0; tap0 = 0; unlock(fresh0 ? 0 : Math.min(4, G.wave), true); if (fresh0) store('coachAt', 0); $('toast').hidden = true;
  }
  function end() { on = false; hide(); if (raf) cancelAnimationFrame(raf); raf = 0; delete document.body.dataset.co; }
  function finish() { end(); store('coach', 1); const L = ['dps', 'squad', 'dkB', 'spdB']; L.forEach((id, i) => setTimeout(() => { const e = $(id); if (e) { e.classList.add('coN'); Snd.pop(i); setTimeout(() => e.classList.remove('coN'), 900); } }, i * 170)); toast(KE('이제 다 열렸다! 여기부터는 네 방식대로', 'Everything is unlocked. Play it your way!'), 3600); later(3.5, () => ticket(1)); }
  function tick(dt) {
    if (!on) return; const w = G.wave, n = G.units.filter(Boolean).length; G.skT = step < 3 ? 0 : G.skT; if (step < 4) G.rage = Math.min(G.rage || 0, step < 3 ? 40 : 70);
    if (step === 0) {
      const placed = n > 1; if (!placed) held += dt; document.body.classList.toggle('coP', !placed); if (!placed && G.hand.length) point({ k: 'c', h: `<b>${KE('카드를 빈자리로 끌어 놓자', 'Drag a card to an empty spot')}</b>${KE('무기가 소환된다', 'It becomes a weapon')}`, a: () => { const b = $('hand').children[Math.floor(G.hand.length / 2)]; return b && mid2(b); }, b: cell, at: () => { const c = cell(); return c && { x: c.x, y: c.y - 20 }; } }); else if (want) hide();
      if (w >= 1 && G.cars.some(c => c.bad && !c.dead && c.s > 120)) { tap0 = G.ammo; document.body.classList.remove('coP'); unlock(1); } return;
    }
    if (want && (wait -= dt) <= 0) hide(); if (want && want.k === 1 && load('tapped')) hide(); if (want && want.k === 2 && G.packs > 0) hide(); if (want && want.k === 3 && G.cd > 0) hide(); if (want && want.k === 4 && G.cars.length && !(wait > 0)) hide();
    if (step === 1 && w >= 1 && G.cleared && G.waveT < 90) { if ((idle += dt) > 2.2) { idle = 0; unlock(2); } } else if (step === 2 && w >= 2 && !G.cleared && G.cars.some(c => c.bad && !c.dead && c.s > 200)) unlock(3); else if (step === 3 && w >= 3 && !G.cleared && G.cars.some(c => c.bad && !c.dead && c.s > 160)) unlock(4); else if (step === 4 && (w >= 4 && G.cleared || w > 4)) finish();
  }
  return { first, begin, end, tick, get hold() { return on && step === 0 && G.wave === 0 && held < 40 && G.units.filter(Boolean).length < 2; }, get on() { return on; }, get tap() { return on && step === 1 && !!want; }, get step() { return step; } };
})();
