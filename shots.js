// 유도탄이 아닌 탄: 무기마다 날아가는 길과 맞는 장면이 다르다. U[id].go 가 있으면 missiles() 대신 여기서 움직인다
// 피해량은 유도탄과 같은 d·sp 를 쓰고, 두 번 때리는 것은 합이 1이 되게 나눈다
// disc: 두 번 썰고 돌아오는 표지판, star: 하늘에서 터지는 폭죽, ball: 헬기가 떨구는 쇠공, tire: 튀어 다니는 불타는 타이어
const Shots = (() => {
  const PI = Math.PI, L = (a, b, k) => a + (b - a) * k, hop = k => Math.sin(clamp(k, 0, 1) * PI), COL = [['#ff4f9a', '#ffd84d'], ['#4fd8ff', '#ffffff'], ['#8dff6a', '#ffe98a'], ['#ff8a2c', '#ff4a4a'], ['#c58bff', '#7fe6ff']];
  let no = 0;
  function aim(m, dt) { // 목표가 사라지면 다음 정속충으로 부드럽게 옮겨 간다
    if (!m.tg || m.tg.dead) m.tg = anyBad(); if (!m.tg) { if (m.X === undefined) { const p = pos(rnd(200, LEN - 100), 0); m.X = p.x; m.Y = p.y; m.H = p.h; } return; }
    const p = pos(m.tg.s, m.tg.off); if (m.X === undefined) { m.X = p.x; m.Y = p.y; m.H = p.h; return; } const k = Math.min(1, dt * 16); m.X += (p.x - m.X) * k; m.Y += (p.y - m.Y) * k; m.H += (p.h - m.H) * k;
  }
  const hurtAt = (m, x, y, k) => { for (const c of near(x, y, m.sp)) { c.v *= .55; hurt(c, m.d * k); } };
  const next = (m, ph) => { m.ph = ph; m.k = 0; m.x0 = m.x; m.y0 = m.y; m.z0 = m.z; };
  function init(m) { m.ph = 0; m.k = 0; m.hx = m.x0 = m.x; m.hy = m.y0 = m.y; m.hz = m.z0 = m.z; m.n = no++; m.side = m.n % 2 ? 1 : -1; m.sp0 = rnd(TAU); aim(m, 0); m.dist = Math.hypot(m.X - m.x, m.Y - m.y); }
  const GO = {
    disc(m, dt) {
      const D = clamp(m.dist / 640, .26, .56);
      const arc = (X, Y, Z, k, s) => { const e = k * k * (3 - 2 * k), dx = X - m.x0, dy = Y - m.y0, w = hop(k) * .24 * s; m.x = L(m.x0, X, e) - dy * w; m.y = L(m.y0, Y, e) + dx * w; m.z = L(m.z0, Z, e) + hop(k) * 16; };
      const cut = k => { hurtAt(m, m.X, m.Y, k); Fx.hit(m.X, m.Y, 14 + m.H, '#ffe27a', 1.25); Fx.spark(m.X, m.Y, 14 + m.H, 7, '#ffd98a', 1.1); Snd.at(m.X, m.Y); Snd.hit(); trauma(.05); };
      if (m.ph === 0) { m.k += dt / D; arc(m.X, m.Y, 13 + m.H, Math.min(1, m.k), m.side); if (m.k >= 1) { cut(.6); next(m, 1); m.a0 = Math.atan2(m.Y - m.hy, m.X - m.hx); } }
      else if (m.ph === 1) { m.k += dt / .32; const k = Math.min(1, m.k), a = m.a0 - m.side * PI / 2 + m.side * k * TAU, r = 30 * hop(k); m.x = m.X + Math.cos(a) * r; m.y = m.Y + Math.sin(a) * r; m.z = 13 + m.H + 10 * hop(k); if (m.k >= 1) { cut(.4); next(m, 2); } }
      else { m.k += dt / (D * 1.1); arc(m.hx, m.hy, m.hz, Math.min(1, m.k), m.side); if (m.k >= 1) m.dead = 1; }
      if (!reduce && World.q < 2) Fx.streak(m.x, m.y, m.z, rnd(-8, 8), rnd(-8, 8), 0, .3, 15, m.n % 2 ? '#bfe6ff' : '#ff9a6a');
    },
    star(m, dt) {
      const D = clamp(m.dist / 620, .5, .74); m.k += dt / D; const k = Math.min(1, m.k), x = m.x, y = m.y, z = m.z, C = COL[m.n % COL.length], e = k * (.6 + .4 * k), Z = 48 + m.H; m.x = L(m.x0, m.X, e) + Math.sin(m.k * 15 + m.sp0) * 3; m.y = L(m.y0, m.Y, e); m.z = L(m.z0, Z, k) + hop(k) * 120; const h = Math.hypot(m.x - x, m.y - y, m.z - z) || 1; m.dx = (m.x - x) / h; m.dy = (m.y - y) / h; m.dz = (m.z - z) / h;
      if (Math.random() < dt * 70) Fx.streak(m.x, m.y, m.z, rnd(-26, 26) - m.dx * 60, rnd(-26, 26) - m.dy * 60, rnd(-30, 10), rnd(.3, .55), 8, C[Math.random() < .5 ? 0 : 1]);
      if (k >= 1) { m.dead = 1; hurtAt(m, m.X, m.Y, 1); Snd.at(m.X, m.Y); Snd.boom(.5); trauma(.05); const n = World.q > 0 || reduce ? 9 : 16, v = 210 + m.sp * 2; Fx.hit(m.x, m.y, m.z, C[0], 2.4); Fx.flare(m.x, m.y, m.z, 150, 1, .95, .85, .8); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = i / n * TAU + r * .2 + m.sp0, u = r ? rnd(-.2, .9) : rnd(-.5, .5), c = Math.sqrt(1 - u * u * .8), q = v * (r ? .6 : 1) * rnd(.9, 1.1); Fx.streak(m.x, m.y, m.z, Math.cos(a) * q * c, Math.sin(a) * q * c, u * q - 40, rnd(.5, .85), r ? 8 : 11, C[r]); } const X = m.x, Y = m.y; later(.2, () => { for (let i = 0; i < 6; i++) Fx.hit(X + rnd(-40, 40), Y + rnd(-34, 34), Z + rnd(-26, 30), i % 2 ? C[1] : '#ffe9a0', .32); }); }
    },
    ball(m, dt) {
      if (m.ph === 0) { const D = clamp(m.dist / 520, .42, .62); m.k += dt / D; const k = Math.min(1, m.k), f = k * k; m.x = L(m.x0, m.X, k); m.y = L(m.y0, m.Y, k); m.z = L(m.z0, 12 + m.H, f) + hop(k) * 34; if (m.k >= 1) { hurtAt(m, m.X, m.Y, 1); Snd.at(m.X, m.Y); Snd.crash(); trauma(.1); Fx.shock(m.X, m.Y, 66, '#ffe2b0', 3 + m.H); Fx.dust(m.X, m.Y, 1.3, 8 + m.H); Fx.dust(m.X, m.Y, .9, 12 + m.H); Fx.hit(m.X, m.Y, 18 + m.H, '#ffd08a', 1.3); next(m, 1); m.a0 = rnd(TAU); m.g = m.H; } }
      else { m.k += dt / .75; const k = m.k; m.x = m.x0 + Math.cos(m.a0) * 62 * k; m.y = m.y0 + Math.sin(m.a0) * 40 * k; const b = k < .6 ? hop(k / .6) * 34 : hop((k - .6) / .4) * 10; m.z = 8 + m.g + b; if (!m.b2 && k >= .6) { m.b2 = 1; Fx.dust(m.x, m.y, .6, 6 + m.g); } m.fade = 1 - clamp((k - .75) / .25, 0, 1); if (k >= 1) m.dead = 1; }
    },
    tire(m, dt) {
      if (m.ph === 0) { const D = clamp(m.dist / 540, .46, .7); m.k += dt / D; const k = Math.min(1, m.k); m.x = L(m.x0, m.X, k); m.y = L(m.y0, m.Y, k); m.z = L(m.z0, 13 + m.H, k * k) + hop(k) * 90; if (m.k >= 1) { hurtAt(m, m.X, m.Y, .7); Snd.at(m.X, m.Y); Snd.boom(.4); trauma(.05); Fx.boom(m.X, m.Y, 14 + m.H, .5); const o = near(m.X, m.Y, 150).filter(c => c !== m.tg); if (o.length) m.tg = pick(o); next(m, 1); m.dist = 0; } }
      else { m.k += dt / .46; const k = Math.min(1, m.k), a = m.x, b = m.y; m.x = L(m.x0, m.X, k); m.y = L(m.y0, m.Y, k); m.z = L(m.z0, 13 + m.H, k) + hop(k) * 42; if (m.k >= 1) { m.dead = 1; hurtAt(m, m.X, m.Y, .3); Fx.hit(m.X, m.Y, 16 + m.H, '#ff8a2c', 1.5); Fx.dust(m.X, m.Y, .8, 8 + m.H); Snd.at(m.X, m.Y); Snd.hit(); } }
      if (Math.random() < dt * (World.q > 0 ? 18 : 34)) Fx.flame(m.x, m.y, m.z, 0, 0, 24, .28, 15);
    }
  };
  function step(m, dt) { if (m.ph === undefined) init(m); aim(m, dt); const x = m.x, y = m.y; GO[m.go](m, dt); if (REL && !m.dead) { const w = Math.max(0, fz(m.x, m.y, m.z) + 9 - m.z); m.up = (m.up || 0) + (w - (m.up || 0)) * Math.min(1, dt * 22); m.z += m.up; } if (m.go !== 'star' && Math.hypot(m.x - x, m.y - y) > .5) m.a = Math.atan2(m.y - y, m.x - x); }
  const BIG = { disc: 2, star: 1.7, ball: 3.6, tire: 2.5 };
  function draw(m) { // 자리에 꽂혀 있던 크기에서 시작해 날아가며 커진다
    const s = m.sc * L(1, BIG[m.go], Math.min(1, m.t * 3.5)) * (m.fade ?? 1), a = m.a || 0, o = Models.put(m.key, m.x, m.y, m.z, m.go === 'disc' ? m.sp0 + m.t * 26 : -(m.go === 'star' ? Math.atan2(m.dy, m.dx) : a), Math.max(.01, s));
    if (m.go === 'disc') { o.rotation.order = 'XYZ'; o.rotation.x = .3 * Math.sin(m.t * 9); o.rotation.z = m.side * .22; } else if (m.go === 'star') o.rotation.z = Math.asin(clamp(m.dz, -1, 1)); else if (m.go === 'ball') o.rotation.z = -m.t * 7; else o.rotation.z = -m.t * 17;
    if (m.go === 'tire') Fx.flare(m.x, m.y, m.z, 30, 1, .45, .12, .5, 0);
  }
  return { step, draw };
})();
