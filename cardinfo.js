'use strict';
/* 카드 설명 띠: 손패에서 카드를 누르면 아래 단추 줄 자리에만 얇게 뜬다. 손패도 도로도 가리지 않는다. 자세한 그림과 설명은 돋보기로 크게 본다 */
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
  function draw() { // 0.1초마다 불리지만 내용이 바뀔 때만 다시 만든다
    const c = hold.c, show = !!c && !hold.drag && G.mode === 'play'; if (box.hidden === show) { box.hidden = !show; if (!show) key = ''; } if (!show) return;
    const L = G.units.filter(Boolean), k = hold.i + ck(c) + '|' + L.map(u => u.id + u.lv).join() + '|' + P('multi') + P('dmg') + P('spd'); if (k === key) return; const fresh = key.split('|')[0] !== k.split('|')[0]; key = k;
    const u = U[c.id], T = TIERS[u.t], h = c.holo | 0, q = squadOf(c.id), S = SQUAD[q], now = squadCount(L)[q], n = squadCount([...L, c])[q], s = CardStat.of({ id: c.id, holo: h, lv: 1 }, SQB(n)), b0 = u.dmg * (u.n || 1) * FIN[h].x, more = (a, b, f) => a > b * 1.004 ? f(a - b) : '', // 카드에 찍힌 값 그대로 크게, 지금 붙은 보너스는 이름 옆에 +로
      pc = v => Math.round(SQB(v) * 100) + '%';
    const same = L.filter(o => o.id === c.id).sort((a, b) => b.lv - a.lv), m = same.find(o => o.lv < LMAX), tip = m ? KE(`합치면 Lv.${m.lv + 1}`, `→ Lv.${m.lv + 1}`) : same.length ? KE('이미 최대 레벨', 'Already max level') : '';
    const sq = SQB(n) ? `${S.name}${tip ? '' : ' ' + KE(n + '종', 'x' + n)} +${pc(n)}` : tip ? S.name : KE(`2종이면 +${pc(2)}`, `2 types: +${pc(2)}`);
    box.style.setProperty('--c', T.col); box.style.setProperty('--q', S.col);
    const st = (k, v, up) => `<span>${k} <b>${v}</b>${up ? `<em>+${up}</em>` : ''}</span>`;
    box.innerHTML = `<button class="ciA" aria-label="${KE(`${finName(c)} 크게 보기`, `View ${finName(c)}`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="M14.500 14.500L21 21M10 7.500v5M7.500 10h5"/></svg></button><div class="ciT"><p><b class="ciN">${u.name}</b><i class="${tip ? 'm' : 'q'}">${tip || sq}</i></p><p class="ciR">${st(KE('공격', 'ATK'), CardStat.base(c), more(s.atk, b0, CardStat.num))}${reachTag(c.id)}${roleTag(c.id)}</p></div><button class="ciC" aria-label="${KE(`카드를 코인 ${cashV(c)}으로 바꾸기`, `Trade card for ${cashV(c)} coins`)}"><small>${KE('팔기', 'Sell')}</small>+${cashV(c)}</button>`;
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

/* 전투 중 비닐팩: 상점과 같은 부푼 봉지(PackKit)를 작은 화면에 그린다. 손으로 쥐듯 눌러 바스락(긴장) → 윗띠가 말리며 뜯김 → 바람이 빠져 홀쭉해지며 떨어짐(이완).
   시각은 play(초)로만 정해진다. 3D 무대를 다른 화면이 쓰고 있거나 실패하면 null을 돌려주고 납작한 그림이 대신 나온다 */
const Pouch = (() => {
  const E = (t, a, b) => clamp((t - a) / (b - a), 0, 1), S = k => k * k * (3 - 2 * k), RIP = .98; let s = null;
  function open(host, hot, from, done) {
    if (s) s.close(); if (Stage3D.cur || !window.PackKit && typeof PackKit === 'undefined') return null; try {
      const K = PackKit.get(), T = new THREE.Group(), st = new THREE.Group(), add = (g, m, p) => { const e = new THREE.Mesh(g, m); e.frustumCulled = false; p.add(e); return e; }; let k0 = -1, off = null, me; PackKit.peel(0, 1);
      const show = t => { // 긴장: 날아와 멈칫, 두 손으로 쥐어짜듯 눌린다 / 뜯김 / 이완
        const fly = S(E(t, 0, .3)), sq = S(E(t, .34, .6)) * (1 - S(E(t, .66, .8))), cut = Math.pow(E(t, .66, RIP), 1.35), a = E(t, RIP, RIP + .6), sh = t < RIP && t > .4 ? Math.sin(t * 74) * .018 * (.4 + sq + cut) : 0;
        T.position.set(from.x * (1 - fly), from.y * (1 - fly) + Math.sin(fly * Math.PI) * .7 - 7.5 * a * a * a - .25 * S(E(a, 0, .3)), 0); T.scale.set((.32 + .68 * fly) * (1 - .055 * sq), (.32 + .68 * fly) * (1 + .035 * sq), (.32 + .68 * fly) * (1 + .5 * sq - .62 * S(E(a, 0, .5)))); // 누르면 볼록, 뜯기면 홀쭉
        T.rotation.set(-.1 + .3 * cut - .55 * a, (1 - fly) * -4.2 + Math.sin(t * 5.2) * .2 * fly * (1 - cut) - .22 * cut, .05 - .09 * cut + sh + a * a * .5);
        if (cut !== k0) { k0 = cut; PackKit.peel(cut, 1); }
        if (a && !off) { me.group.attach(st); off = [st.position.clone(), st.rotation.clone()]; } if (off) { const q = E(t, RIP, RIP + .42), [p, o] = off, w = 1 - Math.pow(q, 5); st.position.set(p.x + 4.2 * q, p.y + 1.5 * q - 3.4 * q * q, p.z + 1.2 * q); st.rotation.set(o.x + q * .7, o.y - q * .5, o.z - q * 1.15); st.scale.setScalar(Math.max(.001, w)); st.visible = q < 1; /* 손으로 휙 잡아 뺀 띠: 말리지 않고 납작한 채 옆으로 빠진다 */ }
        me.lift = cut; };
      me = s = Stage3D.open(host, { fov: 24, update: (dt, t) => { if (me.hold === undefined) show(t); if (t > RIP + .8) { me.close(); if (s === me) s = null; done && done(); } } }); me.show = show; me.key.intensity = 1.15; me.base.set(0, 0, 21); T.add(st); me.group.add(T);
      const f = K.foil; f.map = f.emissiveMap = PackKit.wrap(hot); f.metalness = hot ? .6 : .38; f.roughness = .24; f.normalScale.set(1.35, 1.35); f.color.set('#ffffff'); f.envMapIntensity = 1.05; f.clearcoat = .8; f.clearcoatRoughness = .14; K.inner.emissive.set('#000'); // 얇은 비닐: 매끈한 겉막과 깊은 주름
      add(K.body, f, T); add(K.body, K.inner, T); add(K.strip, f, st); add(K.strip, K.inner, st); show(0); return me;
    } catch (x) { console.warn(x); if (s) s.close(); s = null; return null; }
  }
  return { open, RIP, close() { if (s) s.close(); s = null; }, get cur() { return s; } };
})();

/* 전투 중 카드 받기: 화면을 옮기지 않는다. 단추 위에서 팩이 움츠렸다(긴장) 뜯기고, 카드가 부채로 펴져 뒤집힌 뒤 손패로 쏙 들어간다(이완). 싸움은 뒤에서 계속된다.
   Deal.pack(카드들) 카드팩, Deal.gift(카드) 깜짝 카드. 진행 중에 또 부르면 앞의 것은 바로 손패로 들어간다 */
const Deal = (() => {
  const box = document.createElement('div'); box.id = 'deal'; box.hidden = true; box.setAttribute('aria-hidden', 'true'); document.body.append(box); let L = [], T = [], g = null, n = 0; const Q = [];
  const at = (s, f) => { const id = ++n, me = g; T.push(setTimeout(() => { if (me === g && G === g) f(); }, s * 1000 / (reduce ? 1.6 : 1))); return id; };
  function land() { const c = L.shift(); if (!c) return; toHand({ id: c.id, holo: c.holo | 0 }); Snd.slide(.8); Snd.pop(G.hand.length); Hand.draw(); ui(); }
  function clear() { Pouch.close(); T.forEach(clearTimeout); T = []; box.hidden = true; box.innerHTML = ''; }
  function finish() { clear(); if (G === g) while (L.length) land(); L = []; g = null; }
  function open(cards, pack) {
    if (g) finish(); g = G; L = cards.slice(); const H = $('hand').getBoundingClientRect(), P = $('pack').getBoundingClientRect(), side = H.height > H.width, W = Math.min(82, (innerWidth - 40) / 5), h = W * 302 / 216, cx = side ? innerWidth / 2 : H.left + H.width / 2, cy = side ? innerHeight / 2 : Math.max(120, H.top - h / 2 - 22), step = Math.min(W + 6, (innerWidth - 30 - W * 1.16) / 4), K = W / 216;
    box.hidden = false; box.innerHTML = (pack ? `<div class="fp${cards.some(c => U[c.id].t > 2) ? ' gold' : ''}" style="left:${cx}px;top:${cy}px;--im:url(${Cards.pack(cards.some(c => U[c.id].t > 2)).url});--c:${TIERS[Math.max(...cards.map(c => U[c.id].t))].col}"><i class="ly"></i><i class="lo"></i><i class="up"></i><i class="cutl"></i>${Array.from({ length: 22 }, (_, i) => { const a = -Math.PI * (i / 21) + rnd(-.2, .2), v = rnd(90, 230); return `<s style="--a:${Math.cos(a) * v}px;--b:${Math.sin(a) * v * .8}px;--z:${rnd(-900, 900)}deg;--w:${rnd(5, 13)}px;--d:${rnd(.5, .95)}s"></s>`; }).join('')}</div>` : '') + cards.map((c, i) => { const t = U[c.id].t; return `<div class="dc t${t}" style="left:${cx}px;top:${cy}px;width:${W}px;height:${h}px;--x:${(i - (cards.length - 1) / 2) * step}px;--r:${(i - (cards.length - 1) / 2) * 4}deg;--y:${Math.abs(i - (cards.length - 1) / 2) ** 2 * 3}px;--k:${K};--c:${TIERS[t].col}"><div class="dq"><i class="db" style="background-image:url(${Cards.back().url})"></i><div class="df">${face(c, c.fresh ? '<em>NEW</em>' : '')}</div></div><b>${(c.holo ? FIN[c.holo].name + ' ' : '') + TIERS[t].name}</b></div>`; }).join('');
    const E = [...box.querySelectorAll('.dc')], e = box.querySelector('.fp'); let t = .02;
    if (e) { const vh = 460, v = document.createElement('div'); v.className = 'vp'; v.style.cssText = `left:${cx - 180}px;top:${cy - vh / 2 - 26}px;width:360px;height:${vh}px`; box.insertBefore(v, e.nextSibling); const pu = vh / (2 * 21 * Math.tan(12 * Math.PI / 180)); // 1단위 = pu픽셀
      if (Pouch.open(v, cards.some(c => U[c.id].t > 2), { x: clamp((P.left + P.width / 2 - cx) / pu, -5, 5), y: clamp(-(P.top + P.height / 2 - cy) / pu, -6, 6) })) e.classList.add('v3'); else v.remove(); e.style.setProperty('--fx', P.left + P.width / 2 - cx + 'px'); e.style.setProperty('--fy', P.top + P.height / 2 - cy + 'px'); e.classList.add('pkgo'); Snd.vinyl(.7); buzz(8); at(.34, () => { Snd.vinyl(); buzz([6, 30, 6]); }); at(.62, () => { Snd.tear(); buzz([8, 24, 8, 20, 8, 16, 10]); }); if (e.classList.contains('gold')) at(.42, () => Snd.charge()); at(.96, () => { e.classList.add('rip'); Snd.slap(); Snd.pop(); buzz([25, 20, 50]); }); t = 1.12; } else Snd.latch();
    if (E.length > 1) at(t, () => Snd.riffle()); E.forEach((c, i) => at(t + i * .05, () => c.classList.add('fan'))); t += .28 + E.length * .05;
    cards.forEach((c, i) => { const q = U[c.id].t; if (q > 2) { at(t, () => { E[i].classList.add('hot'); Snd.charge(); }); t += .5; } at(t, () => { E[i].classList.add('up'); Snd.flip(); if (q > 1) Snd.summon(q); if (c.holo) Snd.clear(); buzz(q > 2 ? [20, 30, 60] : 6); }); t += q > 2 ? .4 : .13; });
    t += pack ? .75 : .8; E.forEach((c, i) => at(t + i * .07, () => { const r = $('hand').getBoundingClientRect(), k = c.getBoundingClientRect(); c.style.setProperty('--tx', r.left + r.width / 2 - (k.left + k.width / 2) + 'px'); c.style.setProperty('--ty', r.top + r.height / 2 - (k.top + k.height / 2) + 'px'); c.classList.add('in'); at(.24, land); }));
    at(t + E.length * .07 + .4, () => { while (L.length) land(); clear(); g = null; if (pack && !load('taught')) toast(KE('카드를 도로 옆 빈자리로 끌어 소환하자', 'Drag a card to an empty spot by the road'), 4000); if (Q.length) open(Q.splice(0, 5)); });
  }
  return { pack: c => open(c, 1), gift(c) { if (g && G === g) { Q.push(c); return; } Q.length = 0; open([c]); }, finish, get busy() { return !!g && G === g; }, get left() { return g && G === g ? L.length : 0; } };
})();
