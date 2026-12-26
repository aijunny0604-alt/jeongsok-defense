'use strict';
/* 맵 진행: 맵마다 목표 구간이 있고, 그 끝에서 최종 보스가 나온다. 보스를 부수면 별과 코인을 받고 다음 맵이 열린다.
   G.won 이 판에서 이 맵을 깼다, G.finI 부순 보스 수(둘이 차례로 나오는 맵이 있다), G.finN 보스를 놓친 횟수, G.finW 지금 보스를 놓친 횟수(다음 구간에 조금 지친 채 다시 온다), G.banked 이미 금고에 넣은 코인 */
const Stage = (() => {
  const PLAN = { san: [10, 0, 300, 45, 2.2], sea: [10, 1, 400, 45, 16], bridge: [11, [0, 1], 450, 60, 34], city: [12, 2, 500, 45, 48], canyon: [12, [2, 0], 600, 65, 72], snow: [13, 3, 700, 45, 105], spiral: [14, [3, 2], 900, 65, 150], home: [15, 4, 1500, 70, 210] }; // [목표 구간, 보스 번호 또는 차례로 나올 목록, 첫 클리어 코인, 별 시간(초), 체력 배율]
  const GOOD = { san: '산길 1차로가 비었다. 추월이 다시 추월다워졌다', sea: '해변까지 막힘없이. 휴가가 두 시간 길어졌다', city: '퇴근길이 뚫렸다. 저녁이 있는 도시가 됐다', snow: '눈길에서도 서로 비켜 준다. 모두 무사히 넘었다', home: '전국 1차로 개통. 고향 가는 길이 짧아졌다' };
  for (const m of MAPS) { [m.goal, m.fin, m.prize, m.par = 45, m.hard = 1] = PLAN[m.key] || m.stage || [12, 0, 400]; m.fin = [].concat(m.fin); }
  const OLD = ['san', 'sea', 'city', 'snow', 'home']; // 맵이 다섯이던 때의 차례. 그때 이미 열려 있던 맵은 계속 열어 둔다
  function migrate() { if (load('mapver') === 2) return; const s = load('stars') || {}; store('mapopen', OLD.filter((k, i) => i && s[OLD[i - 1]] > 0)); store('mapver', 2); } // 켤 때 한 번(ui.js 의 go)
  const stars = () => load('stars') || {}, of = k => stars()[k] || 0, prev = m => MAPS[MAPS.indexOf(m) - 1], open = m => !prev(m) || of(m.key) > 0 || of(prev(m).key) > 0 || (load('mapopen') || []).includes(m.key), next = () => MAPS[MAPS.indexOf(MAP) + 1], any = () => Object.keys(stars()).length > 0;
  const due = w => !G.demo && !G.won && w >= MAP.goal, cur = () => Math.min(G.finI | 0, MAP.fin.length - 1), fin = () => MAP.fin[cur()], duo = () => MAP.fin.length > 1, boss = () => BOSSES[fin()].name, tired = () => Math.pow(.72, G.finW ?? (G.finN || 0)) * (cur() < MAP.fin.length - 1 ? .6 : 1) * (MAP.bhp || 1) * (MAP.fin.length > 1 ? 1.15 : 1.4), tag = () => duo() ? { t: cur() < MAP.fin.length - 1 ? '첫 번째 보스 등장' : '마지막 보스 등장', n: ' ' + (cur() + 1) + '/' + MAP.fin.length } : null;
  let el, id = 0, got = 0; const S = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9z"/></svg>';
  window.onBossDead = i => { // 보스가 사라지면 남은 정속충도 줄줄이 터진다
    if (G.demo || G.won || i !== fin() || G.wave < MAP.goal) return; const g = G; G.finI = (G.finI | 0) + 1; G.finW = 0;
    if (G.finI < MAP.fin.length) { G.queue.unshift('final' + fin()); G.spT = 3.6; G.waveT = Math.max(G.waveT, 50); later(1.7, () => { if (G !== g || G.won || G.mode === 'over') return; banner('하나 더 온다!', boss(), '#ff8a4a', 2.2); Snd.siren(1); }); return; } // 줄에 넣어 두면 그동안 구간이 끝나지 않는다
    G.finD = G.t - (G.finT || 0); G.won = 1; G.show = 1; G.life = Math.max(1, G.life); G.queue = []; G.bossQ = []; G.waveT = Math.max(G.waveT, 6);
    bads().filter(c => !c.bk).forEach((c, n) => later(.7 + n * .09, () => { if (G === g && !c.dead) hurt(c, 1e15, 1); })); mid();
  };
  window.onBossFled = i => { if (G.demo || G.won || i !== fin()) return; G.finW = (G.finW ?? (G.finN || 0)) + 1; G.finN = (G.finN || 0) + 1; if (G.life > 0) later(1.2, () => banner('놓쳤다!', '다음 구간에 지친 채 다시 온다', '#ff8a4a', 2.4)); };
  function build() {
    el = document.createElement('div'); el.className = 'modal'; el.id = 'win'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '맵 클리어');
    el.innerHTML = `<div><p id="wMap"></p><h2>1차로 개통!</h2><div id="wStar">${S + S + S}</div><p id="wHint"></p><p id="wGood"></p><div id="wNum"></div><div id="wCoin"><span>금고에 들어온 코인<em id="wRest" hidden></em></span><b>0</b></div><div id="wBtn"><button class="go" id="wNext"></button><button class="alt" id="wAd">광고 보고 코인 2배</button><button class="alt" id="wOn">이 맵 끝없이 달리기</button></div></div>`;
    document.body.append(el); $('wNext').onclick = () => leave(); $('wOn').onclick = stay; $('wAd').onclick = ad;
  }
  function count(from, to, d = 900) { const me = id, e = el.querySelector('#wCoin b'), t0 = performance.now(); let k0 = -1; const f = () => { if (me !== id) return; const k = Math.min(1, (performance.now() - t0) / (reduce ? 1 : d)), q = 1 - Math.pow(1 - k, 3); e.textContent = '+' + Math.round(from + (to - from) * q).toLocaleString(); const n = Math.floor(k * 12); if (n !== k0) { k0 = n; Snd.coin(); } if (k < 1) requestAnimationFrame(f); else { pop$(e, 'pop'); buzz(20); } }; f(); }
  function show() { // 별이 하나씩 박히고 코인이 쏟아진다. 뒤에서는 뚫린 도로가 계속 달린다
    if (!el) build(); const me = ++id, first = !of(MAP.key), fast = G.finD <= MAP.par && !G.finN, neat = (G.low1 ?? 100) >= 40, n = 1 + fast + neat, up = Math.max(0, n - of(MAP.key)), nx = next(); G.show = 0; G.mode = 'win'; Hand.drop(); $('toast').hidden = true; G.rep = G.banner = null;
    const s = stars(); s[MAP.key] = Math.max(of(MAP.key), n); store('stars', s); best.wave = Math.max(best.wave, G.wave); store('best', best); Maps.record(G.wave); if (first && nx) Maps.choose(nx.key);
    const run = Vault.bank(G), gr = Grow.pay(G, true); got = Math.round((run + (first ? MAP.prize : Math.round(MAP.prize * .2))) * (1 + (G.tier | 0) * .15)) + up * 50; Vault.addCoin(got - run); const r = packRun(); r.wave = G.wave; r.show = 0; keep(r); G.snap = r; G.sp = 0;
    $('wMap').textContent = MAP.name + (G.tier ? ' · ' + Grow.tierN(G.tier) + ' 클리어' : first ? ' 첫 클리어' : ' 클리어'); Grow.show('wGrow', $('wNum'), gr); $('wGood').textContent = MAP.good || GOOD[MAP.key] || '1차로가 비었다. 추월이 다시 추월다워졌다'; Goal.put('wGoal', $('wCoin'), 1, G.kills); $('wHint').hidden = n > 2; $('wHint').textContent = '남은 별 : ' + [!neat && '교통 흐름 40% 위로 지키기', !fast && `${duo() ? '보스 둘을' : '보스를'} ${MAP.par}초 안에 부수기`].filter(Boolean).join(' · '); $('wNum').innerHTML = `<div><span>막혔을 때</span><b>${Math.round(G.flowMin)}<i>km/h</i></b></div><div><span>뚫은 뒤</span><b class="g">${Math.round(G.flowMax || G.flow)}<i>km/h</i></b></div><div><span>풀려난 차</span><b class="g">${G.freed}<i>대</i></b></div>`;
    $('wRest').hidden = !G.rest; $('wRest').textContent = '남은 코인에서 +' + (G.rest | 0); $('wNext').textContent = nx && !of(nx.key) ? '다음 : ' + nx.name : '다음 도전 고르기'; $('wAd').hidden = !Native.hasAd; $('wAd').disabled = false; $('wAd').textContent = '광고 보고 코인 2배'; el.querySelector('#wCoin b').textContent = '+0';
    const L = [...$('wStar').children]; L.forEach(q => q.classList.remove('on')); modal('win'); el.scrollTop = 0; Snd.clear(); $('wNext').focus({ preventScroll: true });
    for (let i = 0; i < n; i++) setTimeout(() => { if (me !== id) return; L[i].classList.add('on'); Snd.slap(); Snd.combo(5 + i * 4); buzz(25 + i * 20); const q = L[i].getBoundingClientRect(); FM.pop(q.left + q.width / 2, q.top + q.height / 2, 260 + i * 60, '#ffb52e'); Coin.spark(q.left + q.width / 2, q.top + q.height / 2, 16 + i * 10, ['#ffd21f', '#fff3b8', '#ff9d1c'], 380, 8, 380, .7); }, 420 + i * 380);
    setTimeout(() => me === id && count(0, got), 520 + n * 380);
  }
  async function ad() { const me = id, g = G, e = $('wAd'), n = got; if (g.winAd) return; g.winAd = true; e.disabled = true; let ok = false; try { ok = await Native.ad('double'); } catch (x) { /* 광고 실패 */ } if (!ok) { g.winAd = false; if (me === id) { e.disabled = false; e.textContent = '광고가 없다. 다시 시도'; } return; } Vault.addCoin(n); if (me !== id) return; e.hidden = true; count(n, n * 2); }
  function leave() { if (G.mode !== 'win') return; id++; endRun(); Snd.click(); const n = next(); if (n && !of(n.key)) { Maps.choose(n.key); begin(); } else { startDemo(); Maps.open(); } }
  function stay() { if (G.mode !== 'win') return; id++; Snd.click(); G.mode = 'play'; G.waveT = 1.2; modal(''); toast('이제 끝이 없다. 어디까지 버틸까', 2600); ui(); }
  return { PLAN, migrate, stars, of, open, prev, next, any, due, boss, fin, duo, more: () => duo() && !G.demo && !G.won && G.wave >= MAP.goal, tag, tired, show, leave, stay };
})();
