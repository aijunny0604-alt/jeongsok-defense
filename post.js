'use strict';
/* 화면 마감: 다 그린 장면을 한 장으로 떠서 빛 번짐·미니어처 초점·햇살·색 보정을 입힌다.
   Post.run(ren, t, dt) 은 World.render 가 부른다. 느린 기기(World.q > 0)와 WebGL 문제에서는 저절로 꺼지고 원래 그림이 그대로 보인다.
   맵마다 MOOD 로 분위기를 잡는다: 눈부시지 않게 아주 약하게만 쓴다(폭발·불꽃은 원래 그림 그대로 보여야 한다). b 번짐, th 번짐 시작 밝기, ray 햇살 [색, 세기], sh·hi 그늘·밝은 곳 색, sat 채도, con 대비 */
const Post = (() => {
  const MOOD = {
    san: { b: 0.10, th: 0.90, ray: ['#ffe2a0', 0.08], sh: '#24305a', hi: '#fff0cf', sat: 1.05, con: 1.028 }, sea: { b: 0.09, th: 0.94, ray: ['#fff6d8', 0.06], sh: '#0f4a6a', hi: '#fff6e0', sat: 1.06, con: 1.024 },
    bridge: { b: 0.09, th: 0.93, ray: ['#ffe9c8', 0.08], sh: '#1c4470', hi: '#fff2dc', sat: 1.05, con: 1.028 }, city: { b: 0.14, th: 0.76, ray: ['#ff7ad0', 0.03], sh: '#1a0f4a', hi: '#ffe0f4', sat: 1.05, con: 1.028 },
    canyon: { b: 0.09, th: 0.92, ray: ['#ffcf8a', 0.10], sh: '#4a1f4a', hi: '#ffe8c0', sat: 1.04, con: 1.032 }, snow: { b: 0.04, th: 0.97, ray: ['#dfeeff', 0.06], sh: '#243f7a', hi: '#f4f8ff', sat: 1.04, con: 1.020 },
    spiral: { b: 0.13, th: 0.84, ray: ['#ffb08a', 0.10], sh: '#3a1f5a', hi: '#ffe6c8', sat: 1.05, con: 1.028 }, home: { b: 0.11, th: 0.88, ray: ['#ffc070', 0.11], sh: '#4a2350', hi: '#ffe9bd', sat: 1.04, con: 1.028 } };
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  let ok = null, tex, a, b, c, d, quad, sc, cm, mB, mU, mC, W = 0, H = 0, on = true; const V2 = new THREE.Vector2(), S = new THREE.Vector2();
  const mk = (frag, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;varying vec2 u;' + frag, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }), U1 = v => ({ value: v });
  function init() {
    sc = new THREE.Scene(); cm = new THREE.Camera(); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
    // 줄이면서 밝은 곳만 남긴다(ex=1) / 그냥 줄인다(ex=0)
    mB = mk('uniform sampler2D t;uniform vec2 p;uniform float th,ex;void main(){vec3 s=vec3(0.);s+=texture2D(t,u+p*vec2(-1.,-1.)).rgb;s+=texture2D(t,u+p*vec2(1.,-1.)).rgb;s+=texture2D(t,u+p*vec2(-1.,1.)).rgb;s+=texture2D(t,u+p*vec2(1.,1.)).rgb;s*=.25;if(ex>.5){float m=max(s.r,max(s.g,s.b)),n=min(s.r,min(s.g,s.b)),k=smoothstep(th,1.,m)*(.35+.9*(m-n)/max(m,.001));s*=k;}gl_FragColor=vec4(s,1.);}', { t: U1(null), p: U1(new THREE.Vector2()), th: U1(.8), ex: U1(1) });
    // 부드럽게 퍼뜨린다(13탭 텐트)
    mU = mk('uniform sampler2D t;uniform vec2 p;void main(){vec3 s=texture2D(t,u).rgb*4.;s+=(texture2D(t,u+p*vec2(1.,0.)).rgb+texture2D(t,u-p*vec2(1.,0.)).rgb+texture2D(t,u+p*vec2(0.,1.)).rgb+texture2D(t,u-p*vec2(0.,1.)).rgb)*2.;s+=texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+p*vec2(1.,-1.)).rgb+texture2D(t,u+p*vec2(-1.,1.)).rgb;gl_FragColor=vec4(s/16.,1.);}', { t: U1(null), p: U1(new THREE.Vector2()) });
    mC = mk(`uniform sampler2D t,s,g,h;uniform float bl,T,hit,asp,ray,sat,con,foc;uniform vec3 rc,sh,hi;
      float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float sm(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(n(vec2(i,3.)),n(vec2(i+1.,3.)),f);}
      void main(){vec2 q=u-.5;float r=dot(q*vec2(.8,1.),q*vec2(.8,1.));vec3 o;
        if(hit>.01){vec2 k=q*hit*.012;o=vec3(texture2D(t,u+k).r,texture2D(t,u).g,texture2D(t,u-k).b);}else o=texture2D(t,u).rgb;
        float y=abs(u.y-foc),df=smoothstep(.34,.6,y)*.7;o=mix(o,texture2D(s,u).rgb,df);          // 위아래 끝만 살짝 흐리게: 미니어처 느낌
        o+=(texture2D(g,u).rgb*.75+texture2D(h,u).rgb*.95)*bl;
        vec2 e=vec2((u.x+.35)*asp,1.35-u.y);float an=atan(e.x,e.y)*9.,w=sm(an+T*.11)*sm(an*2.3-T*.07+7.);o+=rc*ray*w*smoothstep(1.25,.1,length(e)*.8); // 햇살
        float l=dot(o,vec3(.299,.587,.114));o=mix(vec3(l),o,sat);o=(o-.5)*con+.5;
        o=mix(o,o*mix(vec3(1.),sh*2.1,.5)+sh*.05,(1.-smoothstep(0.,.55,l))*.2);o=mix(o,o*hi,smoothstep(.5,1.,l)*.25);
        o*=1.-smoothstep(.16,.62,r)*.24;o+=(n(u*vec2(917.,1431.)+fract(T))-.5)*.014;gl_FragColor=vec4(o,1.);}`,
      { t: U1(null), s: U1(null), g: U1(null), h: U1(null), bl: U1(.5), T: U1(0), hit: U1(0), asp: U1(.5), ray: U1(.2), sat: U1(1.1), con: U1(1.05), foc: U1(.5), rc: U1(new THREE.Vector3()), sh: U1(new THREE.Vector3()), hi: U1(new THREE.Vector3()) });
    ok = true;
  }
  const rt = (w, h) => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  function size(w, h) { for (const x of [tex, a, b, c, d]) if (x) x.dispose(); W = w; H = h; tex = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; a = rt(w >> 2, h >> 2); b = rt(w >> 2, h >> 2); c = rt(w >> 3, h >> 3); d = rt(w >> 4, h >> 4); }
  let mood = '', M = MOOD.san; const hex = (s, v) => { const n = parseInt(s.slice(1), 16); v.set((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
  const pass = (ren, m, to) => { quad.material = m; ren.setRenderTarget(to); ren.render(sc, cm); };
  function run(ren, t) {
    if (!on || ok === false) return; try {
      if (ok === null) init(); ren.getDrawingBufferSize(S); const w = S.x | 0, h = S.y | 0; if (w < 8 || h < 8) return; if (w !== W || h !== H) size(w, h);
      if (mood !== MAP.key) { mood = MAP.key; M = MOOD[mood] || MOOD.san; const q = mC.uniforms; hex(M.ray[0], q.rc.value); hex(M.sh, q.sh.value); hex(M.hi, q.hi.value); q.ray.value = M.ray[1]; q.sat.value = M.sat; q.con.value = M.con; q.bl.value = M.b; }
      const su = ren.shadowMap.autoUpdate, sn = ren.shadowMap.needsUpdate, ac = ren.autoClear; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = false; ren.copyFramebufferToTexture(V2.set(0, 0), tex);
      const B = mB.uniforms, Q = mU.uniforms, C = mC.uniforms; B.t.value = tex; B.p.value.set(1.2 / w, 1.2 / h); B.ex.value = 0; pass(ren, mB, b); Q.t.value = b.texture; Q.p.value.set(5.5 / w, 5.5 / h); pass(ren, mU, a); // a: 초점 밖 그림
      B.t.value = tex; B.p.value.set(2 / w, 2 / h); B.ex.value = 1; B.th.value = M.th; pass(ren, mB, b); B.t.value = b.texture; B.ex.value = 0; B.p.value.set(4 / w, 4 / h); pass(ren, mB, c); B.t.value = c.texture; B.p.value.set(8 / w, 8 / h); pass(ren, mB, d);
      Q.t.value = d.texture; Q.p.value.set(24 / w, 24 / h); pass(ren, mU, c); Q.t.value = b.texture; Q.p.value.set(7 / w, 7 / h);
       C.t.value = tex; C.s.value = a.texture; C.g.value = b.texture; C.h.value = c.texture; C.T.value = t % 1000; C.hit.value = 0; C.asp.value = w / h; pass(ren, mC, null);
      ren.shadowMap.autoUpdate = su; ren.shadowMap.needsUpdate = sn; ren.autoClear = ac;
    } catch (e) { console.warn(KE('화면 마감 끔', 'Screen finish off'), e); ok = false; ren.setRenderTarget(null); }
  }
  return { run, MOOD, get on() { return on && ok !== false; }, set on(v) { on = v; } };
})();
