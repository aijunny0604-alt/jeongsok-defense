/* =====================================================================
   전투 이펙트 Fx: 시작할 때 GPU로 구운 플립북 한 장 + 노이즈 한 장으로 전부 그린다
   그리기 호출은 넷뿐이다. 땅 데칼 1, 유도탄 꼬리 1, 빌보드·광선·불똥 1, 화면 전체(집중선·번쩍임) 1(필요할 때만)
   좌표는 게임 논리 좌표. z는 기준면(gz) 위 높이라서, 다리 위에서는 부르는 쪽이 pos().h 나 lz()를 더한다
   (땅에 붙는 shock·glow·dust는 z를 안 주면 알아서 그 자리 면 위에 놓는다). 색은 화면 색(sRGB) 그대로 계산한다
   ===================================================================== */
window.Fx = (() => {
  const TA = Math.PI * 2, R = Math.random, rr = (a, b) => a + R() * (b - a), WARM = '#ff781a';
  let ren, noise, atlas, spr, dec, rib, scr, clk = 0, ready = false; // clk: 이펙트 시계(느린 화면이면 같이 느려진다)

  /* ---------- 색 ---------- */
  const CC = new Map(); function rgb(c) { let v = CC.get(c); if (v) return v; const m = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(c || '#ffffff'); if (m) { const h = m[1].length < 6 ? m[1].replace(/./g, '$&$&') : m[1]; v = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); } else { const k = new THREE.Color(c).convertLinearToSRGB(); v = [k.r, k.g, k.b]; } CC.set(c, v); return v; }

  /* ---------- 굽기 ---------- */
  const QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy*2.,0.,1.);}';
  const NOISE = `precision highp float;varying vec2 u;
float H(vec2 p,float s){return fract(sin(dot(p,vec2(127.1,311.7))+s*17.3)*43758.5453);}
float V(vec2 p,float f,float s){vec2 i=floor(p),k=fract(p);k=k*k*k*(k*(k*6.-15.)+10.);return mix(mix(H(mod(i,f),s),H(mod(i+vec2(1,0),f),s),k.x),mix(H(mod(i+vec2(0,1),f),s),H(mod(i+vec2(1,1),f),s),k.x),k.y);}
float F(vec2 p,float f,float s){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*V(p*f,f,s);f*=2.;a*=.5;s+=3.1;}return r/.97;}
float W(vec2 p,float f,float s){p*=f;vec2 i=floor(p),k=fract(p);float d=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=mod(i+g,f);vec2 o=g+vec2(H(q,s),H(q,s+5.))-k;d=min(d,dot(o,o));}return 1.-min(1.,sqrt(d));}
void main(){vec2 w=vec2(F(u,4.,20.),F(u,4.,31.))-.5;float a=F(u+w*.18,4.,1.),b=W(u+w*.05,5.,2.)*.6+W(u,10.,3.)*.28+W(u,20.,4.)*.12,c=1.-abs(F(u+w*.3,5.,9.)*2.-1.);
gl_FragColor=vec4(smoothstep(.22,.78,a),smoothstep(.2,.85,b),pow(smoothstep(.62,1.,c),1.6),smoothstep(.2,.8,F(u,14.,6.)));}`;
  // 칸 32개(256px): 0~15 폭발, 16~23 연기, 24~25 터지는 불꽃, 26~28 총구 화염. 채널 r 열기, g 명암, b 삭는 순서, a 덮는 정도
  const ATLAS = `precision highp float;varying vec2 u;uniform sampler2D N;
float h(float n){return fract(sin(n*91.3458)*47453.5453);}
vec4 puffs(vec2 p,float t,float sd,float sm){
  p*=.71;vec2 p0=p;p+=(texture2D(N,p*.31+sd*.17+t*.05).ra-.5)*.13+(texture2D(N,p*1.1+sd*.3).ar-.5)*.035;
  float best=-9.,cov=-1.,lb=0.,ex=1.-pow(1.-t,3.);vec3 nb=vec3(0,0,1);
  for(int i=0;i<34;i++){float f=float(i)+sd*37.,a=h(f)*6.2832,e=sqrt(h(f+.31)),q=h(f+.67),b=h(f+.93);
    float l=.45+.55*q,di,r;vec2 c;
    if(sm<.5){di=e*mix(.1,.6,ex);r=mix(.33,.17,e)*(.72+.5*b)*smoothstep(-.16,.2,t)*(1.-smoothstep(l*.62,.36+l*.72,t));c=vec2(cos(a),sin(a)*.94)*di;c.y+=t*t*.1-.03;}
    else{di=e*mix(.34,.52,t);r=mix(.32,.2,e)*(.7+.5*b)*(1.-smoothstep(l*.6,.42+l*.74,t))*(.86+.14*t);c=vec2(cos(a+t*.7),sin(a+t*.7)*.86)*di;}
    vec2 d=p-c;float D=dot(d,d);cov=max(cov,r-sqrt(D));if(D<r*r){float z=sqrt(r*r-D),Z=z+(1.-e)*.34+(b-.5)*.2;if(Z>best){best=Z;nb=vec3(d,z)/r;lb=q;}}}
  vec4 n=texture2D(N,p0*.42+sd*.21+t*.12);float sh=dot(normalize(nb+vec3(n.a-.5,n.r-.5,0.)*.3),normalize(vec3(-.42,.72,.55)))*.5+.5;
  float ht=1.2-t*1.28+(.55-nb.z)*.42-nb.y*.2+(lb-.5)*.34+(n.r-.5)*.5;
  return vec4(clamp(ht*.8,0.,1.),sh,n.g*.6+n.a*.4,smoothstep(0.,.022,cov));}
vec4 burst(vec2 p,float sd){float r=length(p),a=atan(p.y,p.x)/6.2832;vec4 n=texture2D(N,vec2(a*5.,sd+r*.12)),m=texture2D(N,vec2(a*8.,sd*1.7+r*.18));
  float e=.34+.34*n.r+.3*m.b*(.4+n.r),c=smoothstep(e,e-.05-.1*r,r);return vec4(clamp((1.25*(1.-r/e)+.42)*.8,0.,1.),.7,m.a*.6+n.g*.4,c);}
float tongue(vec2 p,float L,float wd,float sd,out float ht){float x=p.x/L;vec4 n=texture2D(N,vec2(x*.7-sd,sd*.37)),m=texture2D(N,vec2(x*1.1-sd*2.,p.y*.8+sd));
  p.y+=(n.r-.5)*.34*x;float w=wd*pow(max(x,0.),.42)*pow(max(1.-x,0.),.62)*(.62+.85*m.g);float k=abs(p.y)/max(w,1e-3);ht=1.3-x*.62-k*.62+(m.r-.5)*.3;return step(0.,x)*step(x,1.)*smoothstep(1.,.82,k);}
vec4 jet(vec2 p,float sd){p.x=(p.x+.96)*.5;p.y*=.5;float h0,h1,h2,a=tongue(p,.95,.27,sd,h0),c=cos(.5),s=sin(.5);float b=tongue(mat2(c,s,-s,c)*p,.56,.2,sd+.3,h1),d=tongue(mat2(c,-s,s,c)*p,.5,.2,sd+.6,h2);
  float g=smoothstep(.17,.1,length((p-vec2(.08,0.))*vec2(1.,1.25)));float ht=max(max(h0*a,h1*b),max(h2*d,g*1.3));return vec4(clamp(ht*.8,0.,1.),.7,texture2D(N,p*.8+sd).a,max(max(a,b),max(d,g)));}
void main(){vec2 g=u*vec2(8.,4.),c=floor(g),p=(fract(g)*2.-1.)*1.04;float i=c.x+c.y*8.;vec4 o=vec4(0);
  if(i<16.)o=puffs(p,i/15.5,1.,0.);else if(i<24.)o=puffs(p,(i-16.)/7.6,5.,1.);else if(i<26.)o=burst(p,i*.37);else if(i<29.)o=jet(p,i*.41);
  o.a*=smoothstep(1.,.93,max(abs(p.x),abs(p.y)));gl_FragColor=o;}`;
  function bakeTo(rt, frag, un) { const m = new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: frag, uniforms: un || {}, depthTest: false, depthWrite: false }), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m), old = ren.getRenderTarget(); q.frustumCulled = false; sc.add(q); ren.setRenderTarget(rt); ren.render(sc, new THREE.Camera()); ren.setRenderTarget(old); m.dispose(); q.geometry.dispose(); }
  const RT = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, magFilter: THREE.LinearFilter, ...o });
  function bake() { bakeTo(noise, NOISE); bakeTo(atlas, ATLAS, { N: { value: noise.texture } }); }

  /* ---------- 공용 셰이더 조각 ---------- */
  const RAMPG = `float toon(float s){return smoothstep(.4,.47,s)*.55+smoothstep(.7,.78,s)*.45;}
vec3 ramp(float h,float t,vec3 m){vec3 hot=m.r>m.b?vec3(1.,.93,.5):vec3(.88,.98,1.),sm=mix(vec3(.2,.16,.22),vec3(.47,.41,.45),t),dp=m*vec3(.68,.3,.36)+vec3(.05,0.,.03);
  vec3 c=mix(sm,dp,smoothstep(.14,.22,h));c=mix(c,m,smoothstep(.34,.43,h));c=mix(c,mix(m,hot,.66),smoothstep(.58,.69,h));return mix(c,mix(hot,vec3(1.),.72),smoothstep(.84,.98,h))*(1.+(t-.5)*.16);}
`;
  const U0 = { T: { value: 0 }, N: { value: null }, A: { value: null } };
  const mat = (v, f, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: U0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, ...o }); // 색에 알파를 미리 곱해 두고, 알파만 낮추면 빛처럼 더해진다. 한 번에 두 섞기를 다 그린다

  /* ---------- 1) 빌보드·광선·불똥. 인스턴스 하나 = 숫자 20개 ---------- */
  const SV = `attribute vec4 a0,a1,a2,a3,a4;varying vec4 vc,vk,ve;varying vec2 vu;
void main(){vec2 q=position.xy;vc=a2;vk=a3;ve=a4;vu=q+.5;vec4 v=viewMatrix*vec4(a0.xyz,1.);
  if(dot(a1.xyz,a1.xyz)<1e-7){float c=cos(a1.w),s=sin(a1.w);v.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*a0.w;}
  else{vec3 A=(viewMatrix*vec4(a1.xyz,0.)).xyz,p=v.xyz+A*vu.x;v.xyz=p+normalize(cross(A,p)+vec3(1e-5))*q.y*a0.w;}
  gl_Position=projectionMatrix*v;v.z+=a1.w>50.?0.:min(a0.w*(a3.x>.5&&a3.x<1.5?.6:.42),a3.x<.5||a3.x>2.5?5.:14.);vec4 z=projectionMatrix*v;gl_Position.z=z.z/z.w*gl_Position.w;}`; // 카메라 쪽으로 깊이만 당겨 땅에 칼같이 잘리는 선을 없앤다
  const SF = `precision highp float;uniform sampler2D N,A;uniform float T;varying vec4 vc,vk,ve;varying vec2 vu;
${RAMPG}
vec4 cell(float i){return texture2D(A,(vec2(mod(i,8.),floor(i/8.))+clamp(vu,.006,.994))/vec2(8.,4.));}
void main(){float k=floor(vk.x+.5),al=vc.a,sd=vk.w;vec2 p=vu*2.-1.;vec4 o;
  if(k<2.){float f=vk.y+.002,i=floor(f);vec4 s=mix(cell(i),cell(i+1.),f-i);if(k<.5&&f>=15.&&f<16.)s=cell(15.);
    float e=ve.x*1.3-.15,a=s.a*al*(ve.x>.001?smoothstep(e-.12,e+.12,s.b):1.),t=toon(s.g);vec3 c;
    if(k<.5)c=ramp(s.r*1.25-ve.y,t,vc.rgb);else c=vc.rgb*mix(vec3(.6,.57,.68),vec3(1.12,1.1,1.06),t);
    o=vec4(c*a,a*(1.-vk.z));}
  else if(k<3.){float d=length(p),g=pow(max(0.,1.-d),2.3),st=exp(-abs(p.y)*20.)*pow(max(0.,1.-abs(p.x)),2.)*.5;vec4 n=texture2D(N,p*.22+sd+T*.04);
    float I=(g*(.45+.9*n.r)+st)*al;vec3 c=vc.rgb*I*1.3+pow(g,3.)*.75*al;o=vec4(c,min(1.,max(c.r,max(c.g,c.b)))*.4);}
  else if(k<4.){float w=1.-abs(p.y),I=w*sqrt(w)*pow(vu.x,1.5)*al;vec3 c=vc.rgb*I*1.3+pow(w,4.)*vu.x*vu.x*al*.8;o=vec4(c,min(1.,max(c.r,max(c.g,c.b)))*.45);}
  else if(k<5.){float L=ve.z;vec4 n=texture2D(N,vec2(vu.x*L*.016-T*2.6+sd,p.y*.2+sd)),m=texture2D(N,vec2(vu.x*L*.03-T*4.2,p.y*.34+sd*2.));
    float y=p.y+(n.r-.5)*.42,q=1.-ve.x,cr=smoothstep(.26*q,.07*q,abs(y)),sh=pow(max(0.,1.-abs(y)),1.7)*(.3+1.5*m.b+.4*n.r)*smoothstep(ve.x*1.2-.3,ve.x*1.2,n.a),cp=smoothstep(0.,.5/L*10.,vu.x)*smoothstep(1.,1.-4./L,vu.x);
    vec3 c=(vc.rgb*sh*1.25+mix(vc.rgb,vec3(1.),.86)*cr)*al*cp;o=vec4(c,min(1.,cr*.9+sh*.45)*al*cp);}
  else if(k<6.){float L=ve.z,e=pow(max(0.,sin(vu.x*3.1416)),.45);float f=((texture2D(N,vec2(vu.x*L*.0045+sd,sd*3.)).r-.5)*1.25+(texture2D(N,vec2(vu.x*L*.02+sd*5.,sd)).a-.5)*.5)*e;
    float g=f+(texture2D(N,vec2(vu.x*L*.009+sd*7.,sd*2.)).r-.5)*1.7*e*vu.x,d=abs(p.y-f),b=abs(p.y-g),br=smoothstep(.35,.6,texture2D(N,vec2(vu.x*.8+sd,.3)).r)*.7;
    float q=1.-ve.x,cr=smoothstep(.06,.016,d*(1.+ve.x))+smoothstep(.035,.008,b)*br,gl=(.05/(d+.05)-.05)+(.022/(b+.03)-.03)*br;gl=max(0.,gl)*smoothstep(1.,.55,abs(p.y));
    vec3 c=(vc.rgb*gl*1.5+vec3(.95,1.,1.)*min(cr,1.))*al*q;o=vec4(c,min(1.,cr+gl*.5)*al*q);}
  else{float L=ve.z,w=max(0.,1.-abs(p.y));vec4 n=texture2D(N,vec2(p.y*.42+sd,vu.x*L*.0016-T*.5)),m=texture2D(N,vec2(p.y*.9+sd*2.,vu.x*L*.003-T*1.1));
    float f=(1.-vu.x)*(1.-vu.x)*smoothstep(0.,.03,vu.x),I=w*sqrt(w)*(.3+1.9*m.b*n.r+.6*n.r)*f*al,cr=pow(w,5.)*(.5+.7*n.r)*f*al;vec3 c=vc.rgb*I*1.35+mix(vc.rgb,vec3(1.),.7)*cr;o=vec4(c,min(1.,I+cr)*.5);}
  if(o.a+o.r+o.g+o.b<.004)discard;gl_FragColor=o;}`;
  const SB = 20, SM = 1700, LAY = 3; let sb = [], sn = [0, 0, 0], sbuf;
  const CAP = [500, 700, 900]; // 층: 0 연기, 1 불, 2 빛. 아래층부터 그린다
  function S(l, k, x, y, z, s, ax, ay, az, rot, r, g, b, al, fr, add, sd, er = 0, ht = 0, ln = 0) { const n = sn[l]; if (n >= CAP[l]) return; sn[l]++; const a = sb[l], i = n * SB; a[i] = x / 10; a[i + 1] = GY(x, y) + z / 10; a[i + 2] = y / 10; a[i + 3] = s / 10; a[i + 4] = ax; a[i + 5] = ay; a[i + 6] = az; a[i + 7] = rot; a[i + 8] = r; a[i + 9] = g; a[i + 10] = b; a[i + 11] = al; a[i + 12] = k; a[i + 13] = fr; a[i + 14] = add; a[i + 15] = sd; a[i + 16] = er; a[i + 17] = ht; a[i + 18] = ln; a[i + 19] = 0; }
  const GY = (x, y) => gz.length > 1 ? gz(x, y) : gz(y); // 맵 엔진이 바뀌어도(높이가 x에도 달림) 그대로 쓴다
  function seg(l, k, x, y, z, X, Y, Z, w, r, g, b, al, sd, er = 0, fr = 0, add = 0, ht = 0) { const ax = (X - x) / 10, ay = GY(X, Y) - GY(x, y) + (Z - z) / 10, az = (Y - y) / 10; S(l, k, x, y, z, w, ax, ay, az, 0, r, g, b, al, fr, add, sd, er, ht, Math.max(1, Math.hypot(ax, ay, az) * 10)); }

  /* ---------- 2) 땅에 스미는 데칼 ---------- */
  const DV = `attribute vec4 a0,a1,a2,a3,a4;varying vec4 vc,vk;varying vec2 p;varying float df;
void main(){p=position.xz*2.;vc=a2;vk=vec4(a1.zw,a4.xy);df=a4.z;float c=cos(a0.w),s=sin(a0.w);vec2 q=p*a1.xy;q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
  vec2 e=clamp(q/max(a1.x,a1.y)*.5+.5,0.,1.);float h=mix(mix(a3.x,a3.y,e.x),mix(a3.z,a3.w,e.x),e.y),m=dot(a3,vec4(.25));vec2 b=1.-(e*2.-1.)*(e*2.-1.);h-=m*b.x*b.y;
  vec4 v=viewMatrix*vec4(a0.x+q.x,a0.y+h,a0.z+q.y,1.);gl_Position=projectionMatrix*v;v.z+=.7+a4.w;vec4 z=projectionMatrix*v;gl_Position.z=z.z/z.w*gl_Position.w;}`;
  const DF = `precision highp float;uniform sampler2D N;uniform float T;varying vec4 vc,vk;varying vec2 p;varying float df;
float G(float x,float w){x/=w;return exp(-x*x);}
void main(){float k=vk.x,t=vk.y,sd=vk.z,al=vc.a,r=length(p),a=atan(p.y,p.x)/6.2832;vec3 m=vc.rgb,c=vec3(0);float A=0.;
  if(r>1.&&k<8.5)discard;
  if(k<.5){float I=pow(1.-r,1.7)*(.7+.6*texture2D(N,p*.24+sd).r);c=m*I;A=I*.35;}
  else if(k<1.5){float w=texture2D(N,vec2(a*3.,r*.35-T*.14+sd)).b,n=texture2D(N,vec2(a*2.+T*.03,r*.3-T*.1+sd)).r;float I=smoothstep(1.,.15,r)*(.22+.3*n)+G(r-.66-(n-.5)*.24,.17)*(.3+1.1*w);I*=smoothstep(1.,.8,r);c=m*I*1.1+w*w*I*.35;A=I*.5;}
  else if(k<2.5){float n=texture2D(N,vec2(a*7.,T*.06+sd)).r,e=r+(n-.5)*.055,w=texture2D(N,vec2(a*10.,r*1.6+T*.1)).b,q=texture2D(N,vec2(a*4.-T*.02,r*.7)).r;float rim=smoothstep(1.,.93,e)*pow(smoothstep(.45,.93,e),2.2),I=rim*(.35+.5*q+.75*w)+.15*smoothstep(1.,.92,e)*(.4+q);c=m*I+rim*rim*w*.25;A=I*.6;}
  else if(k<3.5){float n=texture2D(N,vec2(a*4.+T*.05,r*.55+T*.8+sd)).b,g=texture2D(N,vec2(a*3.,r*.4+T*.3)).r,q=1.-fract(T*1.1+sd),lb=smoothstep(-.1,.75,cos((a+T*.22)*25.1327));
    float I=G(r-.8,.11)*lb*(.6+.8*g)*1.2+n*smoothstep(1.,.8,r)*smoothstep(.1,.45,r)*.75+G(r-q*.9,.1)*(1.-q)*.6*(.4+g)+pow(1.-r,3.)*.7;I*=smoothstep(1.,.9,r);c=m*I*1.2+pow(I,3.)*.12;A=min(1.,I)*.7;}
  else if(k<4.5){float n=texture2D(N,vec2(a*3.-T*.12,r*.5-T*.2+sd)).r,w=texture2D(N,vec2(a*5.-T*.3,r*.9)).b,f=fract(a*3.-T*.55),tl=f*f*f;
    float I=G(r-.8-(n-.5)*.1,.1)*(.35+1.2*tl+.4*w)+smoothstep(.95,.3,r)*(.12+.2*n);I*=smoothstep(1.,.9,r);c=m*I*1.25+tl*G(r-.8,.05)*.6;A=min(1.,I)*.62;}
  else if(k<5.5){float s=a*2.+r*.85-T*.3,n=texture2D(N,vec2(s,r*.5-T*.12+sd)).b,w=texture2D(N,vec2(a*3.+r*1.3-T*.5,r*.4)).r;float I=(n*1.15+w*w*.5)*smoothstep(1.,.5,r)*smoothstep(-.05,.3,r)+pow(1.-r,2.6)*.6;c=m*min(I,1.2)*1.1+n*n*pow(1.-r,1.5)*.28;A=min(1.,I)*.58;}
  else if(k<6.5){float f=.06+.9*t,d=r-f;vec4 n=texture2D(N,vec2(a*4.,r*.45-t*.55+sd)),w=texture2D(N,vec2(a*7.+.2,r*.8-t*.9+sd*2.));d+=(n.r-.5)*.13;
    float bd=smoothstep(.05,-.02,d)*smoothstep(-.24-.3*n.g,.0,d),er=smoothstep(t*1.25-.35,t*1.25+.05,n.g*.55+w.r*.45),sh=smoothstep(.35,.7,w.g+d*1.4);
    float D=bd*er*.85*df*al*(1.-t*.4);vec3 dc=mix(vec3(.5,.42,.4),vec3(.97,.9,.8),sh);float ho=(G(d,.045)*(.45+w.b)+bd*n.b*.45)*(1.-t)*er*al;c=mix(dc,m,.16)*D+(m*1.15+(1.-t)*.12*w.b)*ho;A=min(1.,D+ho*.45);}
  else if(k<7.5){vec4 n=texture2D(N,p*.33+sd),w=texture2D(N,p*.21+sd*2.);float s=smoothstep(1.,.2,r+(n.g-.5)*.75+(w.r-.5)*.3)*.6,ck=pow(texture2D(N,p*.3+sd*3.+(w.ra-.5)*.12).b,.8)*smoothstep(.95,.1,r),gl=ck*exp(-t*1.5);
    A=min(.92,s+ck*.45)*al;c=vec3(.075,.06,.07)*A+vec3(1.,.42,.08)*gl*1.3*al;gl_FragColor=vec4(c,A);return;}
  else if(k<8.5){float s=a*2.+.55/(r+.22)+T*.9,n=texture2D(N,vec2(s,r*.5+T*.5)).r,w=texture2D(N,vec2(a*3.+.8/(r+.2)+T*1.5,r*.7+T*.8)).b,q=r+(n-.5)*.16;
    float bk=smoothstep(.62,.4,q)*.96+smoothstep(1.,.5,q)*.35,rm=G(q-.56,.11)*(.55+n)+w*smoothstep(1.,.55,q)*smoothstep(.2,.55,q)*.95;c=vec3(.03,.01,.06)*bk+m*rm*1.2+pow(rm,3.)*.18;A=min(1.,max(bk,rm*.6));}
  else if(k<9.5){vec2 q=pow(abs(p),vec2(2.6));float s=pow(q.x+q.y,1./2.6);if(s>1.)discard;float n=texture2D(N,vec2(a*3.+sd,s*.4-T*.35)).r,w=texture2D(N,vec2(a*5.+sd,s*.6-T*.5)).b;
    float I=G(s-.7-(n-.5)*.22,.15)*(.75+.6*w)+smoothstep(.95,.4,s)*.34;I*=smoothstep(1.,.86,s);c=m*I*1.15+w*G(s-.7,.08)*.35;A=min(1.,I)*.8;}
  else if(k<10.5){float x=p.x*t,n=texture2D(N,vec2(x*.012-T*.55,p.y*.16+sd)).b,g=texture2D(N,vec2(x*.02-T*.8,p.y*.3)).r,v=fract(x*.018-abs(p.y)*-.32-T*1.3),q=smoothstep(.25,1.,v)*smoothstep(1.,.93,v);
    float I=(pow(1.-abs(p.y),1.3)*(q*(.5+.7*g)+n*.6+.1))*smoothstep(1.,.55,abs(p.x));c=m*I*1.15+q*n*I*.4;A=min(1.,I)*.55;}
  else{float s=smoothstep(1.,.1,r)*al;gl_FragColor=vec4(0.,0.,0.,s);return;}
  if(k<5.5||k>7.5){c*=al;A*=al;}if(A+c.r+c.g+c.b<.004)discard;gl_FragColor=vec4(c,A);}`;
  const DM = 420, K = { pool: 0, aura: 1, range: 2, target: 3, select: 4, rune: 5, shock: 6, scorch: 7, hole: 8, mark: 9, flow: 10, shade: 11 }; let da, dn = 0, dbuf;
  const surf = (x, y) => GY(x, y) * 10 + lz(x, y);
  function Dc(k, x, y, z, sx, sz, rot, c0, c1, c2, al, t = 0, sd = 0, dust = 1) { // z가 없으면 그 자리 면 위
    if (dn >= DM || al <= .01) return; const i = dn++ * SB, l = lz(x, y), h0 = GY(x, y) * 10 + (z === undefined ? l + 3 : z), a = da, m = Math.max(sx, sz), lim = m * .035; a[i] = x / 10; a[i + 1] = h0 / 10; a[i + 2] = y / 10; a[i + 3] = rot; a[i + 4] = sx / 10; a[i + 5] = sz / 10; a[i + 6] = k; a[i + 7] = t; a[i + 8] = c0; a[i + 9] = c1; a[i + 10] = c2; a[i + 11] = al;
    const up = l > 0 && !REL, s0 = up ? GY(x, y) * 10 : REL ? h0 - 4 : surf(x, y); for (let j = 0; j < 4; j++) { const X = x + (j & 1 ? m : -m), Y = y + (j & 2 ? m : -m), q = m < 30 ? 0 : (up ? GY(X, Y) * 10 : surf(X, Y)) - s0; a[i + 12 + j] = REL && (k === K.range || Math.abs(q) > lim * 12) ? 0 : Math.max(-lim, Math.min(lim, q / 10)); }
    a[i + 16] = sd; a[i + 17] = 0; a[i + 18] = dust; a[i + 19] = REL ? k === K.range ? 80 : .8 : 0;
  }
  const TD = Array.from({ length: 56 }, () => ({ d: 0, t: 0 })); let tdi = 0; // 잠깐 있다 사라지는 데칼
  function timed(k, x, y, z, s, c, al, d, dust = 1, dl = 0) { if (k === K.scorch) for (const q of TD) if (q.k === k && q.t < q.d && Math.abs(q.x - x) + Math.abs(q.y - y) < s) { q.t = Math.min(q.t, .3); q.s = Math.max(q.s, s); return; } let o = TD[tdi]; for (let i = 0; i < TD.length && o.t < o.d; i++) { tdi = (tdi + 1) % TD.length; o = TD[tdi]; if (i > 40 && o.k !== K.shock) break; } tdi = (tdi + 1) % TD.length; o.k = k; o.x = x; o.y = y; o.z = z; o.s = s; o.c = rgb(c); o.al = al; o.d = d; o.t = -dl; o.sd = R(); o.dust = dust; o.rot = R() * TA; }

  /* ---------- 3) 유도탄 꼬리: 지나온 길을 잇는 띠 ---------- */
  const TN = 160, TP = 15, TB = 12, TL = .5; let trails = [], tv, ti, tvb, tib, tvn = 0, tin = 0;
  const RV = `attribute vec4 b0,b1,b2;uniform vec3 SA[10],SB[10],SC[10];varying vec4 k;varying float up,al;varying vec3 cA,cB,cC;void main(){float q=floor(b2.z*.1+.001);int i=int(q);cA=SA[i];cB=SB[i];cC=SC[i];if(q>6.5&&q<7.5){vec3 h=.62+.38*cos(6.2832*(b2.y*.0042+vec3(0.,.33,.67)));cA=h*.72;cB=h;}vec4 v=viewMatrix*vec4(b0.xyz,1.);vec3 A=(viewMatrix*vec4(b1.xyz,0.)).xyz,s=normalize(cross(A,v.xyz)+vec3(1e-5));v.xyz+=s*b0.w*b1.w;k=vec4(sign(b0.w),b2.x,b2.y,b2.z-q*10.);up=s.y*sign(b0.w);al=b2.w;gl_Position=projectionMatrix*v;}`;
  const RF = `precision highp float;uniform sampler2D N;varying vec4 k;varying float up,al;varying vec3 cA,cB,cC;
${RAMPG}
void main(){vec4 n=texture2D(N,vec2(k.z*.0055+k.w,k.x*.1+k.w*3.)),m=texture2D(N,vec2(k.z*.011+k.w*2.,k.x*.16));float e=1.-abs(k.x),a=smoothstep(0.,.13,e*1.1+(n.g-.5)*.85-mix(.0,1.05,k.y*k.y))*al,t=toon(.5+up*.28+(m.g-.5)*.7);
  float h=1.15-k.y*5.5+(e-.5)*.5+(m.r-.5)*.4;vec3 c=mix(mix(cA,cB,t),ramp(h,t,cC),smoothstep(.1,.3,h));a*=.86-k.y*.42;if(a<.01)discard;gl_FragColor=vec4(c*a,a);}`;
  function trail(m) { // 유도탄 뒤 불꽃과 연기. 유도탄이 사라져도 꼬리는 남아 흩어진다
    let o = m.fxT; if (!o || o.m !== m) { o = null; for (const q of trails) if (!q.m && !q.n) { o = q; break; } if (!o) return; o.m = m; o.n = 0; o.sd = R() * .99 + (m.sk | 0) * 10; o.len = 0; m.fxT = o; } const w = m.size || 1; o.at = clk; o.w = w; o.x = m.x; o.y = m.y; o.z = m.z || 0;
    let dx = m.dx, dy = m.dy, dz = m.dz; if (dx === undefined) { const i = (o.n - 1) * 5; dx = o.n ? m.x - o.p[i] : 0; dy = o.n ? m.y - o.p[i + 1] : 0; dz = o.n ? (m.z || 0) - o.p[i + 2] : 1; const h = Math.hypot(dx, dy, dz) || 1; dx /= h; dy /= h; dz /= h; } o.dx = dx; o.dy = dy; o.dz = dz;
    const q = 9 * w, x = m.x - dx * q, y = m.y - dy * q, z = (m.z || 0) - dz * q, p = o.p; let i = o.n * 5; if (o.n) { const d = Math.hypot(x - p[i - 5], y - p[i - 4], z - p[i - 3]); if (d < 13) return; o.len += d; } if (o.n >= TP) { p.copyWithin(0, 5, TP * 5); i -= 5; o.n--; } p[i] = x; p[i + 1] = y; p[i + 2] = z; p[i + 3] = clk; p[i + 4] = o.len; o.n++;
  }
  function drawTrails() {
    tvn = tin = 0; for (const o of trails) { if (!o.n) continue; const p = o.p, live = o.m && !o.m.dead && clk - o.at < .07; let k = 0; while (k < o.n && clk - p[k * 5 + 3] > TL) k++; if (k) { p.copyWithin(0, k * 5, o.n * 5); o.n -= k; } if (!live) o.m = o.m && o.m.dead ? null : clk - o.at > .3 ? null : o.m; if (!o.n) continue;
      const N1 = o.n + (live ? 1 : 0), w0 = Math.min(2.2, o.w); if (live) { const e = o.n * 5; p[e] = o.x - o.dx * 9 * o.w; p[e + 1] = o.y - o.dy * 9 * o.w; p[e + 2] = o.z - o.dz * 9 * o.w; p[e + 3] = clk; p[e + 4] = o.len + 6; }
      if (N1 > 1) for (let i = 0; i < N1; i++) { const a = i * 5, b = Math.min(i + 1, N1 - 1) * 5, c = Math.max(0, i - 1) * 5, age = Math.min(1, (clk - p[a + 3]) / TL), tx = p[b] - p[c], ty = p[b + 1] - p[c + 1], tz = p[b + 2] - p[c + 2] + (GY(p[b], p[b + 1]) - GY(p[c], p[c + 1])) * 10, w = (2.6 + 5.4 * Math.sqrt(age)) * w0 / 10, wx = p[a] / 10, wy = GY(p[a], p[a + 1]) + (p[a + 2] + age * 10) / 10, wz = p[a + 1] / 10;
        for (let s = -1; s < 2; s += 2) { const v = tvn++ * TB; tv[v] = wx; tv[v + 1] = wy; tv[v + 2] = wz; tv[v + 3] = s; tv[v + 4] = tx; tv[v + 5] = tz; tv[v + 6] = ty; tv[v + 7] = w; tv[v + 8] = age; tv[v + 9] = p[a + 4]; tv[v + 10] = o.sd; tv[v + 11] = i ? 1 : 0; }
        if (i) { const n = tvn; ti[tin++] = n - 4; ti[tin++] = n - 3; ti[tin++] = n - 2; ti[tin++] = n - 2; ti[tin++] = n - 3; ti[tin++] = n - 1; } }
      if (live) { const f = o.w * rr(24, 32), q = 8 * o.w, x = o.x - o.dx * q, y = o.y - o.dy * q, z = o.z - o.dz * q; seg(1, 0, x, y, z, x - o.dx * f, y - o.dy * f, z - o.dz * f, 15 * w0, 1, .47, .1, 1, o.sd, 0, 26 + Math.floor(clk * 30 + o.sd * 9) % 3, .35, -.12); S(2, 2, x, y, z, 34 * w0, 0, 0, 0, 0, 1, .62, .22, .75, 0, 0, o.sd); }
    }
  }

  /* ---------- 입자 저장소: 생기고 사라지는 것은 전부 여기 ---------- */
  const PM = 900, PF = 26, D = new Float32Array(PM * PF); let pn = 0, act = 0; // act: 최근 폭발 양. 겹치면 저절로 가볍게 그린다
  // 0x 1y 2z 3vx 4vy 5vz 6중력 7저항 8t 9수명 10크기 11끝 크기 12각 13회전 14r 15g 16b 17진하기 18종류 19첫 칸 20끝 칸 21더하기 22씨앗 23층 24삭기 25열 식기
  function P(l, k, x, y, z, d, s0, s1, c, al) { if (pn >= PM) return -1; const i = pn++ * PF, q = rgb(c); D.fill(0, i, i + PF); D[i] = x; D[i + 1] = y; D[i + 2] = z; D[i + 7] = 1; D[i + 9] = d; D[i + 10] = s0; D[i + 11] = s1; D[i + 14] = q[0]; D[i + 15] = q[1]; D[i + 16] = q[2]; D[i + 17] = al; D[i + 18] = k; D[i + 22] = R(); D[i + 23] = l; return i; }
  const V = (i, x, y, z, g = 0, dr = 1) => { if (i < 0) return i; D[i + 3] = x; D[i + 4] = y; D[i + 5] = z; D[i + 6] = g; D[i + 7] = dr; return i; }, FR = (i, a, b, add = 0, er = 0, ht = 0) => { if (i >= 0) { D[i + 19] = a; D[i + 20] = b; D[i + 21] = add; D[i + 24] = er; D[i + 25] = ht; } return i; }, RO = (i, a, v, dl = 0) => { if (i >= 0) { D[i + 12] = a; D[i + 13] = v; D[i + 8] = -dl; } return i; };
  function tick(dt) {
    clk += dt; act *= Math.pow(.05, dt); for (let n = 0; n < pn; n++) { const i = n * PF; if ((D[i + 8] += dt) >= D[i + 9]) { pn--; if (n < pn) D.copyWithin(i, pn * PF, pn * PF + PF); n--; continue; } if (D[i + 8] < 0) continue; const f = D[i + 7] < 1 ? Math.pow(D[i + 7], dt * 60) : 1; D[i] += D[i + 3] * dt; D[i + 1] += D[i + 4] * dt; D[i + 2] += D[i + 5] * dt; D[i + 3] *= f; D[i + 4] *= f; D[i + 5] = D[i + 5] * f - D[i + 6] * dt; D[i + 12] += D[i + 13] * dt; if (D[i + 6] > 0 && (REL || D[i + 2] < 3)) { const h = (REL ? fz(D[i], D[i + 1], D[i + 2]) : lz(D[i], D[i + 1])) + 3; if (D[i + 2] < h) { D[i + 2] = h; D[i + 5] *= -.4; D[i + 3] *= .6; D[i + 4] *= .6; } } }
    for (const o of TD) if (o.t < o.d) o.t += dt;
  }
  function drawP() {
    for (let n = 0; n < pn; n++) { const i = n * PF, t = D[i + 8]; if (t < 0) continue; const k = t / D[i + 9], kd = D[i + 18], l = D[i + 23]; let al = D[i + 17], s = D[i + 10] + (D[i + 11] - D[i + 10]) * (1 - (1 - k) * (1 - k));
      if (kd < 2) S(l, kd, D[i], D[i + 1], D[i + 2], D[i + 19] < 24 ? s * .74 : s, 0, 0, 0, D[i + 12], D[i + 14], D[i + 15], D[i + 16], al, D[i + 19] + (D[i + 20] - D[i + 19]) * k, D[i + 21], D[i + 22], D[i + 24] * k * k, D[i + 25] * k);
      else if (kd === 3) { const q = .05, x = D[i], y = D[i + 1], z = D[i + 2]; seg(l, 3, x - D[i + 3] * q, y - D[i + 4] * q, Math.max(1, z - D[i + 5] * q), x, y, z, s, D[i + 14], D[i + 15], D[i + 16], al * (1 - k * k), D[i + 22]); }
      else S(l, kd, D[i], D[i + 1], D[i + 2], s, 0, 0, 0, D[i + 12], D[i + 14], D[i + 15], D[i + 16], al * (1 - k) * (1 - k), 0, 0, D[i + 22]); }
    for (const o of TD) if (o.t < o.d && o.t >= 0) { const k = o.t / o.d; if (o.k === K.shock) Dc(K.shock, o.x, o.y, o.z, o.s, o.s, o.rot, o.c[0], o.c[1], o.c[2], o.al, 1 - (1 - k) * (1 - k), o.sd, o.dust); else if (o.k === K.scorch) Dc(K.scorch, o.x, o.y, o.z, o.s, o.s, o.rot, 0, 0, 0, Math.min(1, o.t * 12) * Math.min(.95, (o.d - o.t) * .3), o.t, o.sd); else Dc(o.k, o.x, o.y, o.z, o.s * (1.15 - .25 * k), o.s * (1.15 - .25 * k), o.rot, o.c[0], o.c[1], o.c[2], o.al * Math.sin(Math.min(1, k * 1.6 + .12) * Math.PI), 0, o.sd); }
  }

  /* ---------- 광선·번개 저장소 ---------- */
  const RAY = Array.from({ length: 90 }, () => ({ d: 0, t: 1 })); let rai = 0;
  function hold(k, x, y, z, X, Y, Z, w, c, d) { const o = RAY[rai = (rai + 1) % RAY.length]; o.k = k; o.x = x; o.y = y; o.z = z; o.X = X; o.Y = Y; o.Z = Z; o.w = w; o.c = rgb(c); o.d = d; o.t = 0; o.sd = R(); o.f = 1; }
  function drawR(dt) { for (const o of RAY) { if (o.t >= o.d) continue; const k = o.t / o.d; if (o.k === 5) seg(2, 5, o.x, o.y, o.z, o.X, o.Y, o.Z, o.w, o.c[0], o.c[1], o.c[2], 1, (o.sd + Math.floor(o.t * 26) * .37) % 1, k * k); else seg(2, o.k, o.x, o.y, o.z, o.X, o.Y, o.Z, o.w * (1 - k * .55), o.c[0], o.c[1], o.c[2], Math.min(1, (1 - k) * 2.2), o.sd, k * .85); o.t += dt; } }

  /* ---------- 공용 API ---------- */
  const lite = () => (World.q > 0 || reduce ? 1 : 0) + (pn > 520 || act > 7 ? 1 : 0), Z = s => !s ? 1 : s > 8 ? s / 60 : s; // 크기 1 = 승용차 한 대. 큰 수는 지름으로 알아듣는다
  function sparks(x, y, z, n, c = '#ffb64a', v = 1) { if (lite()) n = Math.ceil(n * .5); for (let i = 0; i < n; i++) { const a = R() * TA, q = rr(70, 330) * v; V(P(2, 3, x, y, z, rr(.22, .6), rr(3, 5.5), 1.5, c, 1), Math.cos(a) * q, Math.sin(a) * q, rr(40, 330) * v, 620, .965); } }
  function smoke(x, y, z, size = 1, c = '#8d8792', d = 1, vz = 55) { const s = Z(size); return FR(RO(V(P(0, 1, x, y, z, d * rr(.8, 1.15), 34 * s, 62 * s, c, .92), rr(-14, 14) * s, rr(-14, 14) * s, vz * rr(.7, 1.2), 0, .97), R() * TA, rr(-.7, .7)), 16, 22.6, 0, .55); }
  function dust(x, y, size = 1, z) { const s = Z(size), h = z ?? lz(x, y) + 6; for (let i = 0; i < (lite() ? 1 : 2); i++) FR(RO(V(P(0, 1, x + rr(-6, 6) * s, y + rr(-5, 5) * s, h, rr(.45, .75), 20 * s, 40 * s, '#cdbfa6', .7), rr(-26, 26) * s, rr(-20, 20) * s, rr(12, 34), 0, .95), R() * TA, rr(-1, 1)), 17, 22.8, 0, .7); }
  function steam(x, y, z, size = 1) { const s = Z(size); for (let i = 0; i < (lite() ? 1 : 3); i++) FR(RO(V(P(0, 1, x + rr(-5, 5) * s, y + rr(-4, 4) * s, z, rr(.45, .8), 9 * s, 34 * s, '#f1f5f8', .66), rr(-16, 16), rr(-12, 12), rr(50, 95), 0, .95), R() * TA, rr(-1.4, 1.4), i * .05), 17, 22.8, 0, .8); }
  function hit(x, y, z, c = '#ffd27a', size = 1) { const s = Z(size); FR(RO(P(1, 0, x, y, z, .13, 26 * s, 46 * s, c === '#fff' || c === '#ffffff' ? '#ffb64a' : c, 1), R() * TA, 0), 24 + (R() < .5 ? 0 : .001), 24, .35, .9, .35); P(2, 2, x, y, z, .16, 52 * s, 30 * s, c, .7); if (!lite() || R() < .5) sparks(x, y, z, 2 + s * 3, c); }
  function burst(x, y, z, ax, ay, size = 1, c = '#ffc46b') { // 때린 쪽 반대로 쏟아지는 불똥. 처음엔 빠르고 금세 힘이 빠진다
    const a = Math.atan2(ay, ax), n = Math.ceil((lite() ? 4 : 9) * Math.min(1.6, size)); P(2, 2, x, y, z, .11, 120 * size, 40 * size, '#fff2d0', act > 5 ? .35 : .8); for (let i = 0; i < n; i++) { const q = a + rr(-.62, .62), v = rr(260, 620) * Math.sqrt(size); V(P(2, 3, x, y, z, rr(.16, .38), rr(4.5, 8), 1.5, i % 3 ? c : '#ffffff', 1), Math.cos(q) * v, Math.sin(q) * v, rr(30, 260), 620, .93); }
  }
  function boom(x, y, z = 14, size = 1) {
    const s = Math.min(2.3, Z(size)) * Math.max(.5, Math.min(1, 1.15 - act * .05)), L = lite(), q = Math.sqrt(s), g = z - 12; act += s; if (L > 1 && s < .6) { FR(RO(P(1, 0, x, y, z, .34, 30 * s, 62 * s, WARM, 1), rr(-1, 1), 0), 2, 15, .1); return; }
    RO(P(2, 2, x, y, z + 6, .26, 170 * s, 110 * s, '#ff8a2c', act > 5 ? .2 : .42), rr(-.3, .3), 0); if (act < 5) FR(RO(P(1, 0, x, y, z + 4, .1, 58 * s, 86 * s, '#ff9a2a', .95), R() * TA, 0), 25, 25, .08, .85, .3); // 첫 섬광
    FR(RO(V(P(1, 0, x, y, z + 12 * s, .5 + .2 * q, 70 * s, 112 * s, WARM, 1), 0, 0, 34 * s, 0, .97), rr(-.7, .7), rr(-.25, .25)), .6, 15, .12); // 가운데 불덩이
    const n = L ? 1 : s < .6 ? 2 : 3; for (let i = 0; i < n; i++) { const a = R() * TA, d = rr(18, 34) * s; FR(RO(V(P(1, 0, x + Math.cos(a) * d, y + Math.sin(a) * d * .8, z + rr(0, 22) * s, rr(.36, .6) * q, 34 * s, rr(56, 78) * s, WARM, 1), Math.cos(a) * 60 * s, Math.sin(a) * 60 * s, rr(20, 90) * s, 0, .94), rr(-1.2, 1.2), rr(-.6, .6), rr(0, .09)), 1.2, 15, .1); }
    if (s > .55) for (let i = 0; i < (L ? 1 : 2); i++) { const a = R() * TA; const k = smoke(x + Math.cos(a) * 20 * s, y + Math.sin(a) * 16 * s, z + 22 * s, .82 * s, i % 2 ? '#a29aa8' : '#7c7484', .62 * q, 90); if (k >= 0) { D[k + 17] = .8; D[k + 24] = .95; } RO(k, R() * TA, rr(-.5, .5), .16 + i * .07); }
    sparks(x, y, z, 5 + s * 6); if (!L) for (let i = 0; i < 4 * q; i++) V(P(2, 3, x + rr(-20, 20) * s, y + rr(-20, 20) * s, z + rr(5, 30), rr(.7, 1.4), 4.5, 2, '#ff9a3c', 1), rr(-30, 30), rr(-30, 30), rr(60, 150), 18, .985); // 오래 떠오르는 불티
    if (s > .45) timed(K.shock, x, y, g + 3, 78 * s, WARM, .9, .42 + .1 * q); if (s > .7) timed(K.scorch, x, y, g + 1.4, 34 * s, WARM, 1, 5);
  }
  function muzzle(x, y, z, a, size = 1, kind = 'gun') { // 총구: 앞으로 뿜는 화염 + 빛 + 연기
    const s = Z(size), C = kind === 'rail' ? '#25e6c4' : kind === 'shock' ? '#55c8ff' : kind === 'flame' ? '#ff6a14' : '#ff9a2e', L = (kind === 'gun' ? 46 : kind === 'rocket' ? 74 : kind === 'flame' ? 92 : 80) * s, w = (kind === 'gun' ? 34 : 54) * s, d = kind === 'gun' ? .07 : .13, c = Math.cos(a), n = Math.sin(a), q = rgb(C), o = JET[jei = (jei + 1) % JET.length]; o.x = x; o.y = y; o.z = z; o.X = x + c * L; o.Y = y + n * L; o.Z = z + 2; o.w = w; o.c = q; o.d = d; o.t = 0; o.f = 26 + Math.floor(R() * 3); o.sd = R();
    P(2, 2, x + c * 6, y + n * 6, z, d + .05, 62 * s, 40 * s, C, .85); if (kind === 'shock') { for (let i = 0; i < 2; i++) bolt(x, y, z, x + c * rr(16, 34) * s + rr(-12, 12), y + n * rr(16, 34) * s + rr(-12, 12), z + rr(-6, 14), C); return; }
    if (kind === 'rail') sparks(x + c * 10, y + n * 10, z, 6, C); const m = kind === 'gun' ? (R() < .4 ? 1 : 0) : lite() ? 1 : 3; for (let i = 0; i < m; i++) { const v = rr(30, 110) * s; FR(RO(V(P(0, 1, x + c * 12 * s, y + n * 12 * s, z, rr(.35, .7), 10 * s, rr(26, 38) * s, '#b9b4bd', .66), c * v + rr(-14, 14), n * v + rr(-14, 14), rr(16, 40), 0, .93), R() * TA, rr(-1, 1), i * .03), 17, 22.8, 0, .8); }
  }
  const JET = Array.from({ length: 48 }, () => ({ d: 0, t: 1 })); let jei = 0;
  function drawJ(dt) { for (const o of JET) if (o.t < o.d) { const k = o.t / o.d; seg(1, 0, o.x, o.y, o.z, o.x + (o.X - o.x) * (.7 + .4 * k), o.y + (o.Y - o.y) * (.7 + .4 * k), o.Z, o.w * (1 - k * .3), o.c[0], o.c[1], o.c[2], 1, o.sd, k * .85, o.f, .3, k * .4 - .1); o.t += dt; } }
  function backblast(x, y, z, a, size = 1) { const s = Z(size), c = Math.cos(a), n = Math.sin(a); muzzle(x, y, z, a, s * .8, 'rocket'); for (let i = 0; i < (lite() ? 2 : 5); i++) { const v = rr(70, 190) * s, q = a + rr(-.45, .45); FR(RO(V(P(0, 1, x + c * 8, y + n * 8, z * .7, rr(.5, .95), 15 * s, rr(38, 56) * s, i % 2 ? '#d8ccb6' : '#a9a3ad', .8), Math.cos(q) * v, Math.sin(q) * v, rr(8, 40), 0, .93), R() * TA, rr(-1, 1), i * .02), 16.5, 22.8, 0, .7); } }
  function shock(x, y, R1, c = WARM, z) { timed(K.shock, x, y, z, R1 * 1.06, c, Math.min(1, .45 + 70 / R1), .32 + Math.min(.4, R1 / 500)); }
  function wave(x, y, R1, c, d = .4, dust = .3) { timed(K.shock, x, y, undefined, R1 * 1.06, c, Math.min(1, .35 + 60 / R1), d * 1.25, dust); }
  function bolt(x, y, z, X, Y, Z1, c = '#6fd6ff', d = .17) { const L = Math.hypot(X - x, Y - y, Z1 - z); hold(5, x, y, z, X, Y, Z1, Math.max(16, Math.min(46, 14 + L * .2)), c, d); }
  function ray(x, y, z, X, Y, Z1, w = 6, c = '#ff3355', d = .15) { if (d) { hold(4, x, y, z, X, Y, Z1, w * 3.4, c, d); return; } const q = rgb(c); seg(2, 4, x, y, z, X, Y, Z1, w * 3.4, q[0], q[1], q[2], 1, .3); }
  function pillar(x, y, z, h, w, c, al = 1) { const q = rgb(c); S(2, 6, x, y, z, w, 0, h / 10, 0, 0, q[0], q[1], q[2], al, 0, 0, (x * .013 + y * .007) % 1, 0, 0, h); } // 땅에서 솟는 빛기둥. 매 프레임
  function glow(x, y, R1, c = '#ffd21f', al = 1, kind = 'aura', z, rot = 0) { const q = rgb(c); Dc(K[kind] ?? 1, x, y, z, R1, R1, rot, q[0], q[1], q[2], al, 0, (Math.abs(x * .37 + y * .13) % 10) / 10); }
  function mark(x, y, z, sx, sy, rot, c, al = 1, sd = 0) { const q = rgb(c); Dc(K.mark, x, y, z, sx, sy, rot, q[0], q[1], q[2], al, 0, sd); } // 차 밑에 스미는 길쭉한 빛
  function flow(x, y, z, len, w, rot, c, al = 1) { const q = rgb(c); Dc(K.flow, x, y, z, len / 2, w / 2, rot, q[0], q[1], q[2], al, len / 2, 0); } // 길 따라 흐르는 빛
  function shade(x, y, z, sx, sy, rot, al) { Dc(K.shade, x, y, z, sx, sy, rot, 0, 0, 0, al); }
  function pool(x, y, z, R1, r, g, b, al) { Dc(K.pool, x, y, z, R1, R1, 0, r, g, b, al, 0, .2); }
  function flare(x, y, z, size, r, g, b, al, rot = 0) { S(2, 2, x, y, z, size, 0, 0, 0, rot, r, g, b, al, 0, 0, .4); }
  function flame(x, y, z, vx, vy, vz, d, size) { FR(RO(V(P(1, 0, x, y, z, d, size * .8, size * 1.35, WARM, 1), vx, vy, vz, 0, .94), rr(-1.4, 1.4), rr(-2, 2)), 2, 15, .22, 0, -.1); }
  function streak(x, y, z, vx, vy, vz, d, w, c) { V(P(2, 3, x, y, z, d, w, w * .5, c, 1), vx, vy, vz, 0, .985); }
  function shell(x, y, z, a) { if (FX.p.length < 900) { const v = rr(60, 110), q = a + Math.PI / 2 + rr(-.35, .35); FX.p.push({ db: 'casing', x, y, z, vx: Math.cos(q) * v, vy: Math.sin(q) * v, vz: rr(130, 220), t: 0, d: rr(.7, 1), a: a, b: 0, va: rr(-22, 22), s: 1 }); } } // 탄피는 진짜 입체 부품으로 튄다(game.js의 파편 물리)
  // 옛 함수가 넘겨주는 것들
  function part(tex, x, y, vx, vy, d, r, add, z, vz) {
    if (tex === 'fire') return flame(x, y, z, vx, vy, vz, d * 1.15, r * 1.5); if (tex === 'smoke') { const i = smoke(x, y, z, 1, '#8d8792', d); if (i >= 0) { V(i, vx, vy, vz, 0, .94); D[i + 10] = r * .9; D[i + 11] = r * 1.9; } return; }
    if (tex === 'dust') { const i = smoke(x, y, z, 1, '#cdbfa6', d); if (i >= 0) { V(i, vx, vy, vz, 0, .93); D[i + 10] = r * .7; D[i + 11] = r * 1.7; D[i + 17] = .72; } return; }
    const c = tex === 'cyan' ? '#58d2ff' : tex === 'red' ? '#ff4a26' : tex === 'gold' ? '#ffb83a' : '#fff0cf'; if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 30) return streak(x, y, z, vx, vy, vz, d, Math.min(7, r * .4), c); P(2, 2, x, y, z, d + .05, r * 1.3, r * .9, c, .7);
  }
  function pt(add, x, y, z, s, r, g, b, al, rot = 0) { if (add) S(2, 2, x, y, z, s * 1.25, 0, 0, 0, 0, r, g, b, al, 0, 0, (rot + .4) % 1); else S(0, 1, x, y, z, s * 1.2, 0, 0, 0, rot, r, g, b, al, 18, 0, rot); }
  function line(x, y, z, X, Y, Z1, c, k = 1) { const q = rgb(c); seg(2, 3, X, Y, Z1, x, y, z, 5, q[0], q[1], q[2], Math.min(1, k), 0); }
  function ring(r) { if (r.R < r.r) { timed(K.target, r.x, r.y, undefined, r.r * 1.5, r.c, 1, r.d + .2); return; } wave(r.x, r.y, r.R, r.c, r.d, r.w > 8 ? .8 : .35); }
  function beam(b) { if (b.k) return bolt(b.x, b.y, b.z, b.X, b.Y, b.Z, b.c, b.d); if (Math.hypot(b.X - b.x, b.Y - b.y, b.Z - b.z) < 20) return hit(b.x, b.y, b.z, b.c, 2); ray(b.x, b.y, b.z, b.X, b.Y, b.Z, Math.max(3, b.w * 1.5), b.c, Math.max(.07, b.d)); hit(b.X, b.Y, b.Z, b.c, .5 + b.w * .06); }
  const FLAT = { ring: 'range', disc: 'aura', mark: 'mark', scorch: 'scorch', sigil: 'rune', frame: 'select' }; // 누가 옛 바닥 도형을 놓아도 빛 데칼로 바꿔 그린다
  const QX = new THREE.Vector3(); function jet(x, y, z, X, Y, Z1, w, c) { const q = rgb(c); seg(1, 0, x, y, z, X, Y, Z1, w, q[0], q[1], q[2], 1, R(), 0, 26 + Math.floor(R() * 3), .3, -.08); } // 한 프레임짜리 분사 불꽃
  function flat(k, m) { if (k === 'beam') { const c = m.material.color, f = v => Math.pow(Math.max(0, Math.min(1, v)), .4545), p = m.position; QX.set(m.scale.x * 5, 0, 0).applyQuaternion(m.quaternion); const h = (p.y - GY(p.x * 10, p.z * 10)) * 10; seg(2, 4, p.x * 10 - QX.x, p.z * 10 - QX.z, h - QX.y, p.x * 10 + QX.x, p.z * 10 + QX.z, h + QX.y, m.scale.y * 26, f(c.r), f(c.g), f(c.b), Math.min(1, m.material.opacity * 1.4), .3); return; } const q = m.material, c = q.color, p = m.position, f = v => Math.pow(Math.max(0, Math.min(1, v)), .4545), x = p.x * 10, y = p.z * 10; Dc(K[FLAT[k]], x, y, (p.y - GY(x, y)) * 10, m.scale.x * 10, m.scale.z * 10, -m.rotation.y, f(c.r), f(c.g), f(c.b), k === 'scorch' ? q.opacity : Math.min(1, q.opacity), k === 'scorch' ? 9 : 0, .3); }

  /* ---------- 4) 화면 전체: 속도감 줄기와 번쩍임. 가운데(도로)는 비워 둔다 ---------- */
  const CF = `precision highp float;uniform sampler2D N;uniform float T,l,f,as;uniform vec3 c;varying vec2 u;void main(){vec2 p=(u-.5)*2.;float r=length(p)*.76,a=atan(p.y*as,p.x)/6.2832;vec4 n=texture2D(N,vec2(a*9.,r*.09-T*1.6)),m=texture2D(N,vec2(a*21.+.3,r*.05-T*2.3));
  float k=smoothstep(.52,1.,r+(n.r-.5)*.3),s=smoothstep(.45,.95,n.a*.55+m.r*.6)*k*l*.62,g=f*(.05+.6*smoothstep(.45,1.05,r+(n.r-.5)*.2));vec3 q=vec3(1.,.96,.88)*s+c*g;gl_FragColor=vec4(q,min(.8,s*.7+g*.5));}`;
  function screen(lines, fl, c) { const q = rgb(c), v = scr.material.uniforms; scr.visible = lines > .02 || fl > .01; if (!scr.visible) return; v.l.value = Math.min(1, lines); v.f.value = Math.min(1, fl); v.c.value.setRGB(q[0], q[1], q[2]); v.as.value = World.view.h / World.view.w; }

  /* ---------- 2D 글자 뒤에 까는 그림: 구운 폭발을 물들여 캔버스로 꺼낸다 ---------- */
  const PIC = {}, PW = { pow: [256, 256], band: [640, 200], ring: [256, 256] };
  const PFR = { pow: `vec4 s=texture2D(A,(vec2(4.,0.)+u)/vec2(8.,4.));float t=toon(s.g);vec3 k=ramp(s.r*.72-.02+(s.g-.5)*.25,t,c);o=vec4(k,s.a);`,
    band: `vec2 p=u*2.-1.;vec4 n=texture2D(N,vec2(u.x*.9,.13+p.y*.05)),m=texture2D(N,vec2(u.x*.55,p.y*.22+.4)),w=texture2D(N,vec2(u.x*2.4,p.y*.5));float e=.52+.4*n.r*n.g+.12*w.r,y=abs(p.y)/e,a=smoothstep(1.,.9,y)*smoothstep(1.,.86,abs(p.x)+w.g*.1);float h=smoothstep(.62,1.,y)*.9+(m.b*.75+w.b*.2)*smoothstep(.25,.9,y)-.05;vec3 k=mix(vec3(.035,.04,.06)+c*m.r*.2,ramp(h+.12,.6,c),smoothstep(.1,.32,h));o=vec4(k,a*.96);`,
    ring: `vec2 p=u*2.-1.;float r=length(p),q=atan(p.y,p.x)/6.2832;vec4 n=texture2D(N,vec2(q*4.,r*.5)),m=texture2D(N,vec2(q*9.,r*.8));float d=(r-.74+(n.r-.5)*.1)/(.13+.1*m.g*step(.74,r)),a=smoothstep(1.,.7,abs(d));o=vec4(ramp(1.15-abs(d)*.8+(m.r-.5)*.3,.6,c),a);` };
  function pic(kind, c) { const key = kind + c; if (PIC[key]) return PIC[key]; const [w, h] = PW[kind], q = rgb(c), rt = RT(w, h), buf = new Uint8Array(w * h * 4), cv = document.createElement('canvas'); cv.width = w; cv.height = h; bakeTo(rt, `precision highp float;varying vec2 u;uniform sampler2D N,A;uniform vec3 c;${RAMPG}void main(){vec4 o;${PFR[kind]}gl_FragColor=o;}`, { N: U0.N, A: U0.A, c: { value: new THREE.Vector3(...q) } }); ren.readRenderTargetPixels(rt, 0, 0, w, h, buf); rt.dispose(); const x = cv.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return PIC[key] = cv; }

  /* ---------- 준비와 한 프레임 ---------- */
  const inter = (g, buf, n, st) => { for (let i = 0; i < n; i++) g.setAttribute(st + i, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)); };
  function setup() {
    ren = World.ren; const sc = World.scene; noise = RT(256, 256, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter }); atlas = RT(2048, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U0.N.value = noise.texture; U0.A.value = atlas.texture; bake(); ren.domElement.addEventListener('webglcontextrestored', () => setTimeout(bake, 0));
    const put = (m, o) => { m.frustumCulled = false; m.renderOrder = o; sc.add(m); return m; };
    for (let l = 0; l < LAY; l++) sb.push(new Float32Array(CAP[l] * SB)); let g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); sbuf = new THREE.InstancedInterleavedBuffer(new Float32Array(SM * SB), SB, 1); sbuf.setUsage(THREE.DynamicDrawUsage); inter(g, sbuf, 5, 'a'); spr = put(new THREE.Mesh(g, mat(SV, SF)), 6);
    g = new THREE.InstancedBufferGeometry(); q = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2); g.index = q.index; g.setAttribute('position', q.attributes.position); da = new Float32Array(DM * SB); dbuf = new THREE.InstancedInterleavedBuffer(da, SB, 1); dbuf.setUsage(THREE.DynamicDrawUsage); inter(g, dbuf, 5, 'a'); dec = put(new THREE.Mesh(g, mat(DV, DF)), 2);
    g = new THREE.BufferGeometry(); tv = new Float32Array(TN * (TP + 1) * 2 * TB); ti = new Uint16Array(TN * TP * 6); tvb = new THREE.InterleavedBuffer(tv, TB); tvb.setUsage(THREE.DynamicDrawUsage); tib = new THREE.BufferAttribute(ti, 1); tib.setUsage(THREE.DynamicDrawUsage); g.setIndex(tib); inter(g, tvb, 3, 'b'); rib = put(new THREE.Mesh(g, mat(RV, RF, { uniforms: { N: U0.N, ...Object.fromEntries([['SA', 2], ['SB', 3], ['SC', 4]].map(([k, c]) => [k, { value: SKINS.map((_, i) => new THREE.Vector3(...Skins.hex(i, c))) }])) } })), 4); for (let i = 0; i < TN; i++) trails.push({ m: null, n: 0, p: new Float32Array((TP + 1) * 5) });
    scr = put(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(QV, CF, { depthTest: false, uniforms: { T: U0.T, N: U0.N, l: { value: 0 }, f: { value: 0 }, as: { value: 1 }, c: { value: new THREE.Color() } } })), 9); scr.visible = false;
    if (!Models.has('casing')) Models.def('casing', new Build().cyl(0, 0, 0, .11, .11, .42, '#e8b23a', 'x', 8).cyl(-.22, 0, 0, .13, .13, .06, '#b97f1c', 'x', 8).geo(), Models.mats.gun, { sh: 1 });
    pic('pow', '#ff7a1c'); pic('pow', '#ff2f1c'); ready = true;
  }
  let lc = 0; function end() { // 모아 둔 것을 한 번에 올린다. Parts.end가 매 프레임 부른다
    if (!ready) return; const dt = clk - lc; lc = clk; drawTrails(); drawP(); drawR(dt); drawJ(dt); U0.T.value = clk % 600; let n = 0; for (let l = 0; l < LAY; l++) { sbuf.array.set(sb[l].subarray(0, Math.min(sn[l], SM - n) * SB), n * SB); n = Math.min(SM, n + sn[l]); sn[l] = 0; }
    last.s = n; last.d = dn; last.t = tin / 6; spr.geometry.instanceCount = n; spr.visible = n > 0; sbuf.updateRange.count = n * SB; sbuf.needsUpdate = n > 0; dec.geometry.instanceCount = dn; dec.visible = dn > 0; dbuf.updateRange.count = dn * SB; dbuf.needsUpdate = dn > 0; dn = 0;
    rib.visible = tin > 0; if (tin) { rib.geometry.setDrawRange(0, tin); tvb.updateRange.count = tvn * TB; tvb.needsUpdate = true; tib.updateRange.count = tin; tib.needsUpdate = true; }
  }
  const last = {}; function clear() { pn = act = 0; for (const o of TD) o.d = 0; for (const o of RAY) o.d = 0; for (const o of JET) o.d = 0; for (const o of trails) { o.n = 0; o.m = null; } }
  return { setup, bake, tick, end, clear, info: () => ({ ...last, p: pn }), pic, screen, muzzle, backblast, boom, burst, shock, wave, bolt, ray, pillar, trail, hit, spark: sparks, dust, smoke, steam, glow, mark, flow, shade, pool, flare, flame, jet, streak, casing: shell, part, pt, line, ring, beam, flat, scorch: (x, y, r) => timed(K.scorch, x, y, undefined, r, WARM, 1, 7), get atlas() { return atlas; }, get noise() { return noise; } };
})();
