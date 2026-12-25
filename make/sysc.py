from scout import *
BASE="LV.start({map:'san',seed:5,done:3,deck:['heli','msl6','zap','rail','laser','sat'],bot:{on:0,eco:0}});for(let i=0;i<30;i++)LV.step(true);"
TAPC="LV.tp(()=>[270,470])"
EL=lambda s:"LV.tp(()=>{const e=%s;return e?LV.mid(e):[270,900]})"%s
SY={
'W':("()=>{"+BASE+"Pack.show([{id:'cone',holo:0},{id:'cop',holo:1,fresh:1},{id:'zap',holo:0},{id:'heli',holo:1,fresh:1},{id:'nuke',holo:2,fresh:1}],{hot:1,done:()=>{}})}",386,[(26,"LV.drag([90,300],[460,300])")]+[(k,"Pack.st==='cards'&&%s"%TAPC) for k in [*range(76,196,12),*range(206,380,34)]],[(4,70,"카드깡으로 뽑고",92)]),
'X':("()=>{"+BASE+"UNITS.forEach((u,i)=>[0,1,2].forEach(h=>{if((i*7+h*5)%4||h===0&&i<17)Vault.add({id:u.id,holo:h})}));Collection.open('album');for(let i=0;i<9;i++)LV.step(true)}",193,[(k,"(()=>{const e=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+300&&/auto|scroll/.test(getComputedStyle(e).overflowY)).pop();const q=(%d-34)/140,z=q<.5?2*q*q:1-2*(1-q)*(1-q);if(e)e.scrollTop=z*1250})()"%k) for k in range(34,175)],[(8,120,"도감을 채우고",560)]),
'Y':("()=>{"+BASE+"['rail','zap','saw','tow','msl6'].forEach(k=>{for(let i=0;i<4;i++)Vault.add({id:k,holo:i%2})});Collection.open('forge');for(let i=0;i<12;i++)LV.step(true);[...document.querySelectorAll('[data-a=fm]')][1].click();for(let i=0;i<9;i++)LV.step(true)}",340,[(0,"(()=>{const e=[...document.querySelectorAll('[data-v=\"2\"]')].filter(e=>e.offsetParent&&e.dataset.a==='ft')[0];if(e)e.click();return !!e})()"),(6,EL("document.querySelector('[data-a=fauto]')")),(30,EL("document.querySelector('[data-a=doFuse]')"))],[(6,90,"합쳐서 등급 올리고",250)]),
'Z':("()=>{"+BASE+"G.units.fill(null);G.hand=[];put(4,'heli',{lv:5});G.gold=99999;const c=CELLS[4];LV.F={x:c.x-10,y:c.y+45,z:1.75};for(let i=0;i<60;i++)LV.step(true)}",257,[(8,"LV.tap(()=>{const c=CELLS[4],r=cv.getBoundingClientRect(),v=World.project(c.x,c.y,cz(4)+8);return[v.x+r.left,v.y+r.top]})")]+[(k,EL("$('iU')")) for k in (34,*range(92,250,15))],[(6,110,"끝까지 키운다",210)]),
}
