'use strict';
/* 입체 카드와 카드 크게 보기. Card3D.make(c)는 가로 2.7, 세로 3.78, 앞면이 +z를 보는 Group을 돌려준다.
   userData: { card, front, back, side, tick(t), fx } / fx.uPop 0~1 그림 속 무기를 감춘다(3D 무기가 나올 때), fx.uGlow 0~1 카드가 달아오른다
   앞·뒷면은 톤매핑을 거치지 않는 전용 셰이더라 글자가 흐려지지 않는다. 빛 반사는 보는 각도로 계산한다 */
const Card3D = (() => {
  const W = 2.7, H = 3.78, D = .09, EDGE = .022, KEEP = 12, cache = new Map(); let geo, backT;
  const tx = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  // 최근에 쓴 카드만 큰 그림을 쥐고 있는다. 화면에 남아 있는 카드는 버려도 다음 프레임에 다시 올라간다
  function tex(c) { const k = ck(c); let v = cache.get(k); if (v) cache.delete(k); else { const L = Cards.layers(c.id, c.holo | 0), r = L.rect; v = { map: tx(L.base), art: tx(L.art), mask: tx(L.mask), rect: new THREE.Vector4(r.x / 400, 1 - (r.y + r.h) / 560, r.w / 400, r.h / 560) }; } cache.set(k, v); if (cache.size > KEEP) { const o = cache.keys().next().value, q = cache.get(o); q.map.dispose(); q.art.dispose(); q.mask.dispose(); cache.delete(o); } return v; }
  const outline = (e, r) => { const s = new THREE.Shape(), w = W / 2 - e, h = H / 2 - e; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
  const shape = () => { if (geo) return geo; const f = new THREE.ShapeGeometry(outline(EDGE * .7, .15), 8), p = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, p.getY(i) / H + .5); const b = EDGE, e = new THREE.ExtrudeGeometry(outline(b, .15), { depth: D - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -D / 2 + b); return geo = { f, e }; };
  const VS = 'varying vec2 vUv;varying vec3 vW,vT,vB,vN;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;mat3 m=mat3(modelMatrix);vT=m*vec3(1.,0.,0.);vB=m*vec3(0.,1.,0.);vN=m*vec3(0.,0.,1.);gl_Position=projectionMatrix*viewMatrix*w;}';
  const FS = `
  uniform sampler2D uMap,uArt,uMask; uniform vec4 uRect; uniform vec3 uCol; uniform float uT,uFin,uTier,uPop,uGlow,uOp,uArtOn,uBk; varying vec2 vUv; varying vec3 vW,vT,vB,vN;
  float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
  vec3 rb(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
  float lum(vec3 c){return dot(c,vec3(.3,.55,.15));}
  float band(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
  // 스튜디오 조명: 비스듬한 긴 조명 여러 줄이 기울기에 따라 미끄러진다
  float studio(vec3 r){float s=r.x*.82+r.y*.57,q=r.x*-.5+r.y*.86;return .20+.30*smoothstep(-.7,.8,q)+1.15*band(s,.34,.07)+.6*band(s,.52,.03)+.9*band(s,-.30,.10)+.45*band(s,-.62,.05)+.35*band(q,.05,.22);}
  float hgt(vec2 u){return texture2D(uMask,u).r;}
  float ink(vec2 u){return lum(texture2D(uMap,u,-.5).rgb);}
  void main(){
    vec3 V=normalize(cameraPosition-vW),T=normalize(vT),B=normalize(vB),N0=normalize(vN),v=vec3(dot(V,T),dot(V,B),dot(V,N0)); vec2 par=clamp(v.xy/max(v.z,.3),-1.2,1.2)*vec2(1.,.714),uv=vUv,e=vec2(1./400.,1./560.);
    vec4 m=texture2D(uMask,uv); float win=smoothstep(.72,.95,m.b),allow=smoothstep(.2,.45,m.b);
    vec2 bu=uv-par*.05; bu=mix(uv,bu,win*smoothstep(.72,.95,texture2D(uMask,bu).b)); // 그림 창 안쪽은 뒤로 물러나 보인다
    vec3 c=texture2D(uMap,bu).rgb; float t4=step(3.5,uTier),t3=step(2.5,uTier),gold=step(1.5,uFin),holo=step(.5,uFin)*(1.-gold),foil=m.g*step(.01,m.g),fr=(1.-win)*smoothstep(.75,1.,m.g);
    if(t4*uArtOn>.5&&gold<.5){float y=1.-(uv.y-.24)/.6,n=ns(vec2(uv.x*9.,uv.y*6.-uT*1.5))*.6+ns(vec2(uv.x*19.+3.,uv.y*11.-uT*2.6))*.4,f=smoothstep(.62,1.,n+y*.55-.28+abs(uv.x-.5)*.35)*win; c+=mix(vec3(.9,.08,.05),vec3(1.,.72,.2),f)*f*.75; }
    float a=0.; if(uArtOn>.5){ vec2 au=(uv+par*.028-uRect.xy)/uRect.zw,su=(uv+par*-.01+vec2(-.012,.016)-uRect.xy)/uRect.zw; vec2 i0=step(vec2(0.),au)*step(au,vec2(1.)),i1=step(vec2(0.),su)*step(su,vec2(1.)); float k=1.-uPop; vec4 A=texture2D(uArt,au,-.6); a=A.a*i0.x*i0.y*allow; c*=1.-.55*texture2D(uArt,su,3.).a*i1.x*i1.y*allow*k; c=mix(c,A.rgb,a*k); c=mix(c,mix(c*.32,uCol,.16),a*uPop*.85); a*=k; }
    float g0=hgt(uv),gx=hgt(uv+vec2(e.x*1.5,0.))-g0,gy=hgt(uv+vec2(0.,e.y*1.5))-g0; vec2 g=vec2(gx,gy)*1.3; if(gold>.5){float l=ink(bu);g+=vec2(ink(bu+vec2(e.x,0.))-l,ink(bu+vec2(0.,e.y))-l)*.75*(1.-a);} g+=(vec2(ns(uv*vec2(260.,40.)),ns(uv*vec2(50.,300.)))-.5)*.016*max(gold,fr);
    vec3 N=normalize(N0-T*g.x-B*g.y),R=reflect(-V,N),Rt=vec3(dot(R,T),dot(R,B),dot(R,N0)); Rt.x+=sin(uT*.7)*.09; float S=studio(vec3(R.x+sin(uT*.7)*.1,R.y,R.z)),face=clamp(v.z,0.,1.),lit=.80+.24*clamp(dot(N,normalize(vec3(.35,.6,1.))),0.,1.); float L=lum(c);
    c*=lit;
    if(gold>.5){ float met=smoothstep(.06,.5,L); vec3 gc=mix(vec3(1.,.60,.14),vec3(1.,.92,.62),smoothstep(.5,1.6,S)); c=mix(c,vec3(L)*vec3(1.32,.94,.30),met*.42); c=c*mix(1.,.74+S*.50,met)+gc*met*max(0.,S-.30)*.46; c+=vec3(.10,.03,0.)*met*smoothstep(.9,.4,S); c+=vec3(1.,.95,.75)*pow(1.-face,3.)*.4; }
    else { float met=fr*(t3*.75+.35)*smoothstep(.15,.5,L); c=c*mix(1.,.58+S*.7,met)+mix(uCol,vec3(1.),.55)*met*max(0.,S-.5)*.30; c+=met*t3*(rb(dot(v.xy,vec2(1.4,1.1))+uv.x*1.3+uv.y)-.4)*vec3(.12,.06,.12); c+=vec3(1.)*max(0.,S-.62)*(1.-foil*.3)*.085; }
    if(holo>.5){ // 벌집 칸마다 결이 다른 회절 무늬
      vec2 p=vec2(uv.x*400.,(1.-uv.y)*560.)/17.,s6=vec2(3.,1.7320508),h1=floor(p/s6+.5),h2=floor((p-s6*.5)/s6+.5)+.5; vec2 d1=p-h1*s6,d2=p-h2*s6,id=dot(d1,d1)<dot(d2,d2)?h1:h2; float h=hs(id*2.+3.7),an=h*6.2832; vec2 d=vec2(cos(an),sin(an)); float ph=dot(v.xy,d)*.35+h*.10+dot(v.xy,vec2(1.7,1.3))+dot(uv,vec2(1.1,.8))+uT*.045,I=pow(.5+.5*cos(dot(v.xy,d)*11.+h*6.2832+uT*.5),3.),wv=band(fract(dot(uv,vec2(.75,.55))+dot(v.xy,vec2(1.1,.8))-uT*.06),.5,.13); vec3 F=rb(ph); F=F*F*(.10+.62*I+.80*wv); float k=foil*foil*(1.-a*.85); c=mix(c,c*c*(1.5-.5*c),k*.55); c+=F*k*(1.-c*.6); c+=rb(ph+.2)*a*.10*(.4+wv);
      vec2 q=uv*vec2(46.,64.),qi=floor(q),qf=fract(q)-.5-(vec2(hs(qi),hs(qi+9.))-.5)*.5; float tw=pow(.5+.5*cos(dot(v.xy,vec2(hs(qi+2.),hs(qi+5.))-.5)*60.+hs(qi+7.)*6.2832+uT*1.1),30.),st=max(0.,1.-length(qf)*4.)+.7*max(0.,1.-abs(qf.x)*22.)*max(0.,1.-abs(qf.y)*2.6)+.7*max(0.,1.-abs(qf.y)*22.)*max(0.,1.-abs(qf.x)*2.6); c+=vec3(1.,.98,.95)*tw*st*step(.55,hs(qi+1.))*k*1.5; }
    float sw=band(fract(dot(uv,vec2(.55,.35))-uT*.16),.5,.035)*(.10+.10*t3)*(1.-holo); c+=sw*(foil*.7+.3);
    if(uBk>.5){ // 뒷면: 힘을 모으며 떨다가(긴장) 한 번에 터지고 천천히 식는다(이완)
      float p=fract(uT/3.4),q=clamp(p/.58,0.,1.),in1=q*q*q*step(p,.58),rl=step(.58,p)*(p-.58)*3.4,ex=step(.58,p)*exp(-rl*3.6); vec2 w=(uv-vec2(.5,.532))*vec2(1.,1.4); float r=length(w),wave=band(r,rl*1.15,.05+rl*.06)*step(.58,p)*exp(-rl*2.2);
      vec3 h=texture2D(uArt,uv-par*.02).rgb; c+=h*(.12+in1*(.55+.18*sin(uT*47.))+ex*1.25+wave*1.7); c+=vec3(1.,.42,.12)*wave*.22*step(m.r,.8); }
    c+=uCol*uGlow*(.30+win*.85); c=mix(c,vec3(1.,.97,.9),clamp(uGlow-.75,0.,1.)*win*1.6);
    gl_FragColor=vec4(c,uOp); }`;
  let none; const blank = () => none || (none = new THREE.DataTexture(new Uint8Array(4), 1, 1));
  function mat(v, c, on) { const t = U[c.id].t; return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, toneMapped: false, uniforms: { uMap: { value: v.map }, uArt: { value: v.art || blank() }, uMask: { value: v.mask }, uRect: { value: v.rect || new THREE.Vector4(0, 0, 1, 1) }, uCol: { value: new THREE.Color(TIERS[t].col) }, uT: { value: 0 }, uFin: { value: on ? c.holo | 0 : 0 }, uTier: { value: on ? t : 3 }, uPop: { value: 0 }, uGlow: { value: 0 }, uOp: { value: 1 }, uArtOn: { value: on ? 1 : 0 }, uBk: { value: on ? 0 : 1 } } }); }
  const fade = function () { this.material.uniforms.uOp.value = this.material.opacity; }; // 밖에서 material.opacity로 흐리게 할 수 있다
  const SIDE = [0, 1, 2, 3, 4, 5, 6].map(() => null), side = c => { const i = c.holo === 2 ? 6 : c.holo === 1 ? 5 : U[c.id].t; return SIDE[i] || (SIDE[i] = new THREE.MeshStandardMaterial({ color: ['#eef2f2', '#7cc4ff', '#c98bff', '#ffcf4d', '#d3202c', '#ffffff', '#ffc93c'][i], roughness: i > 4 ? .16 : .34, metalness: i === 0 ? .3 : i > 2 ? .95 : .6, envMapIntensity: 1.25 })); };
  function make(c) {
    c = { id: c.id, holo: c.holo | 0 }; if (!backT) { const b = Cards.backLayers(); backT = { map: tx(b.base), art: tx(b.art), mask: tx(b.mask) }; } const g = new THREE.Group(), { f, e } = shape(), sd = new THREE.Mesh(e, side(c)), front = new THREE.Mesh(f, mat(tex(c), c, true)), back = new THREE.Mesh(f, mat(backT, c, false));
    front.position.z = D / 2 + .003; back.position.z = -D / 2 - .003; back.rotation.y = Math.PI; front.onBeforeRender = back.onBeforeRender = fade; g.add(sd, front, back); const fx = front.material.uniforms, bx = back.material.uniforms; bx.uCol.value.set('#ff7a2a');
    g.userData = { card: c, front, back, side: sd, fx, tick(t) { fx.uT.value = bx.uT.value = t; }, dispose() { front.material.dispose(); back.material.dispose(); } }; return g;
  }
  return { make, W, H, D };
})();

const Big = (() => { // 카드 크게 보기: 손패를 꾹 누르거나 .mini[data-c]를 누르면 열린다
  const e = $('big'); let back = 'play', on = false, s = null, sc = null, ft = 0, at = 0, prev = null, moved = 0, sx = 0, sy = 0;
  e.innerHTML = `<div class="bgs"></div><div class="bgv"></div><div class="bgi"></div><button class="bgx" aria-label="${KE('닫기', 'Close')}"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button>`;
  const [host, view, info, xb] = e.children;
  const stopStage = () => { if (sc) sc.userData.dispose(); sc = null; if (s) s.close(); s = null; };
  function close() { if (!on) return; on = false; if (G.mode === 'big') G.mode = back; Snd.flip(); e.classList.add('out'); clearTimeout(ft); ft = setTimeout(() => { stopStage(); e.hidden = true; e.classList.remove('out'); }, reduce ? 0 : 170); if (prev && prev.isConnected) prev.focus({ preventScroll: true }); prev = null; }
  const flip = () => { if (s && s.flip) s.flip(); };
  let dn = false; e.addEventListener('pointerdown', m => { dn = true; moved = 0; sx = m.clientX; sy = m.clientY; }, true); e.addEventListener('pointermove', m => { if (m.buttons || m.pointerType === 'touch') moved = Math.max(moved, Math.hypot(m.clientX - sx, m.clientY - sy)); const f = view.querySelector('.face'); if (f) { f.style.setProperty('--x', m.clientX / innerWidth - .5); f.style.setProperty('--y', m.clientY / innerHeight - .5); } }, true);
  e.addEventListener('click', m => { if (!on || performance.now() - at < 260) return; if (m.target.closest('.bgx')) return close(); if (!dn || moved > 9) return; // 꾹 눌러 연 손가락을 떼는 것은 닫기가 아니다
    if (s && m.detail && s.pick(m, [sc])) return flip(); close(); });
  addEventListener('keydown', k => { if (!on) return; if (k.key === 'Tab') { k.preventDefault(); return; } k.preventDefault(); k.stopImmediatePropagation(); if (k.repeat) return; if (k.key === 'Escape' || !s || k.target === xb) close(); else if (k.key === ' ' || k.key === 'Enter' || k.key.startsWith('Arrow')) flip(); }, true);
  document.addEventListener('click', m => { const c = m.target.closest('.mini[data-c]'); if (c && !e.contains(c)) show(unck(c.dataset.c)); });
  function text(c) {
    const u = U[c.id], T = TIERS[u.t], h = c.holo | 0, q = squadOf(c.id), S = SQUAD[q], pc = n => Math.round(SQB(n) * 100) + '%', dm = CardStat.base(c); e.style.setProperty('--c', T.col);
    info.innerHTML = `<div class="bgt"><i class="t">${T.name}</i>${h ? `<i class="f${h}">${FIN[h].name}</i>` : ''}<i>${KE(`덱 힘 ${u.t + 1}`, `Cost ${u.t + 1}`)}</i></div><h2 class="n${h}">${u.name}</h2><p>${u.d}</p><div class="bgn"><span>${KE('공격', 'ATK')}<b${dm.length > 6 ? ' class="s"' : ''}>${dm}</b></span><span>${KE('연사', 'Rate')}<b>${u.rate}</b></span><span>${KE('사거리', 'Range')}<b>${u.r || KE('무한', '∞')}</b></span><span>${KE('보유', 'Owned')}<b>${KE(`${Vault.count(c)}장`, `${Vault.count(c)}`)}</b></span></div>${S ? `<div class="bgq" style="--q:${S.col}"><b>${S.name}</b><span>${KE(`2종 +${pc(2)} · 3종 +${pc(3)} · 5종 +${pc(5)}`, `2 types +${pc(2)} · 3 types +${pc(3)} · 5 types +${pc(5)}`)}</span></div>` : ''}`;
  }
  function show(c) {
    if (!c || !U[c.id]) return; clearTimeout(ft); stopStage(); e.classList.remove('out', 'flat', 'pop'); text(c); view.innerHTML = ''; if (!on) prev = document.activeElement; if (G.mode === 'play') { back = G.mode; G.mode = 'big'; } on = true; dn = false; e.hidden = false; at = performance.now(); Snd.flip(); buzz(12);
    let ok = false; if (!Stage3D.cur) try { stage(c); ok = true; } catch (x) { stopStage(); console.warn(x); } // 다른 3D 무대가 켜져 있으면 뺏지 않고 납작한 카드로 보여 준다
    if (!ok) { e.classList.add('flat'); view.innerHTML = face(c); const r = view.getBoundingClientRect(); view.style.setProperty('--z', Math.max(.6, Math.min(r.width * .84 / 216, r.height * .94 / 302, 2.4))); e.classList.add('pop'); } xb.focus({ preventScroll: true });
  }
  /* 3D 무대: 카드가 날아와 멈칫한 뒤, 그림 속 무기가 진짜로 튀어나온다 */
  function gild(g, h) { // 마감에 맞춰 무기도 황금상·무지개 코팅으로 바꾼다. 기본은 색이 바래지 않게 톤매핑만 끈다
    if (!h) { const M = new Map(), d = []; g.traverse(o => { const a = o.material; if (!o.isMesh || !(a.isMeshToonMaterial || a.isMeshBasicMaterial)) return; let b = M.get(a); if (!b) { b = a.clone(); b.onBeforeCompile = a.onBeforeCompile; b.customProgramCacheKey = a.customProgramCacheKey; b.toneMapped = false; if (a.isMeshToonMaterial) b.color.multiplyScalar(.6); M.set(a, b); d.push(b); } o.material = b; }); return { dispose: () => d.forEach(b => b.dispose()) }; } const m = h === 2 ? new THREE.MeshStandardMaterial({ color: '#ffc23a', emissive: '#7a3c00', emissiveIntensity: .35, metalness: 1, roughness: .27, envMapIntensity: 2.1 }) : new THREE.MeshPhysicalMaterial({ color: '#c9c4d8', vertexColors: true, metalness: .5, roughness: .16, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 620], envMapIntensity: 1.35 }); g.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial) o.material = m; }); return m;
  }
  function stage(c) {
    const u = U[c.id], t = u.t, col = TIERS[t].col, h = c.holo | 0, card = Card3D.make(c), fx = card.userData.fx; let w = null, wm = null, ready = false;
    const A = { ry: 0, rx: 0, vy: 0, vx: 0, ty: 0, tx: 0, hx: 0, hy: 0, ox: 0, oy: 0, down: false, pop: 0, pv: 0, out: 0, fly: 1, spin: 0, z: 0, wr: -.61, ws: 1, mote: 0 }, pv = new THREE.Group(), k0 = new THREE.Vector3(), P = Cards.place(c.id);
    const down = m => { A.down = true; A.px = m.clientX; A.py = m.clientY; }, move = m => { if (A.down) { A.ty += (m.clientX - A.px) * .011; A.tx = clamp(A.tx + (m.clientY - A.py) * .008, -.75, .75); A.px = m.clientX; A.py = m.clientY; } else if (m.pointerType !== 'touch') { const q = me.ndc(m); A.hx = q.x * .42; A.hy = -q.y * .3; } }, up = () => { A.down = false; A.ty = Math.round(A.ty / Math.PI) * Math.PI; A.tx = 0; };
    const me = Stage3D.open(host, { fov: 32, down, move, up, update, resize: fit }); s = me; sc = card; me.group.add(pv); pv.add(card); me.rim.color.set(h === 2 ? '#ffb040' : col); me.rim.intensity = 1.1;
    const rm = FM.rays(col, { op: 0 }), rg = new THREE.PlaneGeometry(1, 1), ray = new THREE.Mesh(rg, rm); ray.scale.setScalar(13); ray.position.z = -3; pv.add(ray);
    const gyro = o => { if (o.beta === null || o.gamma === null) return; if (A.g0 === undefined) { A.g0 = o.gamma; A.b0 = o.beta; } A.g0 += (o.gamma - A.g0) * .01; A.b0 += (o.beta - A.b0) * .01; A.ox = clamp((o.gamma - A.g0) * .02, -.4, .4); A.oy = clamp((o.beta - A.b0) * .02, -.35, .35); }, DO = window.DeviceOrientationEvent; if (DO && !DO.requestPermission) addEventListener('deviceorientation', gyro);
    const shut = me.close; me.close = () => { if (me.dead) return; removeEventListener('deviceorientation', gyro); rg.dispose(); rm.dispose(); if (wm) wm.dispose(); shut(); };
    me.flip = () => { if (!ready) return; const q = Math.round(A.ty / Math.PI); A.ty = (q + 1) * Math.PI; Snd.flip(); buzz(8); };
    function fit() { const a = host.getBoundingClientRect(), r = view.getBoundingClientRect(), un = 2 * 14 * Math.tan(16 * Math.PI / 180) / Math.max(1, a.height), k = Math.min(r.width * .95 * un / 2.7, r.height * .95 * un / 3.78); k0.set((r.left + r.width / 2 - a.left - a.width / 2) * un, (a.top + a.height / 2 - r.top - r.height / 2) * un, 0); pv.scale.setScalar(Math.max(.2, k)); } fit();
    function weapon() { w = new THREE.Group(); const g = Models.group(c.id, 0); wm = gild(g, h); w.add(g); card.add(w); w.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), q = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()); w.worldToLocal(m); const z = card.getWorldScale(new THREE.Vector3()).x; q.divideScalar(z); g.position.y -= m.y; A.ws = Math.min(P.h / 560 * 3.78 / q.y, P.w / 400 * 2.7 / Math.max(q.x, q.z)) * .84; w.visible = false; }
    function update(dt, T, real) {
      const F = A.fly, idle = ready && !A.down ? 1 : 0; card.userData.tick(T); for (let n = Math.max(1, Math.ceil(dt / .012)), d = dt / n; n--;) { A.vy += ((A.ty + (A.hx + A.ox) * (Math.cos(A.ty) > 0 ? 1 : 1) - A.ry) * 95 - A.vy * 13) * d; A.ry += A.vy * d; A.vx += ((A.tx + A.hy + A.oy - A.rx) * 95 - A.vx * 14) * d; A.rx += A.vx * d; const pt = A.out && Math.cos(A.ry) > .25 ? 1 : 0; A.pv += ((pt - A.pop) * (pt ? 120 : 200) - A.pv * (pt ? 10 : 24)) * d; A.pop += A.pv * d; }
      const calm = reduce ? .3 : 1; card.rotation.set(A.rx + Math.sin(T * .9) * .07 * idle * calm, A.ry + A.spin + Math.sin(T * .62) * .19 * idle * calm, Math.sin(T * .5) * .018 * idle * calm); pv.position.set(k0.x + Math.sin(F * 2.4) * 1.2 * F, k0.y - F * 5.4 + Math.sin(F * Math.PI) * 1.8, k0.z - F * 9); card.position.set(0, Math.sin(T * 1.25) * .035 * idle, A.z); ray.quaternion.identity();
      const p = Math.max(0, A.pop); fx.uPop.value = clamp(p * 1.6, 0, 1); if (w) { w.visible = p > .03; const sq = 1 + clamp(A.pv * .02, -.25, .3); A.wr += dt * .62 * Math.min(1, p) * (ready ? 1 : 0); w.rotation.set(.22, A.wr, 0); w.position.set(0, (280 - P.y - P.h / 2) / 560 * 3.78 - p * .06 + Math.sin(T * 1.7) * .05 * p, .12 + p * 1.05); w.scale.set(A.ws * (.55 + p * .45) / Math.sqrt(sq), A.ws * (.55 + p * .45) * sq, A.ws * Math.min(1, .05 + p) * (.55 + p * .45)); }
      if (ready && (A.mote += dt) > (t > 2 ? .07 : .14)) { A.mote = 0; const z = pv.scale.x; me.burst(new THREE.Vector3(k0.x + rnd(-1.7, 1.7) * z, k0.y + rnd(-2, 1.4) * z, rnd(-.6, .9)), { n: 1, color: h === 1 ? ['#ff8ad0', '#ffe98a', '#8affd0', '#8ac8ff'][rnd(4) | 0] : h === 2 ? '#ffe07a' : col, v: .25, up: .5, g: -.7, d: 1.7, size: .08 + t * .012 }); }
    }
    const run = async () => {
      const L = t > 2, C = h === 1 ? ['#ff5aa8', '#ffe14d', '#5affc0', '#5ab8ff', '#ffffff'] : h === 2 ? ['#ffd21f', '#fff3b0', '#ff9f1a'] : [col, '#ffffff', '#ffe58a'], M = () => new THREE.Vector3(k0.x, k0.y, .4);
      if (reduce) { A.fly = 0; weapon(); rm.uniforms.k.value = .5; ready = true; A.out = 1; return; }
      A.spin = -Math.PI * 4; await me.tween(L ? .82 : .66, k => { A.fly = 1 - k; A.spin = -Math.PI * (L ? 6 : 4) * (1 - k); rm.uniforms.k.value = k * .4; }, k => 1 - Math.pow(1 - k, 2.6)); if (me.dead) return; Snd.slap(); buzz(10); me.shake(L ? .3 : .16); me.burst(M(), { n: 16 + t * 6, color: C, v: 5, d: .6, size: .1 }); weapon();
      // 긴장: 뒤로 웅크리며 달아오른다 → 이완: 무기가 튀어나온다
      if (L) Snd.charge(); await me.tween(L ? .62 : .34, k => { A.z = -k * .9; fx.uGlow.value = k * (L ? 1 : .8); A.spin = Math.sin(k * (L ? 46 : 26)) * .035 * k; rm.uniforms.k.value = .4 - k * .28; }, k => k * k); if (me.dead) return; A.spin = 0; A.out = 1; Snd.summon(t); if (L) Snd.cast(t); if (h) Snd.clear(); buzz(t > 2 ? [30, 30, 90] : 18); me.stop(L ? .07 : .03); me.shake(.22 + t * .11); me.burst(M().setZ(1.2), { n: 34 + t * 22, color: C, v: 7 + t * 1.6, up: 3, g: 8, d: 1.05, size: .15 + t * .015, spread: 1.1, tall: 1.4, kind: h === 2 ? 'gold' : 'mix' }); ready = true;
      me.tween(.7, k => { A.z = -.9 * (1 - k); fx.uGlow.value = (1 - k) * (L ? 1 : .8); }, Ease.elastic); me.tween(.9, k => { rm.uniforms.k.value = 2 - k * (L ? .9 : 1.3); }, Ease.out);
    }; run();
  }
  return { show, close, flip, get open() { return on; } };
})(), miniC = c => `data-c="${ck(c)}"`;
