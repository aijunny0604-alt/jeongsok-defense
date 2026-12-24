'use strict';
/* 카드팩·카드 보기·뽑기 기계가 함께 쓰는 3D 무대. WebGL 화면은 하나만 만들어 필요한 곳으로 옮겨 쓴다.
   const s = Stage3D.open(hostElement, { fov, update(dt, t), down(e, ray), move(e, ray), up(e) });
   s.scene, s.cam, s.group  /  s.tween(sec, k => {}, ease).then()  s.wait(sec)  s.shake(a)  s.stop(sec)  s.slow(k, sec)  s.burst(pos, opt)  s.pick(e, objs)  s.close() */
const Ease = { lin: k => k, in: k => k * k * k, out: k => 1 - Math.pow(1 - k, 3), io: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, back: k => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2), bounce: k => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984375; }, elastic: k => k === 0 || k === 1 ? k : Math.pow(2, -10 * k) * Math.sin((k * 10 - .75) * TAU / 3) + 1 };
const Stage3D = (() => {
  let R, env, cur = null, ro; const V = new THREE.Vector3(), RC = new THREE.Raycaster();
  function init() {
    if (R) return; R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.setClearColor(0, 0); R.domElement.className = 'stage3d'; Object.assign(R.domElement.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', display: 'block' });
    R.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
    const sc = new THREE.Scene(), box = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); }; // 반사용 스튜디오 조명
    sc.background = new THREE.Color('#171b26'); box(7, 3, 0, 8, 2, '#fff4dc', 7); box(2, 9, -8, 1, 3, '#bfe0ff', 5); box(2, 9, 8, 1, 3, '#ffd9b0', 5); box(5, .7, 0, 1, 9, '#ffffff', 6); box(12, 4, 0, -7, 0, '#3a2a55', 1.4); box(1, 6, 3, 3, -8, '#ff7ac8', 3); box(1, 6, -3, 3, -8, '#6ad8ff', 3);
    const pm = new THREE.PMREMGenerator(R); env = pm.fromScene(sc, .02).texture; pm.dispose(); ro = new ResizeObserver(size);
    const E = R.domElement, fire = k => e => { if (!cur || !cur.o[k]) return; e.preventDefault(); cur.o[k](e, ray(e)); };
    E.addEventListener('pointerdown', e => { try { E.setPointerCapture(e.pointerId); } catch (x) { /* 합성 이벤트 */ } }); E.addEventListener('pointerdown', fire('down')); E.addEventListener('pointermove', fire('move')); E.addEventListener('pointerup', fire('up')); E.addEventListener('pointercancel', fire('up'));
  }
  const ndc = e => { const r = R.domElement.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }; }, ray = e => { RC.setFromCamera(ndc(e), cur.cam); return RC; };
  function size() { if (!cur) return; const w = cur.host.clientWidth, h = cur.host.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(2, devicePixelRatio || 1) * (World.low ? .75 : 1)); R.setSize(w, h, false); cur.cam.aspect = w / h; cur.cam.updateProjectionMatrix(); cur.w = w; cur.h = h; if (cur.o.resize) cur.o.resize(w, h); }
  function open(host, o = {}) {
    init(); if (cur) cur.close(); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(o.fov || 32, 1, .1, 200), group = new THREE.Group(); scene.environment = env; scene.add(group); cam.position.set(0, 0, 14);
    const key = new THREE.DirectionalLight('#fff3dc', 1.5); key.position.set(4, 8, 9); const rim = new THREE.DirectionalLight('#8fc6ff', .8); rim.position.set(-6, 2, -5); scene.add(key, rim, new THREE.HemisphereLight('#ffffff', '#4a3a66', .45));
    const T = [], P = []; let sh = 0, hold = 0, sk = 1, st = 0, t = 0, last = 0, raf = 0, dead = false; const base = cam.position.clone(), look = new THREE.Vector3();
    const pg = new THREE.PlaneGeometry(1, 1), N = 360, im = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), N), D = new THREE.Object3D(), C = new THREE.Color(); im.frustumCulled = false; im.count = 0; im.renderOrder = 9; im.setColorAt(0, C); scene.add(im);
    const s = {
      scene, cam, group, o, host, base, look, key, rim, env, get t() { return t; }, get dead() { return dead; },
      tween(d, f, e = Ease.io) { return new Promise(r => { f(0); T.push({ t: 0, d: Math.max(.001, d), f, e, r }); }); }, wait: d => new Promise(r => T.push({ t: 0, d, f: () => {}, e: Ease.lin, r })),
      shake(a) { sh = Math.min(1.6, sh + a * (reduce ? .15 : 1)); }, stop(d) { hold = Math.max(hold, d); }, slow(k, d) { sk = k; st = d; },
      // 빛 조각을 터뜨린다. pos: Vector3, o: { n, color(s), v 속도, up 위로, g 중력, d 수명, size }
      burst(p, { n = 30, color = '#ffd21f', v = 6, up = 2, g = 9, d = .9, size = .16 } = {}) { const cs = [].concat(color); if (reduce) n = Math.ceil(n * .5); for (let i = 0; i < n && P.length < N; i++) { const a = rnd(TAU), b = Math.acos(rnd(-1, 1)), q = v * rnd(.35, 1); P.push({ x: p.x, y: p.y, z: p.z, vx: Math.sin(b) * Math.cos(a) * q, vy: Math.cos(b) * q + up * rnd(), vz: Math.sin(b) * Math.sin(a) * q, g, t: 0, d: d * rnd(.6, 1.2), s: size * rnd(.5, 1.4), c: cs[i % cs.length] }); } },
      pick(e, L) { return ray(e).intersectObjects(L, true)[0] || null; }, ndc,
      project(v) { V.copy(v).project(cam); return { x: (V.x + 1) / 2 * s.w, y: (1 - V.y) / 2 * s.h }; },
      close() { if (dead) return; dead = true; cancelAnimationFrame(raf); ro.unobserve(host); T.length = P.length = 0; scene.traverse(m => { if (m.isInstancedMesh) m.dispose(); }); pg.dispose(); im.material.dispose(); if (cur === s) { cur = null; R.domElement.remove(); R.renderLists.dispose(); } }
    };
    function step(now) {
      if (dead) return; raf = requestAnimationFrame(step); const real = Math.min(.05, (now - last) / 1000 || 0); last = now; let dt = real; if (hold > 0) { hold -= real; dt = 0; } else if (st > 0) { st -= real; dt *= sk; }
      t += dt; for (let i = T.length - 1; i >= 0; i--) { const w = T[i]; if (!w) continue; w.t += dt; const k = Math.min(1, w.t / w.d); w.f(w.e(k), k); if (dead) return; if (k >= 1) { T.splice(T.indexOf(w), 1); w.r(); } }
      if (o.update) o.update(dt, t, real); if (dead) return;
      let n = 0; for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; if ((q.t += dt) >= q.d) { P.splice(i, 1); continue; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = 1 - q.t / q.d; D.position.set(q.x, q.y, q.z); D.quaternion.copy(cam.quaternion); D.rotateZ(q.t * 9 + i); D.scale.setScalar(q.s * (.3 + k * .7)); D.updateMatrix(); im.setMatrixAt(n, D.matrix); im.setColorAt(n++, C.set(q.c).multiplyScalar(k * 1.6)); } im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      sh = Math.max(0, sh - real * 2.6); const a = sh * sh * .35; cam.position.copy(base); if (a) cam.position.add(V.set(rnd(-a, a), rnd(-a, a), rnd(-a, a))); cam.lookAt(look); if (a) cam.rotation.z += rnd(-a, a) * .05; R.render(scene, cam);
    }
    cur = s; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.appendChild(R.domElement); ro.observe(host); size(); raf = requestAnimationFrame(step); return s;
  }
  return { open, get cur() { return cur; }, get ren() { init(); return R; }, get env() { init(); return env; } };
})();
