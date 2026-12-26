/* =====================================================================
   1차선 정속충 박살내기
   1) 도로와 상수  2) 상태  3) 운전자 AI  4) 웨이브  5) 전투  6) 이펙트·카메라  7) 그리기  8) 화면 조작
   ===================================================================== */
const W = 540, H = 560;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const $ = id => document.getElementById(id);
const FONT = '"Black Han Sans","Noto Sans KR",sans-serif';

/* ---------- 1) 상수. 도로 좌표 pos(s, off)와 LEN은 world.js에 있다. off 0 = 1차로(왼쪽), 30 = 2차로, 60 = 3차로 ---------- */
const LANE = 30, IN = -240; // IN: 진입 지점. LEN·OUT·CELLS·STAGE는 지금 맵(world.js의 Plan)을 따라 바뀐다
const mod = (v, m) => ((v % m) + m) % m;

const BAL = { hp: 120, g: 1.32, l: .2, boss: 12, lm: 1.5, pk: .7, tail: 1.05, dr: .9, db: .15, db0: 1, dc: 4, rec: 1.7, heal: 8 }; // 난이도: 기본 체력, 구간당 배율, 선형 증가, 보스 배율, 무기 레벨당 피해 배율
const BAD = {
  sedan: { kind: 'sedan', n: KE('크루즈 80 고정맨', 'Cruise-at-80 Guy'), d: KE('앞이 텅 비어도 80을 지킨다', 'Empty road ahead, still doing 80'), col: '#d8433b', hp: 1, v: 60, w: 1, k: 10, say: [KE('규정속도인데요?', 'This IS the speed limit!'), KE('크루즈 걸어놨는데', `I'm on cruise control`), KE('1차로가 편해요', 'The fast lane is comfy')] },
  compact: { kind: 'compact', n: KE('초보 방패', 'New Driver Shield'), d: KE('초보니까 1차로에서 천천히', 'New driver, so slow in the fast lane'), col: '#ffb3c7', hp: .7, v: 66, w: 1, k: 7, say: [KE('초보인데 어쩌라고', `I'm new, deal with it`), KE('차선 변경 무서워요', 'Changing lanes is scary')] },
  truck: { kind: 'truck', n: KE('1차로 화물차', 'Fast Lane Truck'), d: KE('느린데 꼭 1차로를 탄다', 'Slow, but loves the fast lane'), col: '#2c6fbb', hp: 2.7, v: 44, w: 2, k: 7, say: [KE('나도 바빠', `I'm busy too`), KE('짐 실었으니 이해해', `I've got cargo, be nice`), KE('화물차는 1차로 못 가?', `Trucks can't use the fast lane?`)] },
  block: { kind: 'sedan', n: KE('양보 거부러', `Won't Let You Pass`), d: KE('추월하면 속도를 올린다', 'Speeds up when you overtake'), col: '#7d2ea8', hp: 1.4, v: 58, w: 3, k: 6, say: [KE('어딜 추월해', `You're not passing me`), KE('못 지나가', 'No way through'), KE('양보는 없다', `I don't yield`)] },
  van: { kind: 'van', n: KE('느긋한 승합차', 'Chill Minivan'), d: KE('뒤에 열 대가 있어도 모른다', 'Ten cars behind, zero clue'), col: '#e8a33a', hp: 1.6, v: 54, w: 3, k: 6, say: [KE('뒤에 차 있었어?', 'There were cars behind me?'), KE('알아서 비켜 가겠지', `They'll find a way around`)] },
  bus: { kind: 'bus', n: KE('1차로 관광버스', 'Fast Lane Tour Bus'), d: KE('노래 틀고 1차로 정속 주행', 'Party on board, crawling in the fast lane'), col: '#d9447f', hp: 2.6, v: 52, w: 4, k: 6, say: [KE('승객 태웠잖아', 'I have passengers!'), KE('관광 중입니다', `We're sightseeing`), KE('버스가 먼저지', 'Buses go first')] },
  brake: { kind: 'suv', n: KE('이유 없는 브레이크', 'Random Braker'), d: KE('아무 일 없는데 밟는다', 'Brakes for absolutely nothing'), col: '#4c8c4a', hp: 1.6, v: 62, w: 5, k: 6, say: [KE('그냥 밟아봤어', 'Just felt like braking'), KE('뒤차가 붙길래', 'You were too close')] },
  camper: { kind: 'camper', n: KE('캠핑카', 'Camper Van'), d: KE('풍경 보러 1차로에 나왔다', 'In the fast lane for the view'), col: '#e9dfc6', hp: 2.2, v: 48, w: 6, k: 5, say: [KE('경치 좋다~', 'What a view~'), KE('급하면 어제 오지', `In a hurry? Should've left yesterday`)] },
  race: { kind: 'truck', n: KE('화물차 추월쇼', 'Truck Drag Race'), d: KE('나란히 1·2차로 봉쇄', 'Side by side, blocking both lanes'), col: '#c9502c', hp: 2.3, v: 47, w: 7, k: 5, say: [KE('거의 다 추월했어', 'Almost past him'), KE('5분이면 돼', 'Just five more minutes')] },
  kick: { kind: 'kick', pm: 1, n: KE('킥라니', 'Scooter Menace'), d: KE('차로 무시, 역주행까지', 'Ignores lanes, even wrong-way'), col: '#19b38a', hp: .5, v: 52, w: 2, k: 8, say: [KE('어? 고속도로였어?', 'Wait, this is a highway?'), KE('내비가 이리 가래요', 'GPS said go this way'), KE('둘이 타면 반값~', 'Two riders, half price~')] },
  gold: { kind: 'truck', n: KE('보물 트럭', 'Treasure Truck'), d: KE('부수면 보물상자가 나온다', 'Smash it for a treasure chest'), col: '#ffc62b', hp: 2.4, v: 56, w: 999, k: 0, say: [KE('내 금은 못 준다', `You can't have my gold`), KE('1차로가 제일 안전해', 'The fast lane is safest')] },
  bike: { kind: 'bike', pm: 1, n: KE('자라니', 'Bike Menace'), d: KE('아무 차로나 자전거로 횡단', 'Crosses any lane on a bicycle'), col: '#f0c419', hp: .8, v: 40, w: 3, k: 6, say: [KE('자전거도 차다!', 'A bike is a vehicle!'), KE('평속 유지 중', 'Keeping my pace'), KE('비켜요 지나갑니다', 'Coming through!')] }
};
const BOSS = [
  { kind: 'cruise', n: KE('크루즈 고정 대마왕', 'Cruise Control Overlord'), col: '#c22f2f', v: 40, say: [KE('80이면 충분해', '80 is plenty'), KE('난 잘못 없어', 'I did nothing wrong')] },
  { kind: 'tour', n: KE('1차로 관광버스 군단장', 'Tour Bus Commander'), col: '#b0367c', v: 36, say: [KE('한 곡 더!', 'One more song!'), KE('비켜 갈 생각 없다', 'Not moving over')] },
  { kind: 'judge', n: KE('규정속도 재판관', 'Speed Limit Judge'), col: '#3f4e9c', v: 42, say: [KE('내 속도가 곧 기준이다', 'My speed is the law'), KE('너희가 과속이야', `You're all speeding`)] },
  { kind: 'ghost', n: KE('1차로 지박령', 'Fast Lane Ghost'), col: '#5d7a7a', v: 30, say: [KE('여긴 내 자리야', 'This is my spot'), KE('30년째 1차로', '30 years in the fast lane')] },
  { kind: 'king', n: KE('정속대마왕', 'Lane Hog King'), col: '#7a1f1f', v: 34, say: [KE('1차로는 내 것이다', 'The fast lane is mine'), KE('전 국민 정속!', 'Everyone, slow down!')] }
];
const PERKS = [
  { id: 'multi', n: KE('탄두 추가', 'Extra Warhead'), d: KE('모든 유도탄·드론이 1발씩 더 나간다', 'All missiles and drones fire 1 more'), max: 4 },
  { id: 'aoe', n: KE('대폭발', 'Big Bang'), d: KE('폭발 반경 30% 증가', 'Blast radius +30%'), max: 4 },
  { id: 'dmg', n: KE('참교육 강화', 'Justice Boost'), d: KE('모든 피해 30% 증가', 'All damage +30%'), max: 9 },
  { id: 'spd', n: KE('연사 개조', 'Rapid Fire Kit'), d: KE('공격 속도 22% 증가', 'Fire rate +22%'), max: 6 },
  { id: 'crit', n: KE('급소 타격', 'Weak Spot'), d: KE('치명타 확률 12%p 증가', 'Crit chance +12%'), max: 5 },
  { id: 'chain', n: KE('연료통 유폭', 'Fuel Tank Blast'), d: KE('부서진 차가 폭발해 옆 정속충까지 친다', 'Wrecks explode and hit nearby lane hogs'), max: 3 },
  { id: 'gold', n: KE('코인 보너스', 'Coin Bonus'), d: KE('얻는 코인 30% 증가', 'Earn 30% more coins'), max: 4 },
  { id: 'cheap', n: KE('예산 절감', 'Budget Cut'), d: KE('카드팩 값 15% 감소', 'Card packs cost 15% less'), max: 3 },
  { id: 'tap', n: KE('손가락 유도탄', 'Finger Missile'), d: KE('직접 쏘는 유도탄이 1발 늘고 더 강해진다', 'Your own missiles: +1 shot and stronger'), max: 3 },
  { id: 'luck', n: KE('금손', 'Golden Hands'), d: KE('카드팩에서 좋은 카드가 더 잘 나온다', 'Better cards from packs'), max: 5 },
  { id: 'rage', n: KE('국민 분노', 'Public Outrage'), d: KE('참교육이 50% 빨리 찬다', 'Justice charges 50% faster'), max: 3 },
  { id: 'cap', n: KE('길 트기', 'Clear the Way'), d: KE('교통 흐름을 30 회복한다', 'Restores 30 traffic flow'), max: 9 },
  { id: 'cool', n: KE('긴급 출동', 'Quick Response'), d: KE('싱크홀 대기시간 20% 감소', 'Sinkhole cooldown -20%'), max: 3 }
];

/* ---------- 2) 상태 ---------- */
let G, best = { wave: 0, kills: 0, total: 0, ...(() => { try { return JSON.parse(localStorage.getItem('jeongsok.v2.best')); } catch (e) { return null; } })() }, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hook = f => Object.assign([], { push: (...a) => a.forEach(f) }); // 고리와 광선은 쌓지 않고 바로 Fx로 넘긴다
const FX = { p: [], ring: hook(r => Fx.ring(r)), beam: hook(b => Fx.beam(b)), text: [], wreck: [], crush: [], decal: [], ent: [] };
const cam = { tr: 0, kx: 0, ky: 0, f: null, slow: 1, slowT: 0, stop: 0, flash: 0, flashC: '#fff', bars: 0, e: 0, hx: 0, hy: 0, lines: 0, nextC: 0 };
const heatN = 72, heatV = new Float32Array(heatN).fill(1);

function fresh(demo, map) { // map: 이어하기에 저장된 맵. 없으면 고른 맵
  for (const m of MAPS) if (m.p0) Object.assign(m, m.p0); Maps.apply(map); // 오늘의 도전이 바꿔 둔 목표를 되돌린다
  for (const k in FX) FX[k].length = 0; Fx.clear();
  heatV.fill(1); Object.assign(cam, { f: null, slowT: 0, stop: 0, tr: 0, bars: 0, flash: 0, e: 0, lines: 0, nextC: 4 });
  G = {
    demo, mode: 'play', t: 0, wave: 0, waveT: 2.5, queue: [], spT: 0, gold: 120, cars: [], map: MAP.key, units: Array(CELLS.length).fill(null), stage: 0, mis: [],
    dm: 0, dps: 0, pile: [], chests: [], ice: 0, boost: 0, sq: [0, 0, 0], sqb: [0, 0, 0], perk: {}, hand: [], cut: null, saved: 0, flowMax: 0, low: 110, kills: 0, freed: 0, cuts: 0, packs: 0, esc: 0, life: 100, pity: 0, tick: 0, inT: 0, combo: 0, comboT: 0, maxCombo: 0, rage: 0, fever: 0,
    ammo: 6, ammoT: 0, cd: 0, flow: 108, flowMin: 108, hist: [], histT: 0, aiT: 0, seen: {}, sel: -1, jam: 0, cleared: true, banner: null, tapT: 0
  };
  { const n = clamp(Math.round(44 * (LEN - IN) / 1940), 34, 58); for (let i = 0; i < n; i++) addCiv(i / n * (LEN - IN) + IN, i % 3); }
}
const P = id => G.perk[id] || 0;
const bads = () => G.cars.filter(c => c.bad);

function addCiv(s, lane) {
  const cargo = lane === 2 && Math.random() < .6, aggr = lane === 2 ? rnd(.3) : rnd();
  const kind = cargo ? 'cargo' : aggr > .72 ? 'sport' : 'civ', [len, w] = SIZE[kind];
  G.cars.push({
    kind, len, w, s, lane, off: lane * LANE, from: lane, v: 120, aggr, cargo, ph: rnd(9),
    col: cargo ? pick(['#5d7f63', '#7a8894', '#a08b5b']) : aggr > .72 ? pick(['#f0c419', '#1fa3a3', '#ff7f32']) : pick(['#f4f6f5', '#c9d1d4', '#8fa9bd', '#5b6d7a', '#e6e2d6']),
    v0: cargo ? rnd(98, 116) : 158 + aggr * 62, T: .55 - aggr * .3, acc: 95 + aggr * 70, lc: rnd(1), stuck: 0, boost: 0, brk: 0, say: null
  });
}
function addBad(type, o = {}) {
  const b = o.boss || BAD[type], [len, w] = SIZE[b.kind], wv = G.wave;
  const hp = BAL.hp * Math.pow(BAL.g, wv - 1) * (1 + wv * BAL.l) * Math.pow(BAL.tail, Math.max(0, wv - 18)) * (o.boss ? BAL.boss : b.hp) * (MAP.hp || 1) * (G.demo ? 1 : Grow.hard()) * Grow.hp();
  const c = {
    bad: true, type, boss: !!o.boss, name: b.n, kind: b.kind, col: b.col, len, w, s: o.s ?? IN, lane: o.lane || 0, off: o.off ?? (o.lane || 0) * LANE, from: o.lane || 0,
    v: b.v + 30, v0: b.v * (MAP.slow || 1) * (Grow.has('fast') ? 1.18 : 1) * rnd(.94, 1.06), base: b.v, T: .35, acc: 70, hp: hp * (G.rush ? G.rush.hp : 1), max: hp * (G.rush ? G.rush.hp : 1), flash: 0, mark: 0, burn: 0, burnD: 0, say: null, block: 0, brkT: rnd(2, 5), brk: 0, lc: 99, ph: rnd(9), sayT: rnd(1, 6), says: b.say
  };
  if (b.pm) { c.pm = 1; c.acc = 160; if (!o.s && wv > 3 && Math.random() < .4) { c.rev = 1; c.s = LEN + 20; c.v = c.v0 = -(b.v + 14); c.name = KE('역주행 ', 'Wrong-way ') + b.n; c.says = [KE('반대로 가면 빨라!', `It's faster the other way!`), KE('다들 왜 거꾸로 와?', `Why's everyone going backwards?`), KE('길이 없으면 만든다', `No road? I'll make one`)]; } c.off = rnd(60); c.offT = c.off; }
  G.cars.push(c); return c;
}

/* ---------- 3) 운전자 AI
   앞차 추종: IDM(지능형 운전자 모델). 차로 변경: MOBIL(내 이득과 뒤차 위험을 함께 계산).
   정속충 한 대가 1차로를 막으면 뒤차 감속 → 연쇄 제동 → 유령 정체 → 2차로 칼치기가 저절로 생긴다. ---------- */
const inLane = (c, l) => c.wide ? l < c.wide : c.pm ? Math.abs(c.off - l * LANE) < 17 : c.lane === l || (c.from === l && Math.abs(c.off - c.lane * LANE) > 11);
function around(me, lane) {
  let gf = 1e9, f = null, gb = 1e9, b = null;
  for (const c of G.cars) {
    if (c === me || !inLane(c, lane)) continue;
    const half = (c.len + me.len) / 2, d = c.s - me.s;
    if (d > 0 || (d === 0 && c.id > me.id)) { if (d - half < gf) { gf = d - half; f = c; } } else if (-d - half < gb) { gb = -d - half; b = c; }
  }
  return { gf, f, gb, b };
}
function idm(v, v0, gap, vf, T, a) {
  gap = Math.max(gap, 1); const dv = v - vf, ss = 7 + Math.max(0, v * T + v * dv / (2 * Math.sqrt(a * 170)));
  return clamp(a * (1 - Math.pow(v / v0, 4) - (ss / gap) * (ss / gap)), -620, a);
}
function drive(dt) {
  const think = (G.aiT -= dt) <= 0; if (think) G.aiT = .12;
  for (const c of G.cars) {
    let v0 = c.v0 * (c.boost > 0 ? 1.45 : 1);
    if (c.held > 0) { c.held -= dt; c.v *= .9; continue; }
    if (c.pm) { ride(c, dt); continue; }
    const A = around(c, c.lane);
    if (c.bad) {
      if (c.s < 40) v0 *= 1.9; else if (G.ice > 0) { v0 *= .5; if (Math.random() < dt * 5) { const q = pos(c.s, c.off); part('cyan', q.x, q.y, rnd(-20, 20), rnd(-20, 20), .5, 22, 1, 8); } } // 화면 밖에서는 빨리 들어온다
      v0 = Boss.drive(c, v0, dt);
      if (c.type === 'block') { // 옆 차로에서 추월하려는 차가 있으면 가속해서 막는다
        const rival = G.cars.some(o => !o.bad && o.lane === 1 && o.v > c.base && Math.abs(c.s - o.s) < 55);
        v0 = rival ? 128 : c.v0; if (rival && Math.random() < dt * .5) say(c, pick(c.says));
      }
      if ((c.sayT -= dt) < 0) { c.sayT = rnd(6, 14); if (G.cars.filter(o => o.say && o.bad).length < 3) say(c, pick(c.says)); }
    } else {
      const slowed = A.f && A.gf < 60 && c.v < c.v0 * .62;
      c.stuck = slowed ? c.stuck + dt : Math.max(0, c.stuck - dt * 2);
      if (c.stuck > 1.6 && Math.random() < dt * (.12 + c.aggr * .3)) { // 막히면 경적과 상향등
        c.honk = .5; Snd.honk(G.demo ? 0 : .7 + c.aggr * .5); G.rage = Math.min(100, G.rage + .12);
        if (Math.random() < .28 && G.cars.filter(o => o.say && !o.bad).length < 3) say(c, pick([KE('앞이 텅 비었잖아!', `It's EMPTY up there!`), KE('비켜 좀!', 'MOVE OVER!'), KE('1차로는 추월차로!', 'Fast lane is for PASSING!'), KE('왜 안 비켜', `Why won't you move?!`), KE('아오 진짜', 'Oh come ON'), KE('빵빵!!', 'HONK HONK!!')]));
      }
      if (think && (c.lc -= .12) <= 0) changeLane(c, A);
    }
    let a = idm(c.v, v0, A.gf, A.f ? A.f.v : 0, c.T, c.acc);
    if (!A.f) a = idm(c.v, v0, 1e6, c.v, c.T, c.acc);
    c.v = Math.max(0, c.v + a * dt); c.brk = a < -45 ? .18 : c.brk - dt;
    if (a < -330 && !c.bad) { Snd.skid(); if (Math.random() < .3) dust(c); }
    c.s += c.v * dt;
    const to = c.lane * LANE, rate = c.bad ? c.drift || 85 : 50 + c.aggr * 130, d = to - c.off;
    c.off += clamp(d, -rate * dt, rate * dt); c.yaw = clamp(-d / 30, -1, 1) * (c.bad ? .2 : .12 + c.aggr * .22);
    if (c.boost > 0) c.boost -= dt; if (c.honk > 0) c.honk -= dt;
    if (c.say && (c.say.t -= dt) < 0) c.say = null;
  }
}
function changeLane(c, A) {
  c.lc = .25; if (c.cargo) return;
  const cur = idm(c.v, c.v0, A.gf, A.f ? A.f.v : c.v0, c.T, c.acc); let bestL = -1, bestG = 14 - c.aggr * 9 - Math.min(c.stuck, 4) * 2;
  for (const l of [c.lane - 1, c.lane + 1]) {
    if (l < 0 || l > 2) continue;
    const N = around(c, l), need = 13 - c.aggr * 9;           // 공격적인 운전자일수록 좁은 틈에 끼어든다
    if (N.gf < need || N.gb < need) continue;
    if (N.b && idm(N.b.v, N.b.v0, N.gb, c.v, N.b.T, N.b.acc) < -120 - c.aggr * 330) continue;
    let gain = idm(c.v, c.v0, N.gf, N.f ? N.f.v : c.v0, c.T, c.acc) - cur;
    if (l === 1 && c.lane === 0) gain += 16;                  // 추월이 끝나면 2차로로 복귀하는 정상 운전자
    if (l === 2) gain -= 12;
    if (gain > bestG) { bestG = gain; bestL = l; }
  }
  if (bestL < 0) return;
  const cut = c.aggr > .45 && c.stuck > .8;
  c.from = c.lane; c.lane = bestL; c.lc = 1.6 - c.aggr; c.cut = cut ? .9 : 0;
  if (cut) { G.cuts++; Snd.skid(); if (Math.random() < .45) { const p = pos(c.s, c.off); text(p.x, p.y, KE('칼치기!', 'WEAVE!'), 14, '#ffd21f', 26); } }
}
function ride(c, dt) { // 킥라니·자라니: 차로 개념이 없다. 역주행이면 차선 위를 타고 차 사이로 파고든다
  if ((c.lc -= dt) < 0 || c.lc > 90) { c.lc = rnd(.7, 2.2); c.offT = c.rev ? pick([15, 45, 15, 45, 0]) : rnd(-4, 64); if (Math.random() < .25) say(c, pick(c.says)); }
  c.v += (c.v0 * (.8 + .3 * Math.sin(G.t * 2 + c.ph)) - c.v) * Math.min(1, dt * 3); c.s += c.v * dt; const d = c.offT - c.off; c.off += clamp(d, -46 * dt, 46 * dt); c.lane = clamp(Math.round(c.off / LANE), 0, 2); c.from = c.lane;
  c.yaw = clamp(d / 20, -1, 1) * .5 * (c.rev ? -1 : 1); if (c.say && (c.say.t -= dt) < 0) c.say = null;
}
function say(c, t) { c.say = { txt: t, t: 1.9 }; }

function analyse() { // 정속충마다 뒤에 몇 대가 갇혔는지, 도로 구간별 속도는 얼마인지
  let worst = null, sum = 0, n = 0; const seg = Array.from({ length: heatN }, () => [0, 0]);
  for (const c of G.cars) {
    if (!c.bad) { if (!c.cargo) { sum += Math.min(c.v, 205); n++; } if (c.lane < 2) { const k = Math.floor(c.s / LEN * heatN); for (let j = -1; j < 2; j++) { const q = seg[k + j]; if (!q) continue; q[0] += c.v / (c.v0 * .85); q[1]++; } } continue; }
    let at = c.s - c.len / 2, cnt = 0, go = true, guard = 0;
    while (go && guard++ < 20) { go = false; if (c.rev) { c.block = 0; continue; } for (const o of G.cars) if (!o.bad && o.lane === c.lane && o.v < 115) { const d = at - o.s - o.len / 2; if (d > -30 && d < 62) { cnt++; at = o.s - o.len / 2; go = true; break; } } }
    c.block = cnt; if ((!worst || cnt > worst.block)) worst = c;
  }
  G.worst = worst && worst.block > 1 ? worst : null;
  for (let i = 0; i < heatN; i++) heatV[i] += ((seg[i][1] ? clamp(seg[i][0] / seg[i][1], 0, 1) : 1) - heatV[i]) * .3;
  const v = n ? sum / n : 148, km = v > 66 ? 110 - (148 - v) * .85 : v * .63;
  G.flow += (Math.min(110, km) - G.flow) * .2; if (G.wave) { G.flowMin = Math.min(G.flowMin, G.flow); G.low = Math.min(G.low, G.flow); if (G.cleared) G.flowMax = Math.max(G.flowMax, G.flow); }
}

/* ---------- 4) 웨이브 ---------- */
const stageOf = w => w > 20 ? 2 : w > 10 ? 1 : 0, openCell = i => i >= STAGE[G.stage][0] && i < STAGE[G.stage][1], freeCells = () => G.units.map((u, i) => u || !openCell(i) ? -1 : i).filter(i => i >= 0);
function setStage(n, now) { G.stage = n; World.stage(n, now); }
function grow(n) { setStage(n); const [a, b] = STAGE[n]; banner(KE('도로 확장!', 'ROAD EXPANDED!'), KE('무기 자리 ', 'New weapon spots: ') + (b - a) + KE('개', ''), '#7dffb0', 2.6); Snd.clear(); buzz([20, 40, 60]); CELLS.forEach((c, i) => { if (openCell(i) && (i < STAGE[n - 1][0] || i >= STAGE[n - 1][1])) later(.3 + (i % 8) * .07, () => { FX.ring.push({ x: c.x, y: c.y, r: 6, R: 46, t: 0, d: .5, w: 5, c: '#ffe14d' }); for (let k = 0; k < 6; k++) part('dust', c.x, c.y, rnd(-60, 60), rnd(-60, 60), .6, 40, 0, 4, 20); }); }); }
const buzz = p => { try { if (Native.haptic) { if (!G.demo) Native.haptic(p); } else if (!G.demo && navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) { /* 진동 미지원 */ } };
/* 정비 시간: 구간을 치우면 PREP초 쉰다. 그동안 교통 흐름은 천천히 찬다. 단추(action.js #prep)로 바로 시작할 수 있다 */
const PREP = 9, prep = () => !!G && !G.demo && G.mode !== 'cine' && !G.show && !!G.cleared && G.waveT > 0 && G.waveT < 1e6;
function nextWave() {
  G.late = 0;   G.wave++; G.cleared = false; G.low = 110; const w = G.wave, fin = Stage.due(w), boss = !fin && w % 5 === 0;
  if (!G.demo) { save(); if (stageOf(w) > G.stage) grow(stageOf(w)); }
  const pool = []; for (const k in BAD) if (BAD[k].w <= w) for (let i = 0; i < BAD[k].k; i++) pool.push(k);
  G.rush = null; if (Rush.due(w)) { Rush.start(w); if (w % (MAP.gold || 3) === 0) G.queue.splice(Math.floor(G.queue.length / 2), 0, 'gold'); return ui(); }
  if (Grow.has('big')) for (const k of ['truck', 'bus', 'van']) if (BAD[k]) pool.push(...Array(Math.ceil(pool.length * .3)).fill(k));
  const n = Math.round(Math.min(20, 7 + Math.floor(w * .5)) * (Grow.has('crowd') ? 1.3 : 1)); G.queue = [];
  for (let i = 0; i < n - (boss || fin ? 5 : 0); i++) G.queue.push(pick(pool));
  for (const k in BAD) if (BAD[k].w === w) { G.queue.splice(1, 0, k); vms(KE('신종 : ', 'New: ') + BAD[k].n + ' — ' + BAD[k].d); G.seen[k] = 1; break; }
  if (w % (MAP.gold || 3) === 0 && !G.demo) { G.queue.splice(Math.floor(G.queue.length / 2), 0, 'gold'); vms(KE('보물 트럭 출현! 부수면 상자가 나온다', 'Treasure Truck! Smash it for a chest')); }
  if (w % 7 === 0) { G.queue.push('kick', 'kick', 'bike', 'kick', 'kick', 'bike', 'kick'); vms(KE('킥라니 떼 출몰!', 'Scooter swarm!')); }
  if (boss) {
    const i = (w / 5 - 1) % BOSS.length; G.queue.splice(2, 0, 'boss' + i); banner(BOSS[i].n, KE('1차로 점거 중', 'Blocking the fast lane'), '#ff4a4a', 2.4); Snd.boss(); vms(KE('경고 : ', 'WARNING: ') + BOSS[i].n + KE(' 1차로 점거', ' took the fast lane')); trauma(.5);
  } else if (fin) { G.queue.splice(2, 0, 'final' + Stage.fin()); vms(KE('마지막 구간 : ', 'Final wave: ') + (Stage.duo() && !G.finI ? KE('보스 둘이 차례로 온다', 'two bosses, one after another') : Stage.boss() + KE(' 등장', ' appears'))); Snd.boss(); trauma(.4); } else banner(waveN(w), KE('1차로 정속충 접근', 'Lane hogs incoming'), '#ffffff', 1.3);
  if (w === 1 && Grow.help() < 1) later(1.5, () => toast(KE('순찰대가 지원 왔다! 정속충 체력 -', 'Backup patrol is here! Lane hog health -') + Math.round((1 - Grow.help()) * 100) + '%', 3600));
  G.spGap = 8 / n; G.spT = .4; G.waveT = boss || fin ? 50 : 32; if (w === 1 && !G.demo && !Coach.on && !load('tapped')) later(5, () => toast(KE('유도 미사일 단추를 누르면 알아서 조준해 쏜다', 'Tap the missile button. It aims by itself'), 4500)); ui();
}
function spawn(lane = 0) {
  const k = G.queue.shift(); if (!k) return;
  if (k.startsWith('final')) { if (!G.finI || G.finT === undefined) G.finT = G.t; Boss.spawn(+k.slice(5), Stage.tired(), Stage.tag()); return; }
  if (k.startsWith('boss')) { const c = addBad('boss', { boss: BOSS[+k[4]] }); say(c, c.says[0]); focus(c, 1.35, 1.1); return; }
  if (BAD[k].pm) { const c = addBad(k); if (c.rev) { say(c, c.says[0]); if (!(G.revT > G.t)) { G.revT = G.t + 12; vms(KE('역주행 ', 'Wrong-way ') + BAD[k].n + KE(' 출현!', ' spotted!')); Snd.siren(.7); } } return; }
  if (k === 'race') { const a = addBad(k), b = addBad(k, { s: IN + 6, lane: 1 }); b.v0 = a.v0; return; }
  const c = addBad(k, lane ? { lane } : {}); if (Math.random() < .4) say(c, !G.demo && Goal.lv() && Math.random() < .3 ? Grow.fear() : pick(c.says));
}
function tick(dt) {
  G.t += dt; Act.tick(dt); Silo.tick(dt); dpsTick(dt); drive(dt); if ((G.anT = (G.anT || 0) - dt) < 0) { G.anT = .15; analyse(); }
  if (G.queue.length && (G.spT -= dt) <= 0) { const q = G.queue[0], pm = BAD[q] && BAD[q].pm, l = G.rush && !pm && q !== 'race' && entry(1) > 62 && entry(0) <= 62 ? 1 : 0; if (pm || entry(l) > 62) { G.spT = G.spGap * rnd(.7, 1.3) + Rush.gap(); spawn(l); } else G.spT = .1; } // 러시는 두 차로로 들어와 정말 몰려온다. 킥라니는 차 사이로 끼어든다
  if ((G.inT -= dt) < 0) { G.inT = .2; const l = Math.floor(rnd(3)); if (G.cars.length < clamp(LEN * .041, 62, 86) && entry(l) > 46 && !(l === 0 && G.queue.length && G.spT < .35)) addCiv(IN, l); }
  // 정비하느라 손을 대고 있으면 시간이 멈춘다
  if (!(prep() && (hold.c || G.sel >= 0 || Deal.busy || Mgr.open || Board.on || DeckP.on || Coach.hold || Cast.on || Pick.has('perk')))) G.waveT -= dt; let alive = 0; for (const c of G.cars) { if (c.s > OUT || (c.rev && c.s < IN)) { c.dead = true; if (c.bad) escape(c); continue; } if (c.bad) alive++; } G.jam = alive; if (G.wave && !G.demo && !G.show) energy(dt);
  if (G.wave && !G.cleared && !G.queue.length && !alive) {
    G.cleared = true; G.life = Math.min(100, G.life + BAL.heal); G.waveT = G.demo ? 4 : PREP; if (!G.demo && !G.spTip && G.wave > 2 && !freeCells().length) { const m = misplaced(); if (m) { G.spTip = 1; later(2.2, () => toast(m.u.name + KE(' : 빛나는 자리로 끌어 옮기면 ', ': drag it to the glowing spot for ') + m.s.n, 4200)); } } if (!G.demo) { Vault.prog('waves', 1); if (G.rush) later(.5, () => { if (G.rush) Rush.end(); }); } const r = Math.round((30 + G.wave * 7) * (1 + P('gold') * .3) * (MAP.coin || 1) * Grow.gold()); G.gold += r; Grow.wave(); Snd.clear(); if (G.wave % 3 === 0) ticket(1);
    const sv = Math.max(1, Math.round((110 - G.low) * .3 * G.cars.filter(c => !c.bad).length / 10)); G.saved += sv; if (!G.demo) { G.toast = 0; $('toast').hidden = true; drawDeck(); } G.rep = { a: Math.round(G.low), b: 110, sv, r, t: 0, d: 1.7 }; for (const c of G.cars) if (!c.bad) { c.boost = 4; if (Math.random() < .22) say(c, pick([KE('오늘은 일찍 들어간다!', 'Home early tonight!'), KE('길이 이렇게 넓었어?', 'Was this road always so wide?'), KE('뚫리니까 살겠네', 'Finally, I can breathe'), KE('1차로 비우니까 되네!', 'See? Clear the fast lane, it works!'), KE('고맙습니다!!', 'Thank you!!'), KE('기름값도 아꼈다', 'Saved gas, too')])); } Snd.vroom(); later(.25, () => Snd.vroom()); FX.ent.push({ k: 'wave', t: 0 });
  }
  if (G.waveT <= 0 && (G.boss || G.queue.some(k => k.startsWith('final'))) && !G.demo && !G.won && G.wave >= MAP.goal) G.waveT = .5; // 최종 보스가 살아 있거나 아직 올 보스가 있으면 다음 구간으로 넘어가지 않는다
  if (G.waveT <= 0 && !G.demo && !G.show && G.wave && !G.cleared && (G.late = (G.late || 0) + dt) < 45) G.waveT = .01; // 앞 구간을 다 치워야 다음 구간이 온다(45초까지 기다린다)
  if (G.waveT <= 0) { if (G.show) { if (!G.cleared) G.waveT = .5; else if (openChest()) G.waveT = .8; else Stage.show(); return; } if (G.demo && G.wave > 8) G.wave = 5; nextWave(); }
  if (G.life <= 0) return gameOver();
  if (G.comboT > 0 && (G.comboT -= dt) <= 0) G.combo = 0;
  if (G.fever > 0) G.fever -= dt; if (G.boost > 0) G.boost -= dt; if (G.ice > 0 && G.jam) G.ice -= dt; if (G.tapT > 0) G.tapT -= dt;
  const mx = Silo.cap(); if (G.ammo < mx && (G.ammoT += dt * (G.rush ? 2.2 : 1)) > Silo.gap()) { G.ammoT = 0; G.ammo++; }
  if (G.cd > 0) G.cd -= dt; if ((G.mgT = (G.mgT || 0) - dt) < 0) { G.mgT = .35; squadTick(); if (G.demo) for (const u of G.units) if (u && u.lv < 3 && merge(u.id)) break; } Flow.tick(dt);
  if ((G.histT -= dt) < 0) { G.histT = .5; G.hist.push(G.flow); if (G.hist.length > 120) G.hist.shift(); }
  for (const u of G.units) if (u) unitTick(u, dt);
  for (const c of G.cars) if (c.bad) {
    if (c.flash > 0) c.flash -= dt; if (c.mark > 0) c.mark -= dt;
    if (c.burn > 0) { c.burn -= dt; SRC = c.burnBy || null; hurt(c, c.burnD * dt, 0, 1); SRC = null; if (Math.random() < dt * 14) { const p = pos(c.s, c.off); part('fire', p.x + rnd(-8, 8), p.y + rnd(-6, 6), rnd(-8, 8), -30, .35, 16, 1); } }
  }
  missiles(dt); entities(dt); SRC = null; Boss.tick(dt); G.cars = G.cars.filter(c => !c.dead);
}
function energy(dt) { // 교통 흐름 = 에너지. 정속충이 길을 막는 동안 줄고(뒤에 갇힌 차가 많을수록 빨리), 길이 비면 다시 찬다
  let d = 0; for (const c of G.cars) if (c.bad && !c.dead && c.s > 0) d += c.bk ? BAL.db0 / G.boss.parts.length : (c.pm ? .5 : 1) * BAL.dr + Math.min(6, c.block || 0) * BAL.db;
  d = Math.min(BAL.dc * (G.rush ? 1.5 : 1), d * Math.min(1, G.wave / 5) * (MAP.ease || 1) * (G.rush ? 2 : 1)) * Grow.guard() * ((G.sq[2] | 0) > 2 ? .88 : 1) * (G.life < 35 ? .55 : 1); if (d && G.life < 35) G.rage = Math.min(100, G.rage + dt * 2.5); // 위기: 천천히 줄고 참교육이 빨리 찬다. 역전할 틈
  G.life = d ? Math.max(0, G.life - d * dt) : Math.min(100, G.life + BAL.rec * (prep() ? .42 : 1) * dt); G.bleed = d; G.low1 = Math.min(G.low1 ?? 100, G.life);
  if (G.life < 30 && !G.warn) { G.warn = 1; toast(KE('길이 마비된다! 서두르자', 'Traffic is failing! Hurry'), 1800); Snd.deny(); buzz([40, 40, 40]); } else if (G.life > 50) G.warn = 0;
}
const entry = l => { let m = 1e9; for (const c of G.cars) if (inLane(c, l)) m = Math.min(m, c.s - c.len / 2 - IN); return m; };
function escape(c) { // 터널로 빠져나간 정속충은 다음 구간까지 막는다
  const d = c.bk ? Boss.fled(c) : c.boss ? 40 : c.rev ? 7 : c.len > 45 ? 6 : 4; if (G.demo || G.show) return; G.life = Math.max(0, G.life - d); G.esc++; G.combo = 0; Snd.deny(); trauma(c.boss ? .8 : .22); const p = pos(c.rev ? 120 : LEN - 40, 0); text(p.x, p.y, KE('도주! 흐름 -', 'ESCAPED! Flow -') + d, 19, '#ff6a5c', 40); vms(c.name + KE(' 도주. 다음 구간도 막힌다', ' got away. Next wave gets jammed too'));
}
// 깜짝 카드: 전에는 뽑기권이었다. 뽑기방(mini.js)은 숨겨 두었고, 같은 확률로 카드가 바로 손에 들어온다
function ticket(n) { if (G.demo) return; while (n-- > 0) { let q = rnd(100), t = 0; const r = [0, 52, 34, 12, 2]; while (t < 4 && (q -= r[t]) > 0) t++; const c = { id: pick(UNITS.filter(u => u.t === t)).id, holo: rollFin() }; c.fresh = G.daily ? false : collect(c); Deal.gift(c); } }
function gameOver() {
  if (G.daily) { G.mode = 'over'; trauma(1); return Daily.end(0); } if (!G.demo && !G.won) Grow.fail();
  G.mode = 'over'; Snd.over(); Snd.boom(3); trauma(1); if (G.demo) { startDemo(); return; }
  Snd.music(false); G.bank = endRun(); showOver();
}
function endRun() { // 판을 끝낸다: 기록, 임무, 금고
  best.wave = Math.max(best.wave, G.wave); best.kills = Math.max(best.kills, G.kills); best.total += G.kills; store('best', best); Maps.record(G.wave); Vault.prog('kills', G.kills); Vault.stat('runs', 1); const n = Vault.bank(G); store('run', null); Grow.pay(G, false); if (!G.won) Grow.n('lose'); Grow.save(); Grow.check(1); Goal.settle(G); return n;
}

/* ---------- 5) 전투 ---------- */
const power = () => (1 + P('dmg') * .3) * (G.daily ? 1 : (1 + albumBonus()) * (1 + Goal.bonus()) * Grow.power());
const speed = () => (1 + P('spd') * .22) * (G.fever > 0 ? 1.7 : 1) * (G.boost > 0 ? 1.5 : 1);
let HIT = null; // 폭발 중심. 맞은 차가 밀려날 쪽을 정한다
/* 타격감: 맞는 순간 납작하게 눌리고(긴장) 멈칫한 뒤, 스프링처럼 튕겨 늘어났다가 출렁이며 가라앉는다(이완).
   c.sq 눌림, c.nx·ny 밀림, c.rx 기울기. 모두 그리기에만 쓰이고 길 위의 위치와 판정은 그대로다 */
const away = (x, y) => { const o = HIT || SRC; if (!o || o.x === undefined) return [0, -1]; const a = x - o.x, b = y - o.y, d = Math.hypot(a, b); return d < 6 ? [0, -1] : [a / d, b / d]; };
function halt(t, gap = 0) { if (G.t - (G.hs ?? -9) < gap) return; G.hc = (G.hc || 0) * Math.exp(-(G.t - (G.hs ?? -9)) / .9) + 1; G.hs = G.t; cam.stop = Math.max(cam.stop, t * (reduce ? .5 : 1) / (1 + (G.hc - 1) * .4)); } // 멈칫. 잇달아 터질 때는 짧아져 답답하지 않다
function jolt(c, x, y, j) { const [a, b] = away(x, y), k = (reduce ? .35 : 1) * (c.bk ? .3 : c.len > 45 ? .7 : 1); c.sq = Math.max(c.sq || 0, Math.min(.42, j * .3) * k); c.sv = Math.min(0, c.sv || 0); c.nx = clamp((c.nx || 0) + a * j * 5 * k, -11, 11); c.ny = clamp((c.ny || 0) + b * j * 5 * k, -11, 11); c.rv = clamp((c.rv || 0) + (a * Math.sin(c.pa || 0) - b * Math.cos(c.pa || 0)) * -j * 5 * k, -8, 8); }
function spring(c, dt) { if (!c.sq && !c.sv && !c.nx && !c.ny && !c.rv && !c.rx) return; for (let i = 0; i < 2; i++) { const h = dt / 2; c.sv = (c.sv || 0) + (-620 * (c.sq || 0) - 17 * (c.sv || 0)) * h; c.sq = (c.sq || 0) + c.sv * h; c.rv = (c.rv || 0) + (-260 * (c.rx || 0) - 11 * (c.rv || 0)) * h; c.rx = (c.rx || 0) + c.rv * h; } const q = Math.pow(.0012, dt); c.nx = (c.nx || 0) * q; c.ny = (c.ny || 0) * q; if (Math.abs(c.sq) + Math.abs(c.rx) + Math.abs(c.nx) + Math.abs(c.ny) < .004 && Math.abs(c.sv) + Math.abs(c.rv) < .05) c.sq = c.sv = c.nx = c.ny = c.rv = c.rx = 0; }
const squash = (m, q, k = 1) => { m.scale.x *= 1 + q * .5 * k; m.scale.z *= 1 + q * .7 * k; m.scale.y *= Math.max(.3, 1 - q * k); };
let SRC = null; // 지금 피해를 주는 무기. 무기별 DPS 집계에 쓴다
function squadHit(c, d) { // 부대 특성(SQT, vault.js)
  const q = squadOf(SRC.id), n = G.sq[q] | 0; if (n < 3) return; const big = c.boss || c.bk || c.wide || c.pm;
  if (q === 0) { if (n > 4 && Math.random() < .1) { const p = pos(c.s, c.off); later(.09, () => { SRC = null; blast(p.x, p.y, 44, d * .5, .55); }); } }
  else if (q === 1) { if (!big && !(c.held > 0) && Math.random() < .08) { c.held = .6; const p = pos(c.s, c.off); spark(p.x, p.y, 5, '#7fdcff', 18); } if (n > 4) c.mark = Math.max(c.mark, .8); }
  else { if (!big) c.v *= .9; if (n > 4 && !big && c.lane < 2 && Math.random() < .06) { c.brk = .3; c.from = c.lane; c.lane = 2; c.drift = 190; } }
}
function hurt(c, d, noCrit, quiet) {
  if (c.dead) return; const cr = !noCrit && !quiet && Math.random() < .07 + P('crit') * .12 + Grow.crit(); if (c.boss || c.bk) d *= Grow.boss();
  if (SRC && SRC.id && !G.demo) { const q = roleOf(SRC.id); if (q && q.fit(c)) d *= q.x; if (!quiet) squadHit(c, d); } if (c.mark > 0) d *= 1.3; if (cr) d *= 2.6; if (c.bk && (d = Boss.hit(c, d, quiet)) <= 0) return; { const e = Math.min(d, Math.max(0, c.hp)); G.dm += e; if (SRC) SRC.dm = (SRC.dm || 0) + e; } c.hp -= d; if (!quiet) c.flash = .09;
  if (!quiet) { const p = pos(c.s, c.off); const r = Math.min(1, d / c.max); if (cr) { text(p.x + (c.bk ? pick([-64, 64]) : rnd(-8, 8)), p.y, fmt(d), 24 + r * 14, '#ffe14d', 40, 'c'); trauma(.2); Fx.hit(p.x, p.y, 16 + p.h, '#ffc23a', 2.1); } else if (r > .05 || Math.random() < .2) text(p.x + rnd(-16, 16), p.y, fmt(d), 13 + r * 17, r > .45 ? '#ff9b3d' : r > .18 ? '#ffd98a' : '#fff', 30, 'n'); if (r > .12 || Math.random() < .7) Fx.hit(p.x + rnd(-6, 6), p.y + rnd(-6, 6), 14 + p.h, '#ffb64a', .6 + r * 1.3);
    const j = Math.min(1.4, .16 + Math.sqrt(r) * .95 + (cr ? .4 : 0)); jolt(c, p.x, p.y, j); Snd.at(p.x, p.y); Snd.hit(Math.min(1, r * 1.1 + (cr ? .35 : 0))); if (r > .3 || cr) { const [a, b] = away(p.x, p.y); Fx.burst(p.x, p.y, 16 + p.h, a, b, .5 + r * .8, cr ? '#fff0b0' : '#ffc46b'); if (c.hp > 0) halt(cr ? .045 : .03, .3); } }
  if (c.hp <= 0 && !(c.bk && Boss.down(c))) kill(c, cr);
}
const fmt = d => d >= 1e6 ? (d / 1e6).toFixed(1) + 'M' : d >= 1e4 ? (d / 1e3).toFixed(0) + 'K' : Math.round(d) + '';
function overboard(p, off) { if (!p.b || Math.random() < .3) return {}; const k = p.f === 'front' ? -Math.sign(Math.cos(p.a)) || 1 : p.f ? -p.f : off < 30 || (off === 30 && Math.random() < .5) ? 1 : -1, v = rnd(190, 290) * k; return { vx: Math.sin(p.a) * v + rnd(-30, 30), vy: -Math.cos(p.a) * v + rnd(-30, 30), vz: rnd(230, 330) }; } // 다리 위에서 부서지면 가까운 난간 너머로 날아간다. 다리에 fall 이 있으면 그쪽으로
function kill(c, cr) {
  c.dead = true; const p = pos(c.s, c.off); G.kills++; G.combo++; G.comboT = 2.8; G.maxCombo = Math.max(G.maxCombo, G.combo);
  const g = Math.round((c.boss ? 90 + G.wave * 14 : 7 + G.wave * .8 + (c.len > 45 ? 4 : 0)) * (MAP.coin || 1) * (1 + P('gold') * .3) * (G.flow > 98 ? 1.5 : 1) * (G.fever > 0 ? 1.5 : 1)); G.gold += g;
  G.rage = Math.min(100, G.rage + (c.boss ? 25 : 1.7) * (1 + P('rage') * .5) * Grow.rage());
  // 한 방의 두 박자: 찌그러지며 멈칫(긴장) → 터진다(이완). 보상과 판정은 바로 처리하고 보이는 것만 나눈다
  const big = c.boss || c.len > 45 || cr, [ax, ay] = away(p.x, p.y), wk = c.boss || cr || Math.random() < .6; Snd.at(p.x, p.y); Snd.crash(); Snd.thump(c.boss ? 1 : big ? .85 : .5); Snd.combo(G.combo); Snd.coin(); coins(p.x, p.y, c.boss ? 14 : 3);
  FX.crush.push({ c, x: p.x, y: p.y, h: p.h, a: p.a, t: 0, d: c.boss ? .14 : big ? .07 : .045, f: () => {
    explode(p.x, p.y, c.boss ? 2.6 : c.len > 45 ? 1.45 : 1.1); debris(p.x, p.y, c.col, c.boss ? 26 : big ? 14 : 10, ax, ay); Fx.burst(p.x, p.y, 16 + p.h, ax, ay, big ? 1.7 : 1.1, '#ffd27a'); if (big) Fx.shock(p.x, p.y, c.boss ? 210 : 125, '#ffe0a8');
    if (!G.demo) { trauma(cr ? .42 : .26); if (!big && G.t - (G.bz || -9) > .12) { G.bz = G.t; buzz(12); } } else trauma(.3);
  if (wk) FX.wreck.push({ st: big ? .6 : .42, sv: 0, c, x: p.x, y: p.y, a: p.a, vx: rnd(-130, 130), vy: rnd(-170, 40), z: 4 + p.h, vz: rnd(300, 470), rx: 0, rz: 0, wx: rnd(-9, 9), wy: rnd(-6, 6), wz: rnd(-9, 9), ...(() => { const o = overboard(p, c.off); return o.vx === undefined ? { vx: rnd(-70, 70) + ax * 150, vy: rnd(-70, 40) + ay * 150 } : o; })() }); } });
  driver(p.x, p.y, c.pm); if (!c.boss && (cr || Math.random() < .4)) text(p.x + rnd(-14, 14), p.y, pick(c.len > 45 ? [KE('콰광!', 'KABOOM!'), KE('와장창!', 'CRASH!'), KE('콰콰쾅!', 'KA-KABOOM!')] : [KE('쾅!', 'BOOM!'), KE('퍽!', 'POW!'), KE('빠직!', 'CRUNCH!'), KE('펑!', 'BANG!')]), c.len > 45 ? 32 : 26, cr ? '#ffe14d' : '#fff', 58, 'w');
  if (!c.boss && !G.demo && G.t > cam.nextC && (c.len > 45 || G.combo % 10 === 9 || cr) && !busy()) { cam.nextC = G.t + 7; cam.lines = 1; trauma(.35); Snd.boom(1.7); } // 가끔 큰 한 방. 줌은 보스에게만 쓴다
  if (!G.demo) { if (c.boss) Vault.stat('boss', 1); if (c.type === 'gold') { const q = Math.random() + Math.min(.25, G.wave * .008); G.chests.push(q > .95 ? 2 : q > .6 ? 1 : 0); text(p.x, p.y, KE('보물상자 획득!', 'CHEST GET!'), 26, '#ffd21f', 90); coins(p.x, p.y, 14); Snd.clear(); buzz([20, 30, 60]); } }
  if (P('chain')) for (const o of near(p.x, p.y, 62)) if (o !== c) hurt(o, c.max * .16 * P('chain'), 1);
  // 뿌리를 뽑으면 갇혀 있던 차들이 한꺼번에 튀어 나간다
  if (c.block > 1) {
    let n = 0; for (const o of G.cars) if (!o.bad && o.lane < 2 && c.s > o.s && c.s - o.s < 70 + c.block * 52) { o.boost = 3.2; o.stuck = 0; if (n < 2 && Math.random() < .7) say(o, pick([KE('뚫렸다!!', `IT'S OPEN!!`), KE('감사합니다!', 'Thank you!'), KE('속이 다 시원하네', 'So refreshing'), KE('이거지!', 'YES!'), Grow.thanks()])); n++; }
    G.freed += c.block; if (c.boss) text(p.x, p.y + 62, c.block + KE('대 해방!', 'TOTAL FREEDOM!'), 26, '#7dffb0', 0); else text(p.x, p.y, c.block + KE('대 해방!', 'TOTAL FREEDOM!'), 26, '#7dffb0', 60); Snd.vroom(); G.gold += c.block; G.saved += Math.ceil(c.block / 3);
    FX.ent.push({ k: 'rush', s: c.s, t: 0 });
  }
  if (c.boss) { ticket(2); slow(.22, 1.1); focus({ x: p.x, y: p.y }, 1.6, 1.3); cam.lines = 1.4; halt(.2); trauma(1); text(p.x, p.y, KE('참교육!!', 'JUSTICE!!'), 46, '#ffe14d', 90, 'w'); flash('#fff', .55); banner(KE('참교육 완료', 'JUSTICE SERVED'), c.name + KE(' 제거', ' destroyed'), '#ffe14d', 2); Object.assign(G.banner, { t: -.5, low: 1 }); Snd.boom(3); Snd.duck(1.4); for (let i = 1; i < 7; i++) later(i * .13, () => explode(p.x + rnd(-45, 45), p.y + rnd(-40, 40), 1.5)); }
  else { punch(p.x, p.y, .03); halt(big ? .07 : .045, big ? .12 : .28); }
  const m = { 10: KE('연쇄 참교육', 'Justice Chain'), 20: KE('도로 위의 심판자', 'Judge of the Road'), 35: KE('정속충 대청소', 'Lane Hog Cleanup'), 60: KE('고속도로의 신', 'God of the Highway') }[G.combo];
  if (m) { if (G.combo > 10) ticket(1); banner(m, G.combo + KE('연쇄', 'COMBO'), '#ffd21f', 1.2); G.fever = 6; Snd.siren(1); }
}
const near = (x, y, r) => G.cars.filter(c => { if (!c.bad || c.dead) return false; const p = pos(c.s, c.off); return Math.hypot(p.x - x, p.y - y) < r + c.w * .5; });
function blast(x, y, r, d, size) { HIT = { x, y }; for (const c of near(x, y, r)) { c.v *= .55; hurt(c, d); } HIT = null; explode(x, y, Boss.near(x, y) ? size * .5 : size); }
function target(u, r) {
  if (u.tg && !u.tg.dead && G.t < u.tgT) { const p = pos(u.tg.s, u.tg.off); if (!r || Math.hypot(p.x - u.x, p.y - u.y) < r) return u.tg; }
  let b = null, bs = -1e9; for (const c of G.cars) if (c.bad && !c.dead && c.s > 0 && !Boss.hide(c)) { const p = pos(c.s, c.off), d = Math.hypot(p.x - u.x, p.y - u.y); if (r && d > r) continue; const q = c.block * 30 - (r ? d : rnd(260)) + (c.boss ? 60 : 0); if (q > bs) { bs = q; b = c; } }
  u.tg = b; u.tgT = G.t + 1.2; return b;
}
const KICK = { bullet: .32, laser: .3, flame: .3, beam: .4, flash: .8, wave: 1.1, lob: 1.3, missile: 1.2, hook: 1.2, chain: 1, rail: 2.1, saw: 1.4, ram: 1.1, drone: .9, strike: 1.9 };
/* 명당: 맵마다 정해진 몇 자리는 보너스가 붙는다. 무엇을 어디에 세울지가 첫 번째 고민거리다 */
const SPOT = [{ n: KE('피해 +80%', 'Damage +80%'), s: KE('피해', 'DMG'), col: '#ff5a3c', dmg: 1.8 }, { n: KE('연사 +60%', 'Fire rate +60%'), s: KE('연사', 'Rate'), col: '#ffd21f', rate: 1.6 }, { n: KE('사거리 +50%', 'Range +50%'), s: KE('사거리', 'Range'), col: '#46c8ff', r: 1.5 }];
let spK = '', spL = []; function spotOf(i) { // 단계마다 고루 나눠 둔다. 같은 맵이면 언제나 같은 자리
  const k = MAP.key + CELLS.length; if (k !== spK) { spK = k; spL = Array(CELLS.length).fill(-1); let h = 7; for (const c of k) h = Math.imul(h, 31) + c.charCodeAt(0) >>> 0; const rn = n => (h = Math.imul(h ^ h >>> 15, 2246822519) + 1013 >>> 0, h % n); let a = 0, j = rn(3); STAGE.forEach(([, b], g) => { const n = g ? 2 : 3, w = (b - a) / n; for (let q = 0; q < n && w >= 1; q++) spL[Math.min(b - 1, Math.floor(a + q * w + rn(Math.floor(w))))] = j++ % 3; a = Math.max(a, b); }); } return SPOT[spL[i]] || null;
}
/* 자리 훈수: 명당 밖의 가장 센 무기가 명당(피해·연사)에 선 무기보다 뚜렷이 세면 알려 준다 */
function misplaced() {
  const pw = u => { const D = U[u.id]; return D.dmg * (D.n || 1) * D.rate * lvMul(u.lv); }; let a = null, b = null, s = null;
  for (let i = 0; i < CELLS.length; i++) { if (!openCell(i)) continue; const u = G.units[i], q = spotOf(i); if (q && !q.r) { const v = u ? pw(u) : 0; if (!s || v < b) { b = v; s = q; } } else if (u && (!a || pw(u) > pw(a))) a = u; }
  return a && s && pw(a) > b * 1.4 ? { u: U[a.id], s } : null;
}
// 사거리 안에 도로가 얼마나 들어오나(0~1). 0에 가까우면 놓은 자리가 잘못됐다
const covers = u => { const r = stat(u).r, k = u.cell + '|' + r; if (u.cvK !== k) { u.cvK = k; let n = 0, m = 0; for (let s = 60; s < LEN - 40; s += 24) { const p = pos(s, 0); m++; if (Math.hypot(p.x - u.x, p.y - u.y) < r) n++; } u.cv = n / m; } return u.cv; };
const stat = u => { const f = u.f | 0, sp = u.cell === undefined || G.demo ? null : spotOf(u.cell), D = U[u.id], w = G.demo || G.daily ? null : Grow.of(u.id); if (!f && !sp && !w) return D; if (u.st && u.st.f === f && u.st.id === u.id && u.st.at === u.cell) return u.st; return u.st = { ...D, f, at: u.cell, dmg: D.dmg * (sp && sp.dmg || 1) * (w ? w.dmg : 1), rate: D.rate * (1 + .12 * f) * (sp && sp.rate || 1) * (w ? w.rate : 1), r: D.r && D.r * (1 + .1 * f) * (sp && sp.r || 1) * (w ? w.r : 1), n: D.n && D.n + f, sp: D.sp && D.sp * (1 + .12 * f) }; };
function unitTick(u, dt) {
  // 긴장: 쏘기 직전 몸을 움츠린다(ch 0→1). 이완: 쏘는 순간 스프링(k)이 튕기고 출렁이다 멈춘다
  const D = stat(u), gap = 1 / D.rate, wind = Math.min(.16 + D.t * .13, gap * .55); u.fire = Math.max(0, u.fire - dt * 4); if (u.pop > 0) u.pop -= dt;
  u.kv += (-430 * u.k - 15 * u.kv) * dt; u.k += u.kv * dt; u.load = Math.min(1, u.load + dt / Math.max(.18, gap * .4));
  if (u.feed > 0) u.feed -= dt; if (u.evo > 0) { u.evo -= dt; if (u.f !== u.nf && u.evo < .57) { u.f = u.nf; Snd.boom(1.8); trauma(.5); flash('#fff', .35); buzz([30, 30, 90]); for (let i = 0; i < 40; i++) spark(u.x, u.y, 1, i % 2 ? '#ffd21f' : '#fff', 30); FX.ring.push({ x: u.x, y: u.y, r: 10, R: 130, t: 0, d: .5, w: 12, c: '#ffe9a0' }); } return; }
  if (u.drop > 0) { if ((u.drop -= dt) <= 0) landed(u); return; }
  u.cd -= dt * speed() * (u.dance > 0 ? .4 : 1); const tg = target(u, D.r);
  if (!tg) { u.ch = Math.max(0, u.ch - dt * 3); const s = Math.sin(G.t * .7 + u.cell * 1.7), want = -Math.PI / 2 + Math.sign(s) * Math.pow(Math.abs(s), .35) * .7; u.av += ((mod(want - u.aim + Math.PI, TAU) - Math.PI) * 30 - u.av * 9) * dt; u.aim += u.av * dt; if (u.cd < wind) u.cd = wind; return; }
  const p = pos(tg.s, tg.off), a = Math.atan2(p.y - u.y - (u.oy || 0), p.x - u.x - (u.ox || 0));
  u.av += ((mod(a - u.aim + Math.PI, TAU) - Math.PI) * 230 - u.av * 21) * dt; u.aim += u.av * dt; const w = Math.max(0, 1 - u.cd / wind); u.ch = Math.min(1, w * w * (3 - 2 * w));
  if (u.ch > .1 && D.t > 1 && Math.random() < dt * 26) { const q = rnd(TAU); part(D.t > 3 ? 'red' : D.t > 2 ? 'gold' : 'cyan', u.x + Math.cos(q) * 42, u.y + Math.sin(q) * 42, -Math.cos(q) * 150, -Math.sin(q) * 150, .24, 13, 1, 26); }
  if (u.cd > 0) return; const kick = KICK[D.kind] || 1; u.kv += 13 * kick * (1 + D.t * .12); u.ch = 0; u.load = 0; if (kick > 1.1) for (let i = 0; i < 5; i++) { const q = u.aim + Math.PI + rnd(-1, 1); part('dust', u.x, u.y, Math.cos(q) * 120, Math.sin(q) * 120, .5, 34, 0, 5, 14); }
  u.cd = Math.max(u.cd, -.1) + 1 / D.rate; u.fire = 1; Snd.at(u.x, u.y); const d = D.dmg * power() * lvMul(u.lv) * FIN[u.holo | 0].x * (1 + (G.sqb ? G.sqb[squadOf(u.id)] || 0 : 0)), sp = (D.sp || 0) * (1 + P('aoe') * .3) * ((G.sq[0] | 0) > 2 && squadOf(u.id) === 0 ? 1.25 : 1), AM = Arms.fire(u, a, D), mx = AM.x, my = AM.y, mz = AM.z - lz(mx, my), c = TIERS[D.t].col; // AM: 총구 위치(z 포함), mz: beam·part 에 넘길 높이
  const n0 = FX.ent.length; SRC = u;
  switch (D.kind) {
    case 'wave': FX.ring.push({ x: mx, y: my, r: 8, R: 60, t: 0, d: .3, w: 6, c: '#ffe14d' }, { x: p.x, y: p.y, r: 10, R: sp, t: 0, d: .32, w: 7, c: '#ffe14d' }); near(p.x, p.y, sp).forEach(o => hurt(o, d)); Snd.horn(); break;
    case 'beam': beam(mx, my, p.x, p.y, 5, '#fff7b0', .1, mz); hurt(tg, d); Snd.beam(); break;
    case 'lob': FX.ent.push({ k: 'lob', x0: mx, y0: my, z0: AM.z, key: AM.key, sc: AM.sc, tg, x: p.x, y: p.y, t: 0, d, sp }); Snd.latch(); break;
    case 'bullet': { const q = rnd(-7, 7); beam(mx, my, p.x + q, p.y + q, 2.2, '#ffe48a', .05, mz); spark(p.x + q, p.y + q, 2); hurt(tg, d); Snd.shot(); break; }
    case 'missile': { const n = D.n + P('multi'); for (let i = 0; i < n; i++) later(i * Arms.stepOf(u, D, n), () => { const q = Arms.launch(u, i, a, n); missile(q.x, q.y, a, i ? anyBad() : tg, d, sp, D.id === 'nuke' ? 3 : 1 + D.t * .16, c, q); }); if (D.go === 'disc') Snd.hook(); else if (D.go === 'ball') { Snd.latch(); u.gx = p.x; u.gy = p.y; } else Snd.launch(D.t * .2, n); if (D.id === 'heli') Snd.heli(); if (D.t > 2) trauma(.08); break; }
    case 'flash': part('white', p.x, p.y, 0, 0, .25, sp * 2.3, 1, 14); FX.ring.push({ x: p.x, y: p.y, r: 14, R: sp, t: 0, d: .22, w: 3, c: '#fff' }); near(p.x, p.y, sp).forEach(o => { o.mark = 3; hurt(o, d); }); Snd.cam(); break;
    case 'flame': for (let i = 0; i < 3; i++) { const q = a + rnd(-.22, .22), v = rnd(260, 380); part('fire', mx, my, Math.cos(q) * v, Math.sin(q) * v, .42, rnd(24, 44), 1, mz, REL ? (10 + p.h - AM.z) / Math.max(50, Math.hypot(p.x - mx, p.y - my)) * v : 0); } for (const o of near(u.x, u.y, D.r)) { const q = pos(o.s, o.off); if (Math.abs(mod(Math.atan2(q.y - u.y, q.x - u.x) - a + Math.PI, TAU) - Math.PI) < .38) { o.burn = 2.5; o.burnBy = u; o.burnD = Math.max(d * 2.4, o.burnD); hurt(o, d, 1); } } Snd.flame(); break;
    case 'hook': FX.ent.push({ k: 'hook', u, tg, t: 0, d, sp }); tg.held = .26; Arms.cast(u, tg, p); Snd.hook(); break;
    case 'chain': { let q = { x: mx, y: my }, o = tg; const hit = new Set(); for (let i = 0; o && i < D.n + P('multi'); i++) { const r = pos(o.s, o.off); FX.beam.push({ k: 'bolt', x: q.x, y: q.y, z: i ? 12 + q.h : AM.z, X: r.x, Y: r.y, Z: 12 + r.h, t: 0, d: .16, w: 3, c: '#7fdcff' }); part('cyan', r.x, r.y, 0, 0, .2, 60, 1, 12); hurt(o, d); hit.add(o); q = r; o = near(r.x, r.y, 125).find(z => !hit.has(z)); } Snd.zap(); break; }
    case 'rail': pierce(u, a, 420, d, 16); shaft(u, mx, my, p, a, 420, 11, '#1fe8bd', .26, AM.z); trauma(.16); u.kick = 1; Snd.rail(); break;
    case 'laser': pierce(u, u.aim, 340, d, 13); shaft(u, mx, my, p, u.aim, 340, 7, '#ff1f45', .13, AM.z); if (Math.random() < .5) spark(p.x, p.y, 3); Snd.laser(); break;
    case 'saw': FX.ent.push({ k: 'saw', s: Math.min(LEN, tg.s + 200), go: 900, d, hit: new Map() }); Arms.away(u, FX.ent[FX.ent.length - 1], 46); Snd.saw(); break;
    case 'ram': ram('dump', LEN, LEN, d); Arms.away(u, FX.ent[FX.ent.length - 1], 110); break;
    case 'drone': { const n = D.n + P('multi'), dt = Arms.stepOf(u, D, n, .09); for (let i = 0; i < n; i++) later(i * dt, () => { const q = Arms.launch(u, i, a, n); FX.ent.push({ k: 'drone', x: q.x, y: q.y, z0: q.z, z: q.z, key: q.key, sc: q.sc, yw: -Math.atan2(q.dy, q.dx), tg: i ? anyBad() : tg, t: 0, a: rnd(TAU), d, sp, by: u }); }); Snd.drone(); break; }
    case 'strike': FX.ent.push({ k: 'strike', tg, x: p.x, y: p.y, t: 0, d, sp }); Snd.charge(); break;
  }
  for (let i = n0; i < FX.ent.length; i++) FX.ent[i].by = u; SRC = null;
}
const DW = 12; // 최근 6초 전투 시간의 피해로 DPS를 낸다. 적이 없을 때는 마지막 값을 유지한다
function dpsTick(dt) { if (!G.jam || (G.dpsT = (G.dpsT || 0) + dt) < .5) return; G.dpsT = 0; for (const u of [G, ...G.units]) if (u) { const n = u.dm || 0, h = u.dh || (u.dh = []); h.push(n - (u.dl || 0)); u.dl = n; if (h.length > DW) h.shift(); u.dps = h.reduce((a, b) => a + b, 0) / (h.length * .5); } }
const pk = () => 1 / (1 + Math.max(0, G.wave - 3) * BAL.pk); // 비율 피해는 구간이 오를수록 약해진다
const anyBad = () => { const b = G.cars.filter(c => c.bad && !c.dead && c.s > 0 && !Boss.hide(c)); return b.length ? pick(b) : null; };
function pierce(u, a, len, d, w) { for (const c of [...G.cars]) if (c.bad && !c.dead) { const p = pos(c.s, c.off), dx = p.x - u.x, dy = p.y - u.y, f = dx * Math.cos(a) + dy * Math.sin(a), e = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)); if (f > 0 && f < len && e < w + c.w / 2) hurt(c, d); } }
function shaft(u, mx, my, p, a, len, w, c, d, z) { const X = u.x + Math.cos(a) * len, Y = u.y + Math.sin(a) * len; if (!REL) return beam(mx, my, X, Y, w, c, d, z - lz(mx, my), 8); const k = (10 + p.h - z) / Math.max(40, Math.hypot(p.x - u.x, p.y - u.y)); FX.beam.push({ x: mx, y: my, z, X, Y, Z: z + k * len, w: w * .6, c, d, t: 0 }); } // 꿰뚫는 빛: 높이가 다른 표적을 지나는 곧은 줄
function ram(k, s, go, d) { FX.ent.push({ k: 'ram', what: k, s, go, d, hit: new Set(), a: 0 }); Snd.vroom(); Snd.horn(); }
function missile(x, y, a, tg, d, sp, size, col, o = {}) { // 위로 솟구친 뒤 목표로 꺾여 내리꽂힌다
  if (G.mis.length > 150) return; const h = rnd(.35, .8); G.mis.push({ by: SRC, x, y, z: 42 + lz(x, y), dx: Math.cos(a) * h, dy: Math.sin(a) * h, dz: 1, v: 190, tg, d, sp, size, col, t: 0, sk: o.my && !G.demo ? Skins.at : 0, ...o }); if (!o.fz) { part('smoke', x, y, 0, 0, .5, 34 * size, 0, 34); part('fire', x, y, 0, 0, .12, 40 * size, 1, 36); }
}
function missiles(dt) {
  for (const m of G.mis) {
    SRC = m.by || null; if (m.go) { m.t += dt; Shots.step(m, dt); continue; }
    m.t += dt; if (m.fz) Arms.fly(m, dt); if (!m.tg || m.tg.dead) m.tg = m.pt ? null : anyBad();
    let X, Y, H; if (m.tg) { const p = pos(m.tg.s, m.tg.off); X = p.x; Y = p.y; H = p.h; } else { if (!m.pt) m.pt = pos(rnd(200, LEN - 100), 0); X = m.pt.x; Y = m.pt.y; H = m.pt.h; }
    let ex = X - m.x, ey = Y - m.y, ez = 8 + H - m.z; const h = Math.hypot(ex, ey, ez) || 1; ex /= h; ey /= h; ez /= h;
    const turn = Math.min(1, (m.t < .2 && !m.dive ? .4 : 2 + m.t * m.t * 26) * dt); m.dx += (ex - m.dx) * turn; m.dy += (ey - m.dy) * turn; m.dz += (ez - m.dz) * turn; const n = Math.hypot(m.dx, m.dy, m.dz) || 1; m.dx /= n; m.dy /= n; m.dz /= n;
    m.v = Math.min(m.size > 2 ? 560 : 760, m.v + 900 * dt); const st = m.v * dt; m.x += m.dx * st; m.y += m.dy * st; m.z = Math.max(4, m.z + m.dz * st); if (REL) { const f = fz(m.x, m.y, m.z) + 5; if (m.z < f) m.z += Math.min(f - m.z, 700 * dt); } // 앞에 언덕이 있으면 타고 넘는다
    Fx.trail(m);
    if (h < 14 + st || m.t > 4) {
      m.dead = 1; if (m.sk) Skins.hit(m); if (m.my) Silo.hit(m); if (m.on) m.on(m); else if (m.my) halt(.03, .2); if (m.tg && m.tg.bk && m.pct) Boss.tap(m.tg); if (m.tg && m.pct) hurt(m.tg, pk() * m.tg.max * (m.tg.boss ? m.pct * .13 : m.pct), 1);
      blast(m.x, m.y, m.sp, m.d, m.size > 2 ? 3 : .5 + m.size * .32); if (m.size > 2) { trauma(.75); flash('#ffd9a0', .4); Fx.shock(m.x, m.y, 230, '#ffb24a'); mushroom(m.x, m.y); } else trauma(.05);
    }
  }
  SRC = null; G.mis = G.mis.filter(m => !m.dead);
}
function entities(dt) {
  for (const e of FX.ent) {
    SRC = e.by || null; e.t = (e.t || 0) + dt; const tp = e.tg && !e.tg.dead ? pos(e.tg.s, e.tg.off) : null;
    if (e.k === 'later') { if (e.t >= e.at) { e.dead = 1; e.f(); } }
    else if (e.k === 'rush') { if (e.t > .7) e.dead = 1; } else if (e.k === 'wave') { if (e.t > 1.5) e.dead = 1; }
    else if (e.k === 'lob') { if (tp) { e.x = tp.x; e.y = tp.y; } if (e.t > .5) { e.dead = 1; blast(e.x, e.y, e.sp, e.d, .7); } }
    else if (e.k === 'hook') { if (e.t > .24) { e.dead = 1; if (tp) { const c = e.tg; hurt(c, e.d); blast(tp.x, tp.y, e.sp, e.d * .3, .8); trauma(.2); } } }
    else if (e.k === 'saw' || e.k === 'ram') {
      const v = e.k === 'saw' ? 420 : 640, st = v * dt; e.s -= st; e.go -= st; if (e.s < 10) e.go = -1; e.a = (e.a || 0) + dt * 20; const p = pos(e.s, 0); if (e.go < 0) { e.dead = 1; if (e.k === 'ram') blast(p.x, p.y, 70, e.d, 1.6); }
      if (e.k === 'saw') { spark(p.x, p.y, 1); for (const c of near(p.x, p.y, 24)) if ((e.hit.get(c) || 0) < e.t - .06) { e.hit.set(c, e.t); hurt(c, e.d); Snd.hit(); } }
      else { part('dust', p.x, p.y, rnd(-30, 30), rnd(-20, 20), .6, 42, 0, 6); trauma(.03); for (const c of near(p.x, p.y, 34)) if (!e.hit.has(c)) { e.hit.add(c); hurt(c, e.pct ? pk() * c.max * (c.boss ? .1 : e.pct) : e.d, 1); explode(p.x, p.y, .8); trauma(.22); Snd.crash(); } }
    }
    else if (e.k === 'drone') { if (e.t < 0) continue; const u0 = pos(LEN / 2, 30); if (!tp) { e.tg = anyBad(); if (!e.tg && e.t > 2) e.dead = 1; } const X = tp ? tp.x : u0.x, Y = tp ? tp.y : u0.y; if (e.t < .55) { e.z = (e.z0 || 40) + e.t * 170; e.x += Math.cos(e.a) * 130 * dt; e.y += Math.sin(e.a) * 130 * dt; } else { const h = Math.hypot(X - e.x, Y - e.y), v = 200 + (e.t - .55) * 1500; if (h < 14 + v * dt) { e.dead = 1; blast(X, Y, e.sp, e.d, .9); } else { e.x += (X - e.x) / h * v * dt; e.y += (Y - e.y) / h * v * dt; e.z += (8 + (tp ? tp.h : 0) - e.z) * Math.min(1, v * dt / h); part('fire', e.x, e.y, 0, 0, .15, 22, 1, e.z - lz(e.x, e.y)); } } }
    else if (e.k === 'strike') { if (tp && e.t < .6) { e.x = tp.x; e.y = tp.y; } if (e.t > .68 && !e.hit) { e.hit = 1; blast(e.x, e.y, e.sp, e.d, 2.1); trauma(.6); flash('#cfeaff', .3); Fx.shock(e.x, e.y, 150, '#6fc8ff'); Fx.spark(e.x, e.y, 16 + lz(e.x, e.y), 16, '#9fe0ff', 1.3); } if (e.t > 1) e.dead = 1; }
    else if (e.k === 'hole') {
      if (e.t < 0) continue; const pw = e.pw || 1;
      for (const c of G.cars) if (c.bad && !c.dead) { const d = e.s - c.s; if (Math.abs(d) < 215 && !c.boss) { c.s += clamp(d, -170 * dt, 170 * dt); c.v = 0; } if (Math.abs(d) < 60) hurt(c, pk() * c.max * (c.boss ? .03 : .3) * pw * dt, 1, 1); }
      const a = rnd(TAU); part('white', e.x + Math.cos(a) * 95, e.y + Math.sin(a) * 95, -Math.cos(a) * 260, -Math.sin(a) * 260, .34, 14, 1, 8); trauma(.02);
      if (e.t > 2.3) { e.dead = 1; for (const c of near(e.x, e.y, 105)) hurt(c, pk() * c.max * (c.boss ? .06 : .75) * pw, 1); explode(e.x, e.y, 2.5); trauma(.8); flash('#c59bff', .35); }
    }
    else if (e.k === 'fuse') { if (Math.random() < dt * 50) { const a = rnd(TAU); part('gold', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70, -Math.cos(a) * 190, -Math.sin(a) * 190, .34, 12, 1, 30); } if (e.t > .78) { e.dead = 1; Snd.at(e.x, e.y); Snd.merge(); Snd.boom(.7); buzz([16, 30, 50]); joy(e.x, e.y, e.col, 26); text(e.x, e.y, KE('융합!', 'FUSION!'), 30, e.col, 96, 'w'); } }
    else if (e.k === 'jet') { const n = Math.floor((e.t - .55) / .055); if (e.t > .55 && n > e.n && n < 15) { e.n = n; const p = pos(e.s + (n - 7) * 34, rnd(-4, 34)); FX.ent.push({ k: 'bombhit', x: p.x, y: p.y, at: .26 }); } if (e.t > 1.9) e.dead = 1; }
    else if (e.k === 'bombhit') { if (e.t > e.at) { e.dead = 1; for (const c of near(e.x, e.y, 46)) hurt(c, pk() * c.max * (c.boss ? .02 : .36), 1); explode(e.x, e.y, 1.25); trauma(.24); } }
  }
  FX.ent = FX.ent.filter(e => !e.dead);
}
const later = (at, f) => at ? FX.ent.push({ k: 'later', at, f }) : f();

/* 직접 쏘기와 긴급 수단 */
function tapFire(x, y, px, py) {
  if (G.mode !== 'play' || G.tapT > 0) return; if (G.ammo < 1) { G.tapT = .35; Act.empty(); return; } if (!load('tapped')) store('tapped', 1);
  const b = Act.aim(); if (!b) { G.tapT = .3; return; } // 조준은 저절로 된다
  G.ammo--; G.tapT = .14; Grow.n('tap'); Silo.fire(b); // 내 발사대가 쏜다(silo.js)
}
const CDT = () => 20 * (1 - P('cool') * .2);
/* 싱크홀 마법. 단추를 톡 치면 가장 막힌 곳에, 끌어서 놓으면 그 자리에 연다. 마법진이 그려지고(긴장) 땅이 열려 빨아들인 뒤 터진다(이완). 직접 쓰면 1.5배 */
const Cast = { on: false, s: null, x: 0, y: 0 }, castAt = (x, y) => { let b = 0, bd = 1e9; for (let s = 60; s < LEN - 40; s += 12) { const p = pos(s, 0), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = s; } } return b; };
const thick = () => { const b = bads().filter(c => c.s > 20); return b.length ? b.reduce((m, o) => { const q = b.filter(z => Math.abs(z.s - o.s) < 150).length; return q > m[1] ? [o, q] : m; }, [b[0], 0])[0].s : null; };
function hole(s, hand) {
  if (G.mode !== 'play') return false; if (G.cd > 0) { Snd.deny(); return false; } s ??= thick(); if (s === null) { Snd.deny(); toast(KE('아직 때릴 정속충이 없다', 'No lane hogs to hit yet')); return false; }
  G.cd = CDT(); const p = pos(s, 0); FX.ent.push({ k: 'hole', s, x: p.x, y: p.y, t: -.6, pw: hand ? 1.5 : 1 }); Snd.at(p.x, p.y); Snd.charge(); buzz([12, 40, 30]); if (hand) text(p.x, p.y, KE('싱크홀!', 'SINKHOLE!'), 28, '#d2a8ff', 80, 'w'); later(.6, () => { Snd.at(p.x, p.y); Snd.hole(); Fx.shock(p.x, p.y, 130, '#a45cff'); }); return true;
}
function skill(k) {
  if (G.mode !== 'play') return; const b = bads().filter(c => c.s > 20);
  if (k === 'ult') {
    if (G.rage < 100) return Snd.deny(); G.rage = 0; Grow.n('ult'); G.ult = 3.2; cam.lines = 1.6; flash('#ff5a2a', .5); buzz([40, 30, 40, 30, 200]); Snd.siren(1); Snd.charge(); Snd.duck(3); slow(.35, .7); cam.f = { x: World.view.tx * 10, y: World.view.tz * 10, z: 1.16, t: 3 }; banner(KE('전 차로 참교육', 'JUSTICE FOR ALL LANES'), KE('유도탄 전탄 발사', 'Full missile salvo'), '#ff4a4a', 1.9); vms(KE('긴급 : 전 차로 참교육 발령', 'EMERGENCY: justice on all lanes')); const n = 38 + P('multi') * 6;
    for (let i = 0; i < n; i++) later(.35 + i * .05, () => { missile(World.view.tx * 10 + rnd(-260, 260), World.view.tz * 10 + rnd(-370, 380), rnd(TAU), anyBad(), (30 + G.wave * 8) * power(), 46, 1.7, '#ff2f2f', { pct: .15, v: 480, z: 620, dz: -1, dive: 1 }); if (i % 3 === 0) Snd.launch(1); }); return;
  }
hole();
}

/* 카드, 소환, 강화, 융합 */
const cost = () => Math.round((90 + G.packs * 10 + G.packs * G.packs * 3.2) * (1 - P('cheap') * .15) * Grow.cheap());   // 카드팩 값
const odds = () => { const l = P('luck') * 2, o = [0, 19 + l * 2.6, 5 + l * 1.5, .9 + l * .42, .08 + l * .09]; o[0] = 100 - o[1] - o[2] - o[3] - o[4]; return o; };
const LMAX = 10, HAND = 10, formOf = lv => lv >= 10 ? 3 : lv >= 6 ? 2 : lv >= 3 ? 1 : 0, lvMul = lv => Math.pow(BAL.lm, lv - 1), upCost = u => Math.round([20, 34, 64, 130, 280][U[u.id].t] * Math.pow(1.34, u.lv - 1)), FORM = ['', KE('1차 진화', 'Evolution 1'), KE('2차 진화', 'Evolution 2'), KE('최종 진화', 'Final Form')];
function put(cell, id, o = {}) { // o: how 연출, holo, lv
  const p = cellXY(cell), t = U[id].t, lv = Math.max(o.lv || 1, !G.demo && !G.daily && Grow.of(id) ? Grow.of(id).lv : 1), fl = o.fz ? .78 : .4, D = G.demo || !o.how ? .3 : fl + .5 + t * .07, u = G.units[cell] = { id, cell, ...p, aim: -Math.PI / 2, av: 0, ch: 0, k: 0, kv: 0, sq: 0, load: 1, drop: D, dropD: D, how: G.demo ? 0 : o.how, smK: fl / D, cd: .5 + rnd(.4), fire: 0, pop: 0, holo: +o.holo || 0, lv, f: formOf(lv), evo: 0 };
  const c = TIERS[t].col; if (!o.how || G.demo) { FX.ring.push({ x: p.x, y: p.y, r: 8, R: 42 + t * 22, t: 0, d: .4, w: 5 + t * 2, c }); return u; }
  { const v = World.view, q = G.sf || { x: v.w / 2, y: v.h * .86 }; G.sf = null; u.fz = o.fz; u.a0 = World.lift(q.x, q.y); u.bend = (p.x > u.a0.x ? -1 : 1) * rnd(40, 95); } Snd.slide(1.5); later(.1, () => Snd.flip()); if (t > 1) Snd.charge();
  later(fl, () => { // 카드가 자리에 꽂히는 순간
    Snd.at(p.x, p.y); Snd.slap(); Snd.thump(1); Snd.boom(.6 + t * .25); buzz([26 + t * 10, 24, 12]); cam.stop = Math.max(cam.stop, .07 + t * .014); Fx.shock(p.x, p.y, 96 + t * 24, c); FX.ring.push({ x: p.x, y: p.y, r: 12, R: 74 + t * 14, t: 0, d: .34, w: 9, c: '#ffffff' });
    for (const q of G.units) if (q && q !== u && !(q.drop > 0) && Math.hypot(q.x - p.x, q.y - p.y) < 130) { q.kv += 15; q.pop = Math.max(q.pop, .1); } // 옆 무기들이 들썩한다
    for (let i = 0; i < 9 + t * 2 && FX.p.length < PMAX; i++) { const a = rnd(TAU), v = rnd(60, 170); FX.p.push({ db: 'chunk|' + pick(['#8b8f94', '#6d7278', '#b9bdc2']), x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20, z: 6 + cz(cell), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(150, 330), t: 0, d: rnd(.5, .85), a: rnd(TAU), b: rnd(TAU), va: rnd(-16, 16), s: rnd(.35, .75) }); }
    for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; part('dust', p.x + Math.cos(q) * 22, p.y + Math.sin(q) * 22, Math.cos(q) * 170, Math.sin(q) * 170, .55, 34, 0, 4, 22); } spark(p.x, p.y, 12 + t * 7, c); if (t > 2) flash(c, .25);
  }); later(fl + .05, () => { Snd.cast(t); }); if (t > 2) later(D + .12, () => { if (G.units[cell] === u) cut(id, u.f, TIERS[t].name + KE(' 소환', ' Summoned'), c); }); return u;
}
function landed(u) { // 소환이 끝나 무기가 땅에 선 순간
  const t = U[u.id].t, c = TIERS[t].col; u.kv = u.how ? -20 - t * 2 : -9; u.pop = u.how ? .22 : 0; for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; part('dust', u.x + Math.cos(q) * 18, u.y + Math.sin(q) * 18, Math.cos(q) * 110, Math.sin(q) * 110, .5, 36, 0, 4, 16); } if (G.demo) return;
  if (u.how) { for (let i = 0; i < 18 + t * 5 && FX.p.length < PMAX; i++) { const q = rnd(TAU), v = rnd(60, 230); FX.p.push({ db: 'chunk|' + (i % 3 ? c : '#fff6dc'), x: u.x + rnd(-16, 16), y: u.y + rnd(-22, 22), z: 8 + cz(u.cell), vx: Math.cos(q) * v, vy: Math.sin(q) * v, vz: rnd(160, 420), t: 0, d: rnd(.6, 1.1), a: rnd(TAU), b: rnd(TAU), va: rnd(-18, 18), s: rnd(.35, .8) }); } // 다 쓴 카드가 조각나 흩어진다
    FX.ring.push({ x: u.x, y: u.y, r: 8, R: 52 + t * 24, t: 0, d: .42, w: 6 + t * 2, c }); for (let i = 0; i < 8 + t * 9; i++) spark(u.x, u.y, 1, c); text(u.x, u.y, U[u.id].name, 16 + t * 2, c, 62); Snd.summon(t); trauma(.1 + t * .13); buzz(12 + t * 16); if (t > 2) { flash(c, .3); Snd.boom(1.6); } }
}
function cut(id, f, title, c) { if (!G.demo) G.cut = { img: Models.snap(id, f), title, name: U[id].name, c, t: 0, d: 1.5 }; }
function levelUp(u, free) { // 3·6·10레벨에서 겉모습이 바뀐다
  if (u.lv >= LMAX) return false; u.lv++; const nf = formOf(u.lv), c = TIERS[U[u.id].t].col; u.pop = .2; FX.ring.push({ x: u.x, y: u.y, r: 6, R: 46, t: 0, d: .4, w: 5, c: '#ffd21f' }); text(u.x, u.y, 'Lv.' + u.lv, 18, '#ffe14d', 58);
  if (nf > formOf(u.lv - 1)) { u.evo = 1.15; u.nf = nf; Snd.evolve(nf); if (nf > 2) { cut(u.id, nf, FORM[nf], '#ffd21f'); slow(.35, .9); } else { flash(c, .16); text(u.x, u.y, FORM[nf] + '!', 24, '#ffd21f', 84, 'w'); } } else { Snd.level(u.lv); buzz(14); for (let i = 0; i < 10; i++) spark(u.x, u.y, 1, '#ffd21f'); } return true;
}
function upgrade(i = G.sel) { const u = G.units[i]; if (G.mode !== 'play' || !u) return; if (u.lv >= LMAX) return toast(KE('이미 최종 진화', 'Already in final form')); const c = upCost(u); if (G.gold < c) { Snd.deny(); return toast(KE('코인 ', 'Need ') + c + KE(' 필요', ' coins')); } G.gold -= c; G.sp = (G.sp || 0) + c; levelUp(u); ui(); }
// 카드팩: 5장. 마지막 장은 희귀 이상 확정, 8팩 동안 레전드리가 없으면 확정, 4%는 홀로그램(피해 1.5배), 0.6%는 황금(2.2배)
const PITY = 8, rollFin = () => { const x = Math.random(); return x < .006 ? 2 : x < .046 ? 1 : 0; }, drawTier = min => { let o = odds().map((v, t) => t < min ? 0 : v), x = rnd(o.reduce((a, b) => a + b)), t = 0; while (t < 4 && (x -= o[t]) > 0) t++; return t; };
const card = (min = 0) => { const t = drawTier(min); return { id: pick(UNITS.filter(u => u.t === t)).id, holo: rollFin() }; };
function deckCard(min) { // 전투 중 팩: 내 덱에서 등급 확률대로 뽑는다. 종류가 4개보다 적으면 기본 무기로 채운다
  const L = (G.daily ? G.daily.deck : Vault.deck()).map(unck), o = odds(); for (const u of UNITS) { if (new Set(L.map(c => c.id)).size >= 4) break; if (!L.some(c => c.id === u.id)) L.push({ id: u.id, holo: 0 }); }
  if (!freeCells().length && Math.random() < .5) { const F = G.units.filter(u => u && u.lv < LMAX && U[u.id].t >= min && L.some(c => c.id === u.id)); if (F.length) { const u = pick(F); return { id: u.id, holo: Math.max(L.find(c => c.id === u.id).holo | 0, rollFin()) }; } } // 자리가 다 차면 놓아 둔 무기가 더 잘 나온다. 겹치면 바로 레벨이 오른다
  let x = rnd(L.reduce((a, c) => a + o[U[c.id].t], 0)), c = L[0]; for (c of L) if ((x -= o[U[c.id].t]) <= 0) break; return { id: c.id, holo: Math.max(c.holo | 0, rollFin()) };
}
function rollPack() { G.packs++; if (!G.demo) Vault.prog('packs', 1); const last = ++G.pity >= PITY, a = [0, 0, 0, 0, last ? 3 : 1].map((m, i) => i < 4 ? deckCard(m) : card(m)).sort((x, y) => U[x.id].t - U[y.id].t); if (U[a[4].id].t > 2) G.pity = 0; for (const c of a) c.fresh = G.daily ? false : collect(c); return a; }
const cashV = c => Math.max(1, Math.round(sellV({ id: c.id }) / 2)); // 손패 카드 값: 팩을 사서 되파는 게 이득이 되지 않게 절반
const earn = v => { G.gold += v; G.sp = (G.sp || 0) - v; }; // 판 값. 이번 구간에 쓴 코인에서 뺀다
function buyPack() { const c = cost(); if (G.gold < c) return null; G.gold -= c; G.sp = (G.sp || 0) + c; const a = rollPack(); mid(a); return a; }
function playCard(c, cell) { // 빈자리: 소환 / 같은 무기: 강화 / 다른 무기: 제물 삼아 교체(레벨 절반 계승)
  const u = G.units[cell]; if (!u) return put(cell, c.id, { how: 1, holo: c.holo });
  if (u.id === c.id) { if ((c.holo | 0) > u.holo) { u.holo = c.holo; Snd.clear(); } if (u.lv >= LMAX) { earn(cashV(c)); toast(KE('최대 레벨. 코인으로 바꿨다', 'Max level. Traded for coins')); return u; } u.feed = .5; u.feedH = c.holo; u.ch = 1; Snd.at(u.x, u.y); Snd.charge(); later(.46, () => { if (!levelUp(u, 1)) earn(cashV(c)); u.kv += 34; Snd.at(u.x, u.y); Snd.merge(); Snd.slap(); buzz([10, 20, 25]); joy(u.x, u.y, TIERS[U[u.id].t].col, 14); text(u.x, u.y, KE('합체!', 'MERGED!'), 24, '#ffe14d', 84, 'w'); }); return u; }
  earn(sellV({ id: u.id })); beam(u.x, u.y, u.x, u.y - 1, 9, '#ff3b2e', .3); return put(cell, c.id, { how: 1, holo: c.holo, lv: Math.ceil(u.lv / 2) });
}
/* 합치기의 이완: 고리가 퍼지고 색종이가 튄다. 화면은 흔들지 않는다 */
function joy(x, y, col, n) {
  FX.ring.push({ x, y, r: 10, R: 78, t: 0, d: .42, w: 8, c: col }, { x, y, r: 4, R: 48, t: -.08, d: .4, w: 5, c: '#ffffff' }); spark(x, y, 10, col, 24);
  for (let i = 0; i < n && FX.p.length < PMAX; i++) { const a = i / n * TAU + rnd(-.2, .2), v = rnd(70, 170); FX.p.push({ db: 'chunk|' + pick(['#ff5a6e', '#ffd21f', '#5cc8ff', '#7dffb0', '#c08bff', '#ffffff']), x, y, z: 26 + lz(x, y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(180, 330), a: rnd(TAU), b: rnd(TAU), va: rnd(-14, 14), s: rnd(.35, .7), t: 0, d: rnd(.8, 1.3) }); }
}
function place(c) { // 알아서 놓기: 빈자리 → 같은 무기 강화 → 약한 무기 교체 → 코인
  const t = U[c.id].t, free = freeCells().sort((a, b) => !!spotOf(a) - !!spotOf(b) || a - b); if (free.length) return playCard(c, free[0]); // 명당은 맨 나중에 채운다. 직접 놓을 몫으로 남겨 둔다
  const same = G.units.filter(u => u && u.id === c.id && u.lv < LMAX).sort((a, b) => b.lv - a.lv)[0]; if (same) return playCard(c, same.cell);
  const pw = u => U[u.id].t * 3 + (u.lv || 1) + (u.holo | 0), lo = G.units.filter(u => u).sort((a, b) => pw(a) - pw(b))[0]; if (pw(lo) < t * 3 + 1) playCard(c, lo.cell); else earn(cashV(c));
}
/* 던지기: 카드를 도로에 떨어뜨리면 무기가 되는 대신 그 자리에서 한 번 터진다. 효과는 부대마다 다르다 */
const TOSS = [{ n: KE('폭탄', 'Bomb'), d: KE('넓게 터진다', 'Wide explosion'), r: 84 }, { n: KE('감전', 'Shock'), d: KE('멈추고 더 아프게 맞는다', 'Stops them and makes hits hurt more'), r: 118 }, { n: KE('밀치기', 'Shove'), d: KE('1차로 밖으로 쫓아낸다', 'Kicks them out of the fast lane'), r: 112 }];
const tossOf = c => { const q = Math.max(0, squadOf(c.id)), t = U[c.id].t, k = (1 + (c.holo | 0) * .25) / (1 + Math.max(0, G.wave - 3) * .07); return { q, ...TOSS[q], r: TOSS[q].r + t * 15, p: [[.5, .65, .85, 1.1, 1.5], [.12, .16, .22, .3, .4], [.2, .26, .34, .45, .6]][q][t] * k, sec: 1.8 + t * .5 }; };
function toss(c, x, y) {
  const T = tossOf(c), t = U[c.id].t, col = SQUAD[T.q].col, pt = { x, y }; Snd.flip(); if (t > 1) Snd.charge(); buzz(10); Grow.n('toss'); FX.ent.push({ k: 'toss', c, x, y, t: 0, r: T.r, col, rot: rnd(TAU) }); if (!load('threw')) store('threw', 1);
  later(TOSST, () => { // 꽂히는 순간
    Snd.at(x, y); Snd.slap(); Snd.thump(1); trauma(.45 + t * .1); buzz(30 + t * 14); halt(.08 + t * .015); Fx.shock(x, y, T.r * 1.15, col); spark(x, y, 16 + t * 5, col); if (t > 2) flash(col, .3);
    HIT = pt; const L = near(x, y, T.r); let n = 0; for (const o of L) { const p = pos(o.s, o.off), big = o.boss || o.bk; n++;
      if (T.q === 1) { o.mark = Math.max(o.mark, T.sec + 1.5); if (!big) o.held = Math.max(o.held || 0, T.sec); Fx.bolt(x, y, 60 + lz(x, y), p.x, p.y, 10 + p.h, '#7fdcff', .3); }
      if (T.q === 2 && !big && !o.wide) { o.brk = .3; if (o.pm) { o.offT = 62; o.lc = 3; } else if (o.lane < 2) { o.from = o.lane; o.lane = 2; o.drift = 190; } o.v *= .6; }
      hurt(o, T.p * o.max * (big ? .1 : 1) * Grow.toss(), 1); }
    HIT = null; if (T.q === 0) explode(x, y, 1.5 + t * .3); else if (T.q === 1) { Snd.zap(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rnd(.6); Fx.bolt(x, y, 8 + lz(x, y), x + Math.cos(a) * T.r * .8, y + Math.sin(a) * T.r * .8, 8 + lz(x, y), '#9fe8ff', .26); } } else { Snd.crash(); G.life = Math.min(100, G.life + 2 + t); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; part('dust', x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(a) * 240, Math.sin(a) * 240, .5, 38, 0, 5, 20); } }
    text(x, y, n ? T.n + '! ' + n + KE('대', ' hit') : T.n + '!', 26 + t * 2, '#fff', 70, 'w');
  });
}
const TOSST = .4;
function drawDeck() { if (!G.pile || !G.pile.length || G.hand.length >= HAND) return; const c = unck(G.pile.shift()); G.hand.push(c); Snd.flip(); toast(KE('내 덱에서 ', 'From your deck: ') + finName(c) + KE(' 도착', '')); }
const squadTick = () => { G.sq = squadCount(G.units); G.sqb = G.sq.map(SQB); };
function toHand(c) { if (G.hand.length < HAND) { G.hand.push(c); return true; } place(c); return false; }
function merge(id, to) { // 융합: 진화 전의 같은 무기 3개를 합쳐 한 등급 위로. 무엇이 될지는 띠(flow.js)에서 고른다. 홀로그램은 물려받는다
  if (U[id].t > 3) return false; const a = G.units.filter(u => u && u.id === id && u.lv < 3 && u.drop <= 0).slice(0, 3); if (a.length < 3) return false; const h = Math.max(...a.map(u => u.holo | 0)), lv = Math.max(...a.map(u => u.lv)), at = (a.find(u => spotOf(u.cell)) || a[0]).cell, p = cellXY(at); // 셋 중 명당에 선 무기가 있으면 그 자리에서 합쳐진다
 
  FX.ent.push({ k: 'fuse', t: 0, x: p.x, y: p.y, h: cz(at), col: TIERS[U[id].t + 1].col, L: a.map(u => ({ x: u.x, y: u.y, h: cz(u.cell), k: 'tcard|' + id + '|' + (u.holo ? 1 : 0) })) }); Snd.charge(); for (const u of a) G.units[u.cell] = null; put(at, to || pick(UNITS.filter(u => u.t === U[id].t + 1)).id, { how: 1, holo: h, lv, fz: 1 }); G.sel = -1; ui(); return true;
}
const sellV = u => Math.round([8, 26, 80, 250, 800][U[u.id].t] * Math.pow(1.35, (u.lv || 1) - 1));
function sell(i) { const u = G.units[i]; if (!u) return; earn(sellV(u)); G.units[i] = null; coins(u.x, u.y, 5); Snd.coin(); G.sel = -1; ui(); }

/* ---------- 6) 이펙트와 카메라 연출 ---------- */
const PMAX = 1000;
function part(tex, x, y, vx, vy, d, r, add, z = 10, vz = 0) { Fx.part(tex, x, y, vx, vy, d, r, add, z + lz(x, y), vz); }
function spark(x, y, n, col = '#ffc46b', z = 12) { Fx.spark(x, y, z + lz(x, y), n, col); }
function splash(x, y, k = 1) { // 물에 떨어졌다: 물기둥, 물방울, 번지는 물결
  const z = REL.wy * 10 - gz(x, y) * 10; Snd.at(x, y); Snd.skid(); Fx.steam(x, y, z + 8, 1.5 * k); Fx.shock(x, y, 74 * k, '#dff8ff', z + 4); if (k > .8) later(.18, () => Fx.shock(x, y, 110 * k, '#bfeeff', z + 4));
  for (let i = 0; i < (World.low ? 7 : 16) * k; i++) { const a = rnd(TAU), v = rnd(20, 120) * k; Fx.streak(x, y, z + 6, Math.cos(a) * v, Math.sin(a) * v, rnd(170, 460) * Math.sqrt(k), rnd(.45, .9), 9, i % 3 ? '#e8fbff' : '#8fdcff'); }
}
function dust(c) { const p = pos(c.s, c.off); part('dust', p.x - Math.cos(p.a) * 18, p.y - Math.sin(p.a) * 18, 0, 0, .6, 26, 0, 4, 14); }
function debris(x, y, col, n, ax = 0, ay = 0) { const z = 8 + lz(x, y); for (let i = 0; i < n && FX.p.length < PMAX; i++) { const a = rnd(TAU), v = rnd(50, 230); FX.p.push({ db: i % 4 === 0 ? 'tire' : 'chunk|' + (i % 3 ? col : '#c9d2d5'), x, y, z, vx: Math.cos(a) * v + ax * 130, vy: Math.sin(a) * v + ay * 130, vz: rnd(160, 460), t: 0, d: rnd(1, 1.9), a: rnd(TAU), b: rnd(TAU), va: rnd(-15, 15), s: rnd(.5, 1.3) }); } }
function coins(x, y, n) { if (G.demo) return; for (let i = 0; i < n && FX.p.length < PMAX; i++) FX.p.push({ coin: 1, x, y, z: 14 + lz(x, y), vx: rnd(-60, 60), vy: rnd(-60, 60), vz: rnd(120, 260), t: -i * .025, d: .8 }); }
function driver(x, y, sure) { if (sure || (Math.random() < .5 && FX.p.filter(p => p.man).length < 4)) FX.p.push({ man: 1, x, y, z: 60 + lz(x, y), vx: rnd(-26, 26), vy: rnd(-14, 14), vz: 40, t: 0, d: 2.4, txt: pick([KE('죄송합니다', 'Sorry!'), KE('2차로 갈게요', `I'll move over`), KE('몰랐어요', `I didn't know`), KE('반성합니다', 'My bad'), KE('비켜드릴걸', `Should've moved over`)]) }); }
function explode(x, y, z) {
  Snd.at(x, y); Snd.boom(z); Fx.boom(x, y, 14 + lz(x, y), z);
  if (!G.demo) { const k = Math.min(.5, .22 * z); cam.e = Math.min(1, cam.e + k); cam.hx += (x - cam.hx) * k * 1.4; cam.hy += (y - cam.hy) * k * 1.4; }
}
function mushroom(x, y) { // 버섯구름: 불기둥이 솟고 갓이 말려 올라간다
  const h = lz(x, y); for (let i = 0; i < 9; i++) later(i * .045, () => Fx.flame(x + rnd(-10, 10), y + rnd(-6, 6), h + 20 + i * 17, 0, 0, 120, .75, 62));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; later(.2 + (i % 3) * .06, () => { Fx.flame(x + Math.cos(a) * 26, y + Math.sin(a) * 20, h + 165, Math.cos(a) * 110, Math.sin(a) * 90, 46, .85, 66); part('smoke', x + Math.cos(a) * 30, y + Math.sin(a) * 24, Math.cos(a) * 90, Math.sin(a) * 70, 1.7, 62, 0, 172, 34); }); }
}
const beam = (x, y, X, Y, w, c, d, z = 26, Z = 10) => { FX.beam.push({ x, y, z: z + lz(x, y), X, Y, Z: Z + lz(X, Y), w: w * .6, c, d, t: 0 }); };
function text(x, y, s, z, c, h = 30, k) { h += lz(x, y); for (const o of FX.text) if (o.t < .3 && Math.abs(o.x - x) < 45 && Math.abs(o.y - y) < 30 && Math.abs(o.h - h) < 26) { if (k === 'n') return; if (k && k === o.k) { if (k === 'c') { o.s = s; o.t = .03; } return; } h += 32; } if (FX.text.length < 26) FX.text.push({ x, y, h, s, z, c, k, vx: k ? rnd(-34, 34) : 0, r: k ? rnd(-.2, .2) : 0, t: 0, d: k === 'n' ? .62 : z > 16 ? .95 : .7 }); }
const busy = () => !!hold.c || drag.on || G.sel >= 0 || World.moved() || Mgr.open || Board.on; // 손대는 중에는 연출 카메라를 멈춘다
function banner(a, b, c, d) { if (G.banner && G.banner.d > d && G.banner.t < .8) return; G.banner = { a, b, c, d, t: 0 }; }
/* 흔들림: 어지럽지 않게. 작은 폭발은 흔들지 않고, 큰 한 방만 짧게. 잇달아 터져도 쌓이지 않고 0.6초에 한 번만. shake: 0 끔, 1 약하게(기본), 2 보통 */
let shake = 1; // 저장된 값은 ui.js가 읽는다
const trauma = v => { if (v >= .45) buzz(Math.round(v * 45)); if (v < .4 || !shake || reduce || G.demo || (v < .8 && camT - (cam.shT ?? -9) < .6)) return; cam.shT = camT; cam.tr = Math.max(cam.tr, v * (shake > 1 ? .55 : .34)); };
const flash = (c, a) => { if (!reduce && !G.demo) { cam.flash = Math.max(cam.flash, a); cam.flashC = c; } };
const slow = (v, t) => { if (!G.demo) { cam.slow = v; cam.slowT = t; } };
const focus = (o, z, t) => { if (!reduce && !G.demo) { const p = o.s !== undefined ? pos(Math.max(120, o.s), o.off) : o; cam.f = { o, z, t, x: p.x, y: p.y }; } };
const punch = (x, y, k) => { if (!reduce) { cam.kx += clamp(x, -200, 200) * k; cam.ky += clamp(y, -300, 300) * k; } };
function fxTick(dt, real) {
  const age = a => a.filter(e => (e.t += dt) < e.d);
  for (const p of FX.p) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += (p.vz || 0) * dt; const f = Math.pow(p.sp ? .95 : p.db ? .99 : p.man ? .99 : .94, dt * 60); p.vx *= f; p.vy *= f;
    if (p.db || p.sp || p.coin) { p.vz -= 820 * dt; if (p.db) { p.a += p.va * dt; p.b += p.va * .7 * dt; } const fl = 3 + fz(p.x, p.y, p.z); if (p.db && REL && fl < -8 + (p.f0 ??= p.z)) p.d = Math.max(p.d, p.t + .25); if (p.z < fl && p.db && wet(p.x, p.y) && p.z < (REL.wy + 1) * 10) { p.t = 9; if (Math.random() < .4) splash(p.x, p.y, .4); } else if (p.z < fl) { p.z = fl; p.vz *= -.42; p.vx *= .65; p.vy *= .65; if (p.db) p.va *= .5; } } else if (p.man) p.vz = Math.max(-26, p.vz - 90 * dt); else p.vz *= f;
  }
  FX.p = age(FX.p); FX.text = age(FX.text); Fx.tick(dt);
  for (const c of G.cars) if (c.bad || c.bk) spring(c, dt);
  for (const e of FX.crush) if ((e.t += dt ? real : 0) >= e.d) { e.dead = 1; e.f(); } FX.crush = FX.crush.filter(e => !e.dead);
  for (const w of FX.wreck) { w.st ??= 0; w.sv ??= 0; w.sv += (-300 * w.st - 13 * w.sv) * dt; w.st += w.sv * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt; w.vz -= 720 * dt; w.rx += w.wx * dt; w.a += w.wy * dt; w.rz += w.wz * dt; if (Math.random() < dt * 45) { const zz = w.z - lz(w.x, w.y); part('smoke', w.x, w.y, 0, 0, .8, 30, 0, zz); part('fire', w.x, w.y, 0, 0, .3, 26, 1, zz); } const fl = REL ? fz(w.x, w.y, w.z) : lz(w.x, w.y); if (w.z < 2 + fl) { w.dead = 1; if (REL && w.z < lz(w.x, w.y) - 20) { if (wet(w.x, w.y)) splash(w.x, w.y, 1.6); } else if (REL && wet(w.x, w.y) && fl < (REL.wy + .5) * 10) splash(w.x, w.y, w.c.boss ? 3 : 1.7); else explode(w.x, w.y, w.c.boss ? 2.2 : .9); trauma(.12); } } FX.wreck = FX.wreck.filter(w => !w.dead);
  if (G.banner && (G.banner.t += real) > G.banner.d) G.banner = null; if (G.cut && (G.cut.t += real) > G.cut.d) G.cut = null; if (G.rep && (G.rep.t += real) > G.rep.d) G.rep = null;
  cam.tr = Math.max(0, cam.tr - real * 1.5); const k = Math.pow(.0009, real); cam.kx *= k; cam.ky *= k; if (cam.f) { cam.f.t -= real; const o = cam.f.o; if (o && o.s !== undefined && !o.dead) { const p = pos(Math.max(120, o.s), o.off); cam.f.x = p.x; cam.f.y = p.y; } if (cam.f.t < 0) cam.f = null; }
  cam.flash = Math.max(0, cam.flash - real * 2.2); if (G.ult > 0) G.ult -= real; cam.bars += ((G.ult > 0 ? 1 : 0) - cam.bars) * Math.min(1, real * 9); camT += real; cam.lines = Math.max(0, cam.lines - real * 2.6); cam.e = Math.max(0, cam.e - real * .55);
  { const wz = G.worst, on = !reduce && !G.demo && G.mode === 'play' && !busy(); if (on && cam.e < .25 && wz && !wz.dead && wz.s > 80) { const p = pos(wz.s, wz.off); cam.hx += (p.x - cam.hx) * real * .8; cam.hy += (p.y - cam.hy) * real * .8; } cam.act = 0; }
  World.aim(cam, real, camT);
}
let camT = 0;

/* ---------- 7) 그리기: 입체 장면은 Models.put, 글자는 위에 겹친 2D 캔버스 ---------- */
const cv = $('stage'), g = cv.getContext('2d'); let SC = 1, KV = 1, OX = 0, OY = 0; // OX, OY: 540x560 기준 화면 바깥 여백
const at2 = (x, y, z) => { const p = World.project(x, y, z); return { x: p.x / KV - OX, y: p.y / KV - OY }; };
function label(x, y, s, z, col, back) { if (y > H + OY || y < -OY) return; g.font = z + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width / 2; x = clamp(x, w + 8 - OX, W + OX - w - 8); y = clamp(y, 12 - OY, H + OY - 12); if (back) { g.fillStyle = back; g.beginPath(); g.roundRect(x - w - 7, y - z * .75, w * 2 + 14, z * 1.5, 6); g.fill(); g.beginPath(); g.moveTo(x - 5, y + z * .7); g.lineTo(x + 5, y + z * .7); g.lineTo(x, y + z * .7 + 7); g.fill(); g.fillStyle = col; g.fillText(s, x, y + 1); } else { g.lineWidth = z * .26; g.lineJoin = 'round'; g.strokeStyle = '#14181a'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); } }
const LUM = { horn: 1, beam: 1, zap: 1, rail: 1, laser: 1 }; // 쏘기 전 빛이 모이는 무기(기계식은 부품만 움직인다)
const CP = () => { if (CP.c) return CP.c; const c = CP.c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; const q = (r, a, b) => { const l = x.createLinearGradient(12, 6, 52, 60); l.addColorStop(0, a); l.addColorStop(1, b); x.fillStyle = l; x.beginPath(); x.arc(32, 32, r, 0, TAU); x.fill(); }; q(31, '#8a5200', '#5c3300'); q(28, '#fff0a0', '#e08c06'); q(22, '#d98a08', '#ffd84a'); q(20, '#ffd23c', '#f0a010'); x.lineWidth = 5; x.lineJoin = 'round'; for (const y of [27, 38]) { x.strokeStyle = '#b36a00'; x.beginPath(); x.moveTo(22, y + 6); x.lineTo(32, y - 3); x.lineTo(42, y + 6); x.stroke(); x.strokeStyle = '#fff3b0'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(22, y + 4.6); x.lineTo(32, y - 4.4); x.lineTo(42, y + 4.6); x.stroke(); x.lineWidth = 5; } return c; }; // 튀는 코인 그림
const M3 = Models.put, tint = (m, c, o) => { m.material.color.set(c); m.material.opacity = o; return m; };
const HUE = Array.from({ length: 24 }, (_, i) => '#' + new THREE.Color().setHSL(i / 24, 1, .62).convertLinearToSRGB().getHexString()); // 홀로그램 빛
const SG = {}; function sign80(s) { // 정속충 머리 위 표지판
  if (SG[s]) return SG[s]; const c = document.createElement('canvas'), z = c.width = c.height = 128, x = c.getContext('2d'), R = (r, f) => { x.beginPath(); x.arc(64, 62, r, 0, TAU); x.fillStyle = f; x.fill(); }, G2 = (a, b) => { const q = x.createLinearGradient(20, 10, 90, 118); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 8; x.shadowOffsetY = 4; R(54, '#3a0906'); x.shadowColor = 'transparent'; R(51, G2('#ff6a4d', '#b90f08')); R(37, G2('#ffffff', '#d5dbe0')); x.lineWidth = 2.5; x.strokeStyle = 'rgba(120,10,5,.55)'; x.stroke(); x.beginPath(); x.ellipse(50, 30, 30, 13, -.5, 0, TAU); x.fillStyle = 'rgba(255,255,255,.28)'; x.fill();
  x.font = (s === '80' ? 50 : 54) + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#15181c'; x.fillText(s, 64, 65); return SG[s] = c;
}
const under = s => REL && Relief.under(s / 10); // 위쪽 도로에 가려지는 구간인가
function drawCar(c) {
  if (REL) Models.xray((c.bad || c.bk) && under(c.s)); // 고가 밑의 정속충과 보스는 빗금 그림자로 비쳐 보인다
  if ((c.bk || c.old) && Boss.draw(c)) return;
  const p = pos(c.s, c.off), h = c.ph0 = p.h, tl = LG || REL ? p.sl : 0; c.px = p.x; c.py = p.y; const ry = -(p.a + (c.yaw || 0) + (c.type === 'camper' ? Math.sin(G.t * 2 + c.ph) * .05 : 0)), m = M3('car|' + c.kind + '|' + c.col, p.x, p.y, 1 + h, ry); if (c.flash > 0) { m.material = Models.mats.hit; m.position.y += .15; }
  if (!c.pm) { c.rl = (c.rl || 0) + ((c.yaw || 0) * .55 - (c.rl || 0)) * .14; m.rotation.x = c.rl; c.pt = (c.pt || 0) + ((c.brk > 0 ? -.05 : c.boost > 0 ? .05 : 0) - (c.pt || 0)) * .12; m.rotation.z = c.pt + Math.atan(tl); m.position.y += Math.abs(Math.sin(G.t * 11 + c.ph)) * .035; }
  if (c.pm) { m.scale.setScalar(1.45); if (c.rev) m.rotation.y += Math.PI; m.rotation.z = Math.atan(tl) * (c.rev ? -1 : 1); m.rotation.x = Math.sin(G.t * 9 + c.ph) * .1; }
  c.pa = p.a; if (c.sq || c.nx || c.ny || c.rx) { squash(m, c.sq); m.position.x += c.nx / 10; m.position.z += c.ny / 10; m.rotation.x += c.rx; }
  const ca = Math.cos(p.a), sa = Math.sin(p.a), L = c.len / 2, bk = (k, r, R, Gc, B, a, z = 9) => Fx.flare(p.x - ca * (L + 1) - sa * k * c.w * .34, p.y - sa * (L + 1) + ca * k * c.w * .34, z + h - (L + 1) * tl, r * 1.3, R, Gc, B, a, 0);
  if (MAP.night) { for (const k of [-1, 1]) Parts.pt(1, p.x + ca * (L + 2) - sa * k * c.w * .32, p.y + sa * (L + 2) + ca * k * c.w * .32, 7 + h + (L + 2) * tl, 15, 1, .93, .7, .9); Fx.pool(p.x + ca * (L + 24), p.y + sa * (L + 24), 2 + h + (L + 24) * tl, 36, 1, .85, .5, .5); if (!(c.brk > 0)) { bk(1, 12, 1, .1, .08, .7); bk(-1, 12, 1, .1, .08, .7); } }
  if (c.brk > 0) { bk(1, 26, 1, .07, .03, 1); bk(-1, 26, 1, .07, .03, 1); Fx.pool(p.x - ca * (L + 14), p.y - sa * (L + 14), 1.5 + h - (L + 14) * tl, 28, 1, .06, .02, .6); }
  if (c.honk > 0) for (const k of [-1, 1]) Parts.pt(1, p.x + ca * (L + 5) - sa * k * 6, p.y + sa * (L + 5) + ca * k * 6, 8 + h + (L + 5) * tl, 44, 1, .95, .6, .9);
  if (c.boost > 0 && c.v > 120) Fx.flow(p.x - ca * (L + 26), p.y - sa * (L + 26), 3 + h - (L + 26) * tl, 62, 24, p.a, '#8dffc4', Math.min(.9, c.boost)); // 뚫린 길을 달리는 바람
  if (c.bad) { const e = c.boss ? 20 : 12; Fx.mark(p.x, p.y, 1.8 + h, L + e, c.w * .5 + e * .85, p.a + (c.yaw || 0), c.boss ? '#ff9a10' : '#ff2010', .85 + .15 * Math.sin(G.t * 7 + c.ph), (c.ph % 1 + 1) % 1); if (c.mark > 0) Fx.glow(p.x, p.y, L + 16, '#eaf4ff', Math.min(1, c.mark), 'target', 3 + h); }
}
let UH = 0; const uM = (k, x, y, z = 0, ...a) => Models.put(k, x, y, z + UH, ...a), uP = (add, x, y, z, ...a) => Parts.pt(add, x, y, z + UH, ...a), uG = (x, y, r, c, a, k, z = 3) => Fx.glow(x, y, r, c, a, k, z + UH), uL = (x, y, z, ...a) => Fx.pillar(x, y, z + UH, ...a); // 무기 자리 높이를 더해 그린다
function scene3d() {
  const t = G.t; World.setHeat(heatV);
  for (const c of G.cars) if (!c.dead) drawCar(c); Models.xray(false);
  const wz = G.worst; if (wz && !wz.dead) { const A = around(wz, wz.lane), n = Math.min(340, A.gf - 14, LEN - wz.s); for (let k = 0; k < n; k += 50) { const p = pos(wz.s + wz.len / 2 + 34 + k, wz.lane * LANE); Fx.flow(p.x, p.y, 2 + p.h, 64, 26, p.a, '#35ff8a', .95 - k / n * .5); } }
  // 무기
  for (let i = 0; i < G.units.length; i++) {
    const u = G.units[i]; UH = cz(i); if (i === G.sel || i === drag.over) { uG(CELLS[i].x, CELLS[i].y, 40, '#ffd21f', 1, 'select', 7); if (u && U[u.id].r && i === G.sel) uG(u.x, u.y, stat(u).r, '#ffb42a', .72, 'range'); }
    { const sp = !G.demo && G.mode !== 'cine' && openCell(i) && spotOf(i); if (sp) { const q = !u || hold.c; uG(CELLS[i].x, CELLS[i].y, q ? 34 : 30, sp.col, q ? .8 + .2 * Math.sin(t * 3 + i) : .42, 'aura', 6); if (!u) uL(CELLS[i].x, CELLS[i].y, 4, hold.c ? 120 : 62, 34, sp.col, hold.c ? .6 : .3); } }
    if (hold.c && openCell(i)) { const same = u && u.id === hold.c.id, c = !u ? '#7dffb0' : same ? '#ffd21f' : '#ff5a4a', a = i === hold.over; if (!u || same || a) { uG(CELLS[i].x, CELLS[i].y, a ? 46 : 32 + 2 * Math.sin(t * 6), c, a ? 1 : .85, a ? 'target' : 'select', 7); if (a) uL(CELLS[i].x, CELLS[i].y, 4, 170, 46, c, .8); } } if (!u) continue;
    const T = U[u.id].t, F = u.f, col = TIERS[T].col, lift = drag.on && drag.from === i, x = lift ? drag.x : u.x + (u.ox || 0), y = lift ? drag.y : u.y + (u.oy || 0), fly = Arms.FLY(u, t);
    const left = Math.max(0, u.drop) / u.dropD, fall = u.how ? 0 : left, sum = u.how && left > 0 ? 1 - left : 1, rs = sum < 1 ? clamp((sum - u.smK - .1) / (.84 - u.smK), 0, 1) : 1, rise = rs >= 1 ? 1 : rs <= 0 ? 0 : 1 + 2.4 * Math.pow(rs - 1, 3) + 1.4 * Math.pow(rs - 1, 2), ev = u.evo > 0 ? 1 - u.evo / 1.15 : 0, dz = fall ? (1 - (1 - fall) * (1 - fall)) * 170 : 0, h = 4 + fly + dz + (lift ? 16 + lz(x, y) - UH : 0) - (1 - rise) * 44 + (sum < 1 ? Math.sin(rs * Math.PI) * 34 : 0) + Math.sin(ev * Math.PI) * 22, sh = u.ch * u.ch * (T > 1 ? .5 : .25);
    if (sum < 1) { // 소환 한 번에: 손패에서 살짝 당겼다가(긴장) 휙 돌며 날아와 → 팍 꽂히고 → 문양이 도장처럼 팡 찍히며 → 무기가 튀어 오른다(이완)
      const SL = u.smK, key = 'tcard|' + u.id + '|' + (u.holo | 0), b = clamp((sum - SL) / .13, 0, 1), o = 1 - clamp((sum - .82) / .18, 0, 1);
      if (sum < SL) { if (!u.fz) {
        const a = sum / SL, q = a < .2 ? -.035 * Math.sin(a / .2 * Math.PI) : Math.pow((a - .2) / .8, 1.9), A = u.a0, e = 1 - q, hw = gz(u.x, u.y) + (UH + 8) / 10, at = q => { const e = 1 - q, up = 4 * q * e; return [A.x * e + u.x * q + u.bend * up, A.y * e + u.y * q - 26 * up, A.h * e + hw * q + up * 5.5]; }, [X, Y, H] = at(q), z = (H - gz(X, Y)) * 10;
        const m = M3(key, X, Y, z, q * TAU * 2 * Math.sign(-u.bend), 1.5 + .25 * Math.sin(clamp(q, 0, 1) * Math.PI)); m.rotation.x = .74 * (1 - Math.pow(clamp(q, 0, 1), 3)); m.rotation.z = Math.sin(clamp(q, 0, 1) * Math.PI) * .55 * Math.sign(u.bend); m.scale.x *= 1 - .1 * q; m.scale.z *= 1 + .22 * q * e * 4;
        if (q > .04) { const [x1, y1, h1] = at(q - .05), f = 3.2; for (let k = 0; k < (World.low ? 1 : 3); k++) Fx.streak(X + rnd(-11, 11), Y + rnd(-11, 11), z + rnd(-5, 5), (x1 - X) * f, (y1 - Y) * f, (h1 - H) * 10 * f, rnd(.16, .3), rnd(4, 8), k ? col : '#fff6dc'); }
        uG(u.x, u.y, 50 - 26 * clamp(q, 0, 1), col, .35 + .5 * a, 'target', 6); } }
      else { const z = 1 - clamp((sum - .8) / .16, 0, 1), sq = Math.sin(b * Math.PI), m = uM(key, u.x, u.y, 7, 0, 1.5 + sq * .5); m.scale.multiplyScalar(Math.max(.01, z)); }
      if (b > 0) { const st = 1 + 1.1 * Math.pow(1 - b, 2); uG(u.x, u.y, (48 + T * 7) * st, col, o * (.45 + .5 * b), 'rune', 8); if (b < 1) uG(u.x, u.y, (30 + T * 5) * b + 16, '#fff6dc', 1 - b, 'rune', 9); const L = Math.sin(clamp((sum - SL) / (.95 - SL), 0, 1) * Math.PI); uL(u.x, u.y, 6, (150 + T * 45) * (.4 + .6 * L), 40 + T * 10, col, .55 * L); if (Math.random() < .5) for (let k = 0; k < 1 + T; k++) part(T > 3 ? 'red' : T > 2 ? 'gold' : T ? 'cyan' : 'white', u.x + rnd(-24, 24), u.y + rnd(-24, 24), 0, 0, .45, 10, 1, 4, rnd(130, 320)); }
    }
    if (u.feed > 0) { const k = 1 - u.feed / .5, m = uM('tcard|' + u.id + '|' + (u.feedH ? 1 : 0), u.x, u.y + 30 * (1 - k), 95 * (1 - k * k) + 10, 0, 2.6 * (1 - k * k) + .2); m.rotation.x = .74 * (1 - k); m.rotation.z = k * TAU; uG(u.x, u.y, 48 * Math.sin(k * Math.PI), '#ffd21f', 1, 'rune', 8); }
    if (T || F) { const c2 = F > 2 ? '#ffc21f' : col; uG(u.x, u.y, 35 + F * 3 + Math.sin(t * 3 + i) * 1.2, c2, T > 2 || F ? .95 : .7, F > 1 ? 'rune' : 'aura', 6.5); } if (T > 2 || F > 2) { if (Math.random() < .12) part(T > 3 ? 'red' : 'gold', u.x + rnd(-22, 22), u.y + rnd(-22, 22), 0, 0, .9, 8, 1, 6, 60); }
    if (ev) { const s = Math.sin(ev * Math.PI); uG(u.x, u.y, 58 * s, '#ffc84a', 1, 'rune', 8); uL(u.x, u.y, 6, 360, 74 * s, '#ffb52e', s); uL(u.x, u.y, 6, 300, 30 * s, '#fff0b0', s * .8); }
    if (rise > 0) { // 자세: 움츠릴 때 낮고 넓어지며 뒤로 당기고, 쏘면 뒤로 밀리며 길쭉해진다
      const big = 1.12 * (1 + F * .06) * (.25 + .75 * Math.min(1, rise * 1.15)) * (1 + Math.sin(ev * Math.PI) * .22), br = Math.sin(t * 2.1 + i) * .012, sq = (1 - u.ch * .17 + clamp(u.k * .3, -.24, .3) + br + (fall ? .22 : 0) + Math.max(0, u.pop) * .8) * big, wd = big / Math.sqrt(sq / big), back = u.ch * 3.2 + u.k * 5, ca = Math.cos(u.aim), sa = Math.sin(u.aim), jx = Math.sin(t * 90 + i) * sh, jy = Math.cos(t * 77 + i) * sh, pitch = clamp(-u.ch * .1 + u.k * .3, -.3, .5), yaw = (u.dance > 0 ? Math.sin(t * 9 + i) * .7 : 0) - u.aim + fall * fall * 7 + (1 - rise) * 9 + ev * ev * (3 - 2 * ev) * TAU * 3, hot = (ev > .3 && ev < .72) || (sum < .8);
      Arms.draw(u, x, y, h + UH, fly, big, sq, wd, back, jx, jy, pitch, yaw, hot, .72 + .12 * Math.sin(t * 5 + i) + u.ch * .5 + Math.max(0, u.k) * .8); // 몸체와 움직이는 부품 전부
      if (F) { const q = uM('halo|' + F + '|' + T, x, y, h + 13 + Math.sin(t * 2 + i) * 3, t * (1 + F * .4) + u.ch * 3, big); q.material.color.setScalar(1 + u.ch * .6); if (F > 1) for (const k of [-1, 1]) uP(1, x - ca * 25 - sa * 7 * k, y - sa * 25 + ca * 7 * k, h + 19, 20 + 7 * Math.sin(t * 31 + k) + u.ch * 22, F > 2 ? 1 : .4, .7, F > 2 ? .3 : 1, .85); }
      if (u.ch > .05 && LUM[u.id]) uP(1, x + ca * 14, y + sa * 14, h + 24, 30 + u.ch * 60, ...(T > 3 ? [1, .25, .2] : T > 2 ? [1, .75, .25] : [.5, .85, 1]), u.ch * .55);
    }
    if (u.holo) { uG(u.x, u.y, 39, HUE[Math.floor(t * 9 + i * 3) % 24], .65, 'select', 7); if (Math.random() < .15) part(pick(['cyan', 'gold', 'white']), u.x + rnd(-24, 24), u.y + rnd(-24, 24), 0, 0, .7, 9, 1, 8, 70); }
  }
  Silo.draw();
  for (const m of G.mis) { if (m.go) { Shots.draw(m); continue; } const o = M3(m.key || (m.sk ? 'msl' + m.sk : 'msl'), m.x, m.y, m.z, -Math.atan2(m.dy, m.dx), m.sc ? Arms.size(m) : Math.min(2.6, m.size)); o.rotation.z = Math.asin(clamp(m.dz, -1, 1)); }
  if (Cast.on && Cast.s !== null) { const p = pos(Cast.s, 0); Fx.glow(p.x, p.y, 150, '#b07aff', .85, 'rune', undefined, G.t * 2.2); Fx.glow(p.x, p.y, 108, '#b07aff', .7, 'range'); }
  for (const e of FX.ent) {
    if (e.k === 'wave') { const s = e.t / 1.5 * (LEN + 200) - 60; for (let k = 0; k < 6; k++) { const q = s - k * 46; if (q < 0 || q > LEN) continue; const p = pos(q, 30); Fx.flow(p.x, p.y, 4 + p.h, 84, 108, p.a, '#35ff92', 1 - k / 6); } } // 뚫린 길을 훑고 가는 바람
    else if (e.k === 'rush') for (let k = 0; k < 4; k++) { const p = pos(e.s - 130 + k * 60 + e.t * 480, 4); Fx.flow(p.x, p.y, 4 + p.h, 96, 44, p.a, '#35ff92', (1 - e.t / .7) * (.4 + k * .2)); }
    else if (e.k === 'hole') { const w = Math.min(1, (e.t + .6) / .45), o = w * (2 - w) * Math.max(0, Math.min(1, (2.35 - e.t) * 5)); Fx.glow(e.x, e.y, 60 + 90 * o, '#b07aff', .8 * o, 'rune', undefined, G.t * (e.t < 0 ? 3.2 : 1.1)); if (e.t < 0) continue; const r = Math.min(1, e.t * 4) * Math.min(1, (2.35 - e.t) * 6); Fx.glow(e.x, e.y, 124 * r, '#a45cff', 1, 'hole'); Fx.flare(e.x, e.y, 10 + lz(e.x, e.y), 150 * r, .6, .3, 1, .35); }
    else if (e.k === 'saw') { Arms.blade(e, pos(e.s, 0)); }
    else if (e.k === 'fuse') { // 카드 셋이 떠올라 소용돌이치다 한 점으로 모인다
      const k = Math.min(1, e.t / .78), a0 = Math.min(1, k * 2.4), in1 = a0 * a0 * (3 - 2 * a0), R = 58 * (1 - Math.pow(k, 4)); e.L.forEach((q, i) => { const a = i * TAU / 3 + k * k * 13, x = q.x + (e.x + Math.cos(a) * R - q.x) * in1, y = q.y + (e.y + Math.sin(a) * R * .8 - q.y) * in1, m = Models.put(q.k, x, y, q.h + (e.h - q.h) * in1 + 34 + 44 * Math.sin(Math.min(1, k * 1.15) * Math.PI * .5), a, 2.1 * (1 - Math.pow(k, 6) * .85)); m.rotation.x = .6; m.rotation.z = k * k * 9; }); Fx.glow(e.x, e.y, 30 + 46 * k, e.col, .75 * k, 'rune', undefined, G.t * 5); }
    else if (e.k === 'ram') { const p = pos(e.s, 0); if (e.what === 'dump') Arms.truck(e, p); else { const m = M3('ball', p.x, p.y, 28 + p.h, -p.a, 1); m.rotation.z = e.a * .55; } }
    else if (e.k === 'lob') Arms.lob(e);
    else if (e.k === 'drone') Arms.drone(e);
    else if (e.k === 'strike') { const k = Math.min(1, e.t / .66), h = lz(e.x, e.y); if (!e.hit) { Fx.glow(e.x, e.y, e.sp * (1.35 - .35 * k), '#ff3a22', 1, 'target', 4 + h); Fx.ray(e.x, e.y, 1100, e.x, e.y, h, 1.5 + k * 3, '#58c0ff', 0); } else { const a = Math.max(.01, 1 - (e.t - .68) / .32); Fx.ray(e.x, e.y, 1100, e.x, e.y, h + 2, 34 * a, '#3fa8ff', 0); Fx.pillar(e.x, e.y, h, 420, 150 * a, '#5cb8ff', a); Fx.flare(e.x, e.y, 14 + h, 230 * a, .45, .78, 1, .8 * a); Fx.glow(e.x, e.y, e.sp * 1.2, '#4db4ff', a, 'aura', 4 + h); } }
    else if (e.k === 'jet') { const q = (e.t - .5) / .85, p = pos(e.s + (q - .5) * 760, 15), v = pos(e.s, 0); const m = M3('jet', p.x, p.y, 210, -p.a, 1.5); m.rotation.x = Math.sin(e.t * 3) * .15; const f = e.fm || (e.fm = { size: 2.6 }); f.x = p.x - Math.cos(p.a) * 36; f.y = p.y - Math.sin(p.a) * 36; f.z = 210; f.dx = Math.cos(p.a); f.dy = Math.sin(p.a); f.dz = 0; Fx.trail(f); }
    else if (e.k === 'bombhit') M3('bomb', e.x, e.y, (1 - e.t / e.at) * 190 + 8 + lz(e.x, e.y), 0, 1.3);
  }
  if (hold.c && hold.road) { const T = tossOf(hold.c), c = SQUAD[T.q].col; Fx.glow(hold.road.x, hold.road.y, T.r, c, .95, 'range', 4 + lz(hold.road.x, hold.road.y)); Fx.glow(hold.road.x, hold.road.y, 26 + 3 * Math.sin(t * 9), c, 1, 'target', 5 + lz(hold.road.x, hold.road.y)); }
  for (const e of FX.ent) if (e.k === 'toss') { // 카드가 떠올라 멈칫하며 힘을 모으고(긴장) 그대로 내리꽂힌다(이완)
    if (e.t > TOSST + .02) { e.dead = 1; continue; } const k = clamp(e.t / TOSST, 0, 1), up = 1 - Math.pow(1 - Math.min(1, k / .55), 3), dn = k < .72 ? 0 : Math.pow((k - .72) / .28, 3), z = lz(e.x, e.y) + (130 + 40 * up) * (1 - dn) + 6, m = M3('tcard|' + e.c.id + '|' + (e.c.holo ? 1 : 0), e.x, e.y + 26 * (1 - up), z, e.rot * .05 + up * TAU * (1 - dn * .1), 1.15 + .5 * up); m.rotation.x = .75 * (1 - dn); m.scale.y *= 1 + dn * 3; Fx.glow(e.x, e.y, e.r * (1.35 - .35 * up), e.col, .5 + .5 * k, 'range', 4 + lz(e.x, e.y)); Fx.flare(e.x, e.y, z, 60 + 80 * k, 1, .8, .5, .25 + .5 * k); }
  for (const e of FX.crush) { // 터지기 직전: 납작하게 눌린 채 하얗게 달아올라 떤다
    const k = Math.min(1, e.t / e.d), q = 1 - (1 - k) * (1 - k), c = e.c, j = c.boss ? 3 : 1.6; if (c.bk) continue; const m = M3('car|' + c.kind + '|' + c.col, e.x + (c.nx || 0) + rnd(-j, j), e.y + (c.ny || 0) + rnd(-j, j), 1 + e.h, -(e.a + (c.yaw || 0))); if (c.pm) m.scale.setScalar(1.45); squash(m, .2 + q * .38); if (k < .45) m.material = Models.mats.hit; Fx.flare(e.x, e.y, 14 + e.h, (c.len + 26) * (1.5 - q * .8), 1, .62, .22, .35 + q * .65); }
  for (const w of FX.wreck) { const m = M3('car|' + w.c.kind + '|' + w.c.col, w.x, w.y, w.z, -w.a); if (w.c.pm) m.scale.setScalar(1.45); squash(m, -(w.st || 0), .8); m.rotation.x = w.rx; m.rotation.z = w.rz; }
  for (const p of FX.p) {
    const k = Math.max(0, p.t / p.d);
    if (p.db) { const m = M3(p.db, p.x, p.y, p.z, p.a, p.s * (k > .8 ? (1 - k) * 5 : 1)); m.rotation.x = p.b; m.rotation.z = p.a * .7; }
  }
}
function draw() {
  scene3d(); Models.end(); const cs = World.ren.domElement.height / (2 * Math.tan(World.camera.fov * Math.PI / 360)); Parts.end(cs); Fx.screen(reduce ? 0 : cam.lines, cam.flash, cam.flashC); World.render(camT);
  const D = SC, FW = W + OX * 2, FH = H + OY * 2; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(D, 0, 0, D, OX * D, OY * D);
  // 정속충 표지, 체력, 말풍선
  for (const c of G.cars) if (c.bad && !c.bk && !c.dead && c.s > 0 && c.s < LEN) { const p = at2(c.px, c.py, (c.boss ? 62 : c.len > 60 ? 44 : c.pm ? 36 : 30) + c.ph0), q = c.boss ? 15 : 7.5; const sg = sign80(c.rev ? KE('역', 'WRONG') : c.pm ? '!' : '80'), z = q * 2.75; g.drawImage(sg, p.x - z / 2, p.y - z / 2, z, z); if (c.hp < c.max || c.boss) { const w = c.boss ? 92 : 28, y = p.y + q + 3; const bh = c.boss ? 7 : 3.4, v = Math.max(0, c.hp / c.max); g.fillStyle = 'rgba(16,18,24,.92)'; g.beginPath(); g.roundRect(p.x - w / 2 - 1.5, y - 1.5, w + 3, bh + 3, bh); g.fill(); if (v > .02) { g.fillStyle = c.boss ? '#ffb921' : '#ff3d2e'; g.beginPath(); g.roundRect(p.x - w / 2, y, w * v, bh, bh / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(p.x - w / 2 + 1, y + bh * .15, Math.max(0, w * v - 2), bh * .28); } } }
  for (const c of G.cars) if (c.say && !c.dead && c.px !== undefined && c.s > 30 && c.s < LEN) { const p = at2(c.px, c.py, (c.boss ? 100 : c.bad ? 58 : 34) + c.ph0); label(p.x, p.y, c.say.txt, 12.5, c.bad ? '#fff' : '#14181a', c.bad ? '#b3221b' : 'rgba(255,255,255,.95)'); }
  const wz = G.worst; if (wz && !wz.dead && wz.px !== undefined && wz.s > 0) { const p = at2(wz.px, wz.py, wz.ph0); label(p.x + 66, p.y + 4, KE('뒤에 ', '') + wz.block + KE('대 막힘', ' cars stuck behind'), 14.5, '#fff', '#e02a20'); }
  for (const p of FX.p) if (p.coin && p.t > 0) { let q = at2(p.x, p.y, p.z); const k = clamp((p.t - .32) / .45, 0, 1); q = { x: q.x + (W + OX - 90 - q.x) * k * k, y: q.y + (24 - OY - q.y) * k * k }; const w = 7.6 * Math.abs(Math.cos(p.t * 13)) + 1; g.drawImage(CP(), q.x - w, q.y - 7.6, w * 2, 15.2); }
    else if (p.man) { const q = at2(p.x, p.y, p.z), k = p.t / p.d; g.globalAlpha = Math.min(1, (1 - k) * 3); g.save(); g.translate(q.x, q.y); g.rotate(Math.sin(p.t * 3) * .16); const gr1 = g.createLinearGradient(-14, 0, 14, 0); gr1.addColorStop(0, '#fff'); gr1.addColorStop(1, '#c9ced0'); g.beginPath(); g.arc(0, -20, 14, Math.PI, 0); g.quadraticCurveTo(7, -24, 4.6, -20); g.quadraticCurveTo(0, -24, -4.6, -20); g.quadraticCurveTo(-9, -24, -14, -20); g.fillStyle = gr1; g.fill(); g.beginPath(); g.arc(0, -20, 5, Math.PI, 0); g.fillStyle = '#e5392f'; g.fill(); g.strokeStyle = '#eee'; g.lineWidth = .9; g.beginPath(); g.moveTo(-14, -20); g.lineTo(0, -3); g.lineTo(14, -20); g.stroke(); g.fillStyle = '#33567f'; g.beginPath(); g.roundRect(-3.5, 0, 7, 9, 2); g.fill(); g.beginPath(); g.arc(0, -3, 3.6, 0, TAU); g.fillStyle = '#f3cda5'; g.fill(); g.restore(); label(q.x, q.y + 19, p.txt, 11.5, '#fff'); g.globalAlpha = 1; }
  for (const t of FX.text) { const k = t.t / t.d; if (t.k) { // 피해 숫자와 의성어: 크게 튀어나왔다 제자리로 줄고, 옆으로 흩어지며 떨어진다
    const p = at2(t.x, t.y, t.h), s = t.t < .05 ? .4 + t.t * (t.k === 'n' ? 36 : 44) : 1 + (t.k === 'n' ? 1.2 : 1.6) * Math.exp(-(t.t - .05) * 15) * Math.cos((t.t - .05) * 21), big = t.k !== 'n', sh = big && t.t < .22 ? rnd(-2.4, 2.4) : 0; g.save(); g.globalAlpha = k > .7 ? (1 - k) / .3 : 1; g.translate(clamp(p.x + t.vx * k + sh, 30 - OX, W + OX - 30), p.y - 44 * k + 34 * k * k + sh); g.rotate(t.r * (big ? 1 : .5)); g.scale(s, s); g.font = t.z + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (big) { const w = g.measureText(t.s).width / 2 + t.z * .85, h = t.z * 1.35; g.drawImage(Fx.pic('pow', t.k === 'c' ? '#ff2f1c' : '#ff7a1c'), -w, -h, w * 2, h * 2); } // 뒤판: 구운 폭발 연기
    g.lineWidth = t.z * .28; g.strokeStyle = '#14181a'; g.strokeText(t.s, 0, 0); if (big) { const q = g.createLinearGradient(0, -t.z / 2, 0, t.z / 2); q.addColorStop(0, '#fff'); q.addColorStop(.45, '#fff6c9'); q.addColorStop(1, t.k === 'c' ? '#ffc21a' : '#fff'); g.fillStyle = q; } else g.fillStyle = t.c; g.fillText(t.s, 0, 0); g.restore(); continue; }
    const z = t.z * (k < .12 ? 1.8 - k * 6.6 : 1), p = at2(t.x, t.y, t.h + k * 26); g.globalAlpha = k > .65 ? (1 - k) / .35 : 1; label(p.x, p.y, t.s, z, t.c); } g.globalAlpha = 1;
  // 화면 고정 요소
  const edge = (c, a, w) => { const q = g.createRadialGradient(W / 2, H / 2, Math.min(FW, FH) * .42, W / 2, H / 2, Math.max(FW, FH) * .68); q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(1, `rgba(${c},${a})`); g.fillStyle = q; g.fillRect(-OX, -OY, FW, FH); };
  edge('20,14,6', .34); if (G.fever > 0) edge('255,70,10', .55 + .25 * Math.sin(G.t * 12)); if (G.life < 30 && !G.demo) edge('230,10,10', .45 + .3 * Math.sin(G.t * 8));
  if (cam.bars > .02) { g.fillStyle = '#0c0d0e'; g.fillRect(-OX, -OY, FW, 36 * cam.bars); g.fillRect(-OX, H + OY - 36 * cam.bars, FW, 36 * cam.bars); }
  if (G.demo) return; const lowH = FW > FH && FH * KV < 560; // 가로로 든 휴대폰
  // 연쇄 표시는 action.js 의 정보판이 맡는다
  for (const u of G.units) if (u && u.drop <= 0) { // 레벨 딱지. 강화할 수 있으면 딱지가 금빛으로 달아오르고 안에 위쪽 갈매기가 뜬다(무기 몸을 가리지 않는다)
    const up = u.lv < LMAX && G.gold >= upCost(u) && !hold.c; if (u.lv < 2 && !up) continue; const p = at2(u.x, u.y + 24, cz(u.cell)), k = up ? .5 + .5 * Math.sin(G.t * 5 + u.cell) : 0; g.font = '9px ' + FONT; const s = u.lv >= LMAX ? 'MAX' : 'Lv.' + u.lv, tw = g.measureText(s).width, w = tw + (up ? 19 : 9), x = p.x - w / 2, y = p.y - 6.5; g.fillStyle = u.f > 2 ? '#ffd21f' : u.f || up ? '#14181a' : 'rgba(20,24,26,.75)'; g.beginPath(); g.roundRect(x, y, w, 12.5, 4);
    if (up) { g.lineJoin = 'round'; g.strokeStyle = '#ffb31f'; g.globalAlpha = .16 + .2 * k; g.lineWidth = 7; g.stroke(); g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; } g.fill(); if (up) { g.strokeStyle = k > .5 ? '#fff0a0' : '#ffd21f'; g.lineWidth = 1.2; g.stroke(); }
    g.fillStyle = u.f > 2 ? '#14181a' : u.f || up ? '#ffd21f' : '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x + 4.5, p.y); if (up) { const X = x + w - 8, Y = p.y - k * .9; g.lineCap = 'round'; g.lineWidth = 2; for (let q = 0; q < 2; q++) { g.strokeStyle = q ? '#ff9d1c' : '#fff0a0'; g.beginPath(); g.moveTo(X - 3, Y - .4 + q * 3.6); g.lineTo(X, Y - 3.2 + q * 3.6); g.lineTo(X + 3, Y - .4 + q * 3.6); g.stroke(); } g.lineCap = 'butt'; } }
  Act.draw(g); Silo.tag(); if (Cast.on && Cast.s !== null) { const p = pos(Cast.s, 0), q = at2(p.x, p.y, 60 + p.h); g.save(); g.font = '17px ' + FONT; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#1a0a2c'; g.strokeText(KE('놓으면 발동', 'Drop to cast'), q.x, q.y); g.fillStyle = '#e6d2ff'; g.fillText(KE('놓으면 발동', 'Drop to cast'), q.x, q.y); g.restore(); }
  if (hold.c && hold.over >= 0) { const u = G.units[hold.over], q = CELLS[hold.over], p = at2(q.x, q.y - 40, 40 + cz(hold.over)); const sp = spotOf(hold.over), no = sp && sp.r && !U[hold.c.id].r; if (sp) label(p.x, p.y - 21, no ? KE('사거리 무한이라 효과 없음', 'Infinite range, no effect here') : KE('명당 ', 'Power spot: ') + sp.n, 14, no ? '#c9d0d4' : sp.col); label(p.x, p.y, !u ? KE('소환', 'Summon') : u.id === hold.c.id ? (u.lv < LMAX ? KE('강화 Lv.', 'Upgrade Lv.') + (u.lv + 1) : KE('최대 레벨', 'Max level')) : KE('제물로 교체', 'Replace'), 17, !u ? '#7dffb0' : u.id === hold.c.id ? '#ffd21f' : '#ff8a7a'); }
  if (!G.demo && G.mode !== 'cine') for (let i = 0; i < CELLS.length; i++) { const sp = openCell(i) && spotOf(i); if (!sp || (G.units[i] && !hold.c) || i === hold.over) continue; const q = CELLS[i], p = at2(q.x, q.y, cz(i) + (G.units[i] ? 58 : 22)); label(p.x, p.y, sp.s, 11.5, sp.col); }
  if (hold.c && hold.road) { const T = tossOf(hold.c), p = at2(hold.road.x, hold.road.y, 30), n = near(hold.road.x, hold.road.y, T.r).length; label(p.x, p.y - 30, KE('던지기 공격 : ', 'Throw attack: ') + T.n, 20, SQUAD[T.q].col); label(p.x, p.y - 8, (n ? n + KE('대가 맞는다', ' will be hit') : T.d) + KE(' · 카드는 사라진다', ' · uses up the card'), 14, '#fff'); }
  Boss.hud(g);
  const C = G.cut; if (C) { // 소환·진화 컷인: 사선 띠가 들어왔다 빠진다
    const i = Math.min(1, C.t / .16), o = clamp((C.t - C.d + .22) / .22, 0, 1), e = 1 - Math.pow(1 - i, 3), Y = lowH ? H * .4 : FH * .585 - OY, hh = Math.min(84, FW * .17); g.save(); g.translate(W / 2 + (1 - e) * FW - o * o * FW, Y); g.globalAlpha = 1 - o; g.rotate(-.09); const bw = FW * 1.5; g.drawImage(Fx.pic('band', C.c), -bw / 2 - C.t * 26, -hh * 1.5, bw, hh * 3); g.restore(); // 불꽃이 가장자리를 태우는 띠
    g.save(); g.globalAlpha = 1 - o; const wv = FW / 2, sz = hh * 3.1; g.drawImage(C.img, W / 2 - wv * .56 - sz / 2 - (1 - e) * FW * .8 + C.t * 9 - o * o * FW, Y - sz * .53, sz, sz); g.translate(W / 2 + wv * .3 + (1 - e) * FW * .8 - C.t * 9 + o * o * FW, Y - 6); g.rotate(-.05); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; let fs = 44; g.font = fs + 'px ' + FONT; fs = Math.min(44, fs * wv * 1.05 / g.measureText(C.name).width); g.font = fs * .62 + 'px ' + FONT; g.fillStyle = C.c; g.fillText(C.title, 0, -fs * .72); g.font = fs + 'px ' + FONT; g.lineWidth = fs * .2; g.strokeStyle = '#000'; g.strokeText(C.name, 0, fs * .3); g.fillStyle = '#fff'; g.fillText(C.name, 0, fs * .3); g.restore(); }
  const q9 = !C && G.rep; if (q9) { // 구간을 치운 뒤: 한 줄로 짧게. 막혔을 때 → 지금 속도, 받은 코인
    const i = Math.min(1, q9.t / .15), o = clamp((q9.d - q9.t) / .25, 0, 1), k = 1 - Math.pow(1 - clamp((q9.t - .1) / .6, 0, 1), 3), v = Math.round(q9.a + (q9.b - q9.a) * k); g.save(); g.globalAlpha = i * o; g.translate(W / 2, (lowH ? 126 : 146) / KV - OY); g.scale(1 / KV, 1 / KV); g.fillStyle = 'rgba(10,20,16,.86)'; g.beginPath(); g.roundRect(-128, 0, 256, 36, 18); g.fill(); g.textBaseline = 'middle'; g.font = '17px ' + FONT; g.textAlign = 'left'; g.fillStyle = '#7dffb0'; g.fillText(KE('뚫렸다!', `IT'S CLEAR!`), -112, 19); g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(q9.a + ' → ' + v + 'km/h', 8, 19); g.textAlign = 'right'; g.fillStyle = '#ffd95a'; g.fillText('+' + q9.r, 114, 19); g.restore(); }
  const b = !C && !q9 && G.banner; if (b && b.t > 0) { const i = Math.min(1, b.t / .14), o = Math.min(1, (b.d - b.t) / .2), z = 1 + (1 - i) * 1.6, Y = b.low && !lowH ? FH * .57 - OY : (lowH ? 134 : G.boss ? 280 : 206) / KV - OY; g.globalAlpha = i * o; const q = g.createLinearGradient(-OX, 0, W + OX, 0); q.addColorStop(0, 'rgba(10,14,16,0)'); q.addColorStop(.25, 'rgba(10,14,16,.82)'); q.addColorStop(.75, 'rgba(10,14,16,.82)'); q.addColorStop(1, 'rgba(10,14,16,0)'); g.fillStyle = q; g.fillRect(-OX, Y, FW, b.b ? 68 : 44); g.save(); g.translate(W / 2, Y + (b.b ? 25 : 23)); g.scale(z, z); let fs = b.b && b.d > 1.5 ? 36 : 27; g.font = fs + 'px ' + FONT; const mw = g.measureText(b.a).width; if (mw > 480) fs *= 480 / mw; g.font = fs + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.c; g.fillText(b.a, 0, 0); g.restore(); if (b.b) { g.font = '16px ' + FONT; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(b.b, W / 2, Y + 54); } g.globalAlpha = 1; }
}
