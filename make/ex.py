# ex.py 이름 : 새 시스템 장면을 띄엄띄엄 훑어본다
from sysc import *
n=sys.argv[1]; every=int(sys.argv[2])
import subprocess
with sync_playwright() as p:
    b,pg,e=boot(p); st,N,ev,caps=SY[n]; pg.evaluate(st); fs=[]
    for i in range(N):
        for f,j in ev:
            if f==i: print(i,str(pg.evaluate(j))[:200])
        c=next((q for q in caps if q[0]<=i<q[1]),None); pg.evaluate("([s,t,k,y])=>{LV.step(s);LV.cap(t,k,y);const u=document.getElementById('cu');if(u)u.style.opacity=0}",[i%every!=0,c[2] if c else '',1 if c else 0,c[3] if c else 232])
        if i%every==0: f=f'/tmp/x{n}{i:03}.jpg'; open(f,'wb').write(pg.screenshot(type='jpeg',quality=80,timeout=60000)); fs.append(f)
    print(e); b.close()
subprocess.run(['montage',*fs,'-resize','260x','-tile','9x','-geometry','+3+3',f'x{n}.jpg'])
