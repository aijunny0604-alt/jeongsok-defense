/* 실제 플레이 녹화: 시계만 가짜로 바꿔 게임을 원래 루프 그대로 돌리고, 손가락이 진짜 터치 이벤트를 보낸다 */
(()=>{
let SD=1;const seed=s=>{SD=s};Math.random=()=>{SD=SD+0x6D2B79F5|0;let t=Math.imul(SD^SD>>>15,1|SD);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
let now=performance.now(),rq=[],tm=[],id=1e6;performance.now=()=>now;Date.now=()=>1.79e12+now;
window.requestAnimationFrame=f=>{rq.push([++id,f]);return id};window.cancelAnimationFrame=i=>{rq=rq.filter(q=>q[0]!==i)};
window.setTimeout=(f,d=0,...a)=>{tm.push([++id,now+(+d||0),()=>typeof f==='function'&&f(...a)]);return id};window.clearTimeout=i=>{tm=tm.filter(q=>q[0]!==i)};
window.setInterval=(f,d)=>{const i=++id,g=()=>{tm.push([i,now+Math.max(16,d),()=>{g();f()}])};g();return i};window.clearInterval=window.clearTimeout;
const LOG=[];for(const k of Object.keys(Snd)){const f=Snd[k];if(typeof f!=='function'||['init','mute','music','heat','road','at'].includes(k))continue;Snd[k]=(...a)=>{LOG.push([now,k,typeof a[0]==='number'?+a[0].toFixed(2):0]);try{return f(...a)}catch(e){}}}
Snd.music=()=>{};
const st=document.createElement('style');st.textContent=`#fg{position:fixed;left:0;top:0;width:58px;height:58px;margin:-29px;border-radius:50%;z-index:100000;pointer-events:none;background:radial-gradient(circle,#ffffffd0 0 38%,#ffffff66 60%,#fff0 72%);box-shadow:0 0 0 2.5px #ffffffb0,0 6px 16px #0008;opacity:0}#cu{position:fixed;left:0;right:0;top:716px;z-index:99999;text-align:center;font:700 21px/1.2 sans-serif;color:#ffe14d;-webkit-text-stroke:5px #0b0f0e;paint-order:stroke fill;opacity:0;pointer-events:none}#cp{position:fixed;left:0;right:0;top:232px;z-index:99999;pointer-events:none;text-align:center;font:41px/1.24 'Black Han Sans';color:#fff;-webkit-text-stroke:9px #0b0f0e;paint-order:stroke fill;white-space:pre-line;transform-origin:50% 50%}`;document.head.append(st);
const fg=document.createElement('div');fg.id='fg';const cp=document.createElement('div');cp.id='cp';const cu=document.createElement('div');cu.id='cu';document.body.append(fg,cp,cu);
let F={x:270,y:700,a:0,p:0},job=null,cool=0;
const ev=(t,x,y)=>{const e=document.elementFromPoint(x,y)||document.body;const o={clientX:x,clientY:y,pointerId:7,bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,button:0,buttons:t==='pointerup'?0:1};(t==='pointerdown'?e:(F.el&&F.el.isConnected?F.el:e)).dispatchEvent(new PointerEvent(t,o));if(t==='pointerdown'){F.el=e;F.bt=e.closest('button')||e}if(t==='pointerup'){const B=e.closest('button')||e;if(F.bt&&(F.bt===B||(F.bt.id&&F.bt.id===B.id)))B.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y,detail:1}));F.el=null}};
const mid=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},ease=k=>k<.5?2*k*k:1-2*(1-k)*(1-k);
const scr=(p,h=0)=>{const r=cv.getBoundingClientRect(),v=World.project(p.x,p.y,(p.h||0)+h);return[v.x+r.left,v.y+r.top]};
// 손짓: tap(x,y) / drag(from,to). 다가가기 → 누르기 → 떼기
const tap=(at,go=.13)=>{job={k:'tap',at,t:0,go,x0:F.x,y0:F.y}},dragTo=(a,b)=>{job={k:'drag',a,b,t:0,x0:F.x,y0:F.y}};
function hand(dt){cool-=dt;if(job){const j=job;j.t+=dt;if(j.k==='tap'){const[x,y]=j.at();const k=Math.min(1,j.t/j.go);F.x=j.x0+(x-j.x0)*ease(k);F.y=j.y0+(y-j.y0)*ease(k);if(k>=1&&!j.d){j.d=1;F.p=1;ev('pointerdown',F.x,F.y);j.u=j.t+.07}else if(j.d&&j.t>=j.u){ev('pointerup',F.x,F.y);job=null}}
 else{const A=j.a(),B=j.b();if(!A&&!j.d){job=null;return}if(j.t<.24){const k=ease(j.t/.24);F.x=j.x0+(A[0]-j.x0)*k;F.y=j.y0+(A[1]-j.y0)*k}else if(!j.d){j.d=1;F.p=1;F.x=A[0];F.y=A[1];j.A=A;ev('pointerdown',F.x,F.y)}else if(j.t<.86){const k=ease(Math.min(1,(j.t-.27)/.5));F.x=j.A[0]+(B[0]-j.A[0])*k+Math.sin(k*3.14)*24;F.y=j.A[1]+(B[1]-j.A[1])*k;ev('pointermove',F.x,F.y)}else{ev('pointerup',F.x,F.y);job=null}}}
 F.p*=job&&job.d?1:.7;F.a+=((job||cool>-.6?1:0)-F.a)*.25}
let BOT={};const bhp=()=>G.boss.parts.reduce((a,c)=>a+Math.max(0,c.hp),0)/G.boss.parts.reduce((a,c)=>a+c.max,0);
function bot(dt){if(job||cool>0||!BOT.on)return;const vis=e=>e&&!e.hidden&&e.offsetParent!==null;
 if(G.mode==='perk'){tap(()=>mid($('cards').children[0]));cool=.9;return}if(G.mode!=='play')return;
 if(Pick.cur&&!$('pick').hidden){if((BOT.pw=(BOT.pw||0)+dt)>.75){BOT.pw=0;tap(()=>mid($('pick').querySelectorAll('button')[0]),.2);cool=.7}else if(BOT.pw>.2)return;return}BOT.pw=0;
 const L=bads().filter(c=>c.s>60&&c.s<LEN-60);
 if(BOT.hl!==G.hand.length){BOT.hl=G.hand.length;BOT.fl=0}if(G.hand.length&&freeCells().length&&(BOT.place!==0)&&(BOT.fl=(BOT.fl||0)+1)<4){const F2=freeCells(),b=F2.sort((a,b)=>!!spotOf(b)-!!spotOf(a)||a-b)[0];dragTo(()=>{const e=document.querySelector('#hand .hc');return e?mid(e).map((v,i)=>v+(i?-14:0)):null},()=>{const c=CELLS[b],r=cv.getBoundingClientRect(),v=World.project(c.x,c.y,cz(b));return[v.x+r.left,v.y+r.top]});cool=1.05;return}
 if(G.rage>=100&&(BOT.ult?G.boss&&G.boss.st==='fight'&&bhp()<BOT.ult:G.boss||L.length>(BOT.ultL||5))){tap(()=>mid($('ult')),.25);cool=1.4;return}
 if(G.cd<=0&&L.length>3){tap(()=>mid($('sk')),.22);cool=.9;return}
 const at=c=>{const p=pos(c.s,c.off),q=scr(p,8);return[Math.max(20,Math.min(520,q[0])),Math.max(170,Math.min(650,q[1]))]},ok=c=>{const e=document.elementFromPoint(...at(c));return e&&!e.closest('button,#hand')};const L0=L.filter(ok);L.length=0;L.push(...L0);
 if(L.length&&G.ammo>=1&&!G.show){const c=(G.boss&&Math.random()<.6?L.find(q=>q.bk):0)||L.sort((a,b)=>(b.block||0)-(a.block||0))[0];tap(()=>at(c),.12);cool=G.rush||G.boss?.16:.3;return}}
function eco(){ // 화면 밖에서 하는 살림: 팩을 사고 강화한다(실제 값 그대로)
 if(G.mode!=='play'||BOT.eco===0)return;if(G.gold>=cost()&&freeCells().length>G.hand.length){const a=buyPack();if(a)for(const c of a){if(G.hand.length<5)G.hand.push(c);else earn(cashV(c))}ui()}else{let b=null;for(const u of G.units)if(u&&u.drop<=0&&!(u.evo>0)&&u.lv<10&&G.gold>=upCost(u)&&(!b||U[u.id].t*3-u.lv>U[b.id].t*3-b.lv))b=u;if(b&&!freeCells().length)upgrade(b.cell)}}
const draw0=window.draw,rend0=World.render;let skip=false,ec=0,T=0;
function step(sk){const dt=1/30;skip=sk;window.draw=sk?()=>World.aim(cam,1/30,T):draw0;now+=dt*1000;T+=dt;const due=tm.filter(q=>q[1]<=now).sort((a,b)=>a[1]-b[1]);tm=tm.filter(q=>q[1]>now);for(const q of due)try{q[2]()}catch(e){console.warn(e)}const r=rq;rq=[];for(const q of r)try{q[1](now)}catch(e){console.warn(e)}
 hand(dt);bot(dt);if((ec-=dt)<0){ec=.6;if(sk||BOT.ecoShow)eco()}
 for(const a of document.getAnimations()){try{const e=a.effect.getComputedTiming().endTime;if(a.playState!=='paused')a.pause();const c=(a._c=(a._c??0)+dt*1000);if(c>=e)a.finish();else a.currentTime=c}catch(x){}}
 fg.style.opacity=F.a*.95;fg.style.transform=`translate(${F.x}px,${F.y}px) scale(${1-.22*F.p})`}
const cap=(s,k,y=232)=>{cp.style.top=y+'px';if(!s||k<=0){cp.style.opacity=0;return}if(cp.textContent!==s)cp.textContent=s;const q=Math.min(1,k),z=1+(1-q)*(1-q)*.22;cp.style.opacity=Math.min(1,k*2.2);cp.style.transform=`scale(${z})`};
if(window.Chest||typeof Chest!=="undefined")Chest.open=(g,o,cb)=>setTimeout(()=>cb(0),300);
function start(o){seed(o.seed||5);best.total=300;best.wave=12;store('best',best);store('class',2);for(const q of['taught','tapped','threw'])store(q,1);store('picked',9);const s={};for(const m of MAPS)if(m.key!==o.map)s[m.key]=o.done?3:0;store('stars',s);store('map',o.map||'san');store('run',null);for(const k of o.deck||[])if(!Vault.count(k))Vault.add({id:k,holo:0});Vault.setDeck(0,o.deck||[]);begin();T=0;BOT={on:1,...o.bot}}
// 티저에서는 화면 흔들림을 크게 줄인다(당김·밀림·집중 확대도 절반 이하)
{const A=World.aim;World.aim=(c,d,t)=>{const k={tr:c.tr,kx:c.kx,ky:c.ky,pz:c.pz,f:c.f};c.tr*=.36;c.kx*=.25;c.ky*=.25;c.pz*=.35;if(c.f&&c.f.z)c.f={...c.f,z:1+(c.f.z-1)*.35};if(LV.F)c.f={...LV.F,t:9};A(c,d,t);Object.assign(c,k)}}
window.LV={tp:f=>{if(!job)tap(f,.12)},drag:(a,b)=>dragTo(()=>a,()=>b),mid,tap:f=>tap(f,.5),step,start,cap,LOG,seed,get T(){return T},set bot(b){Object.assign(BOT,b)},info:()=>({T:+T.toFixed(1),w:G.wave,life:Math.round(G.life),bad:bads().length,mode:G.mode,rush:!!G.rush,boss:G.boss?G.boss.st+Math.round(100*G.boss.parts.reduce((a,c)=>a+Math.max(0,c.hp),0)/G.boss.parts.reduce((a,c)=>a+c.max,0)):'',units:G.units.filter(Boolean).length,hand:G.hand.length,rage:Math.round(G.rage),flow:Math.round(G.flow),pick:Pick.cur&&Pick.cur.k})};
})();
