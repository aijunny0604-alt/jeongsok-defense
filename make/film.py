# film.py 장면 [미리보기 간격]  : 조건이 될 때까지 빨리 감고, 그 뒤 N프레임을 진짜 화면 그대로 찍는다
from scout import *
from sysc import SY
import subprocess,os
BAR=60/112*4*30
def bar(a,b): return round(b*BAR)-round(a*BAR)
NOBOT={'on':0,'eco':0}
S={ # 이름: (봇, 시작 조건, 프레임, 자막[(시작,끝,문구)])
'A':(NOBOT,"LV.T>=57.5",bar(0,3),[(6,92,"1차로에\n이 한 대 때문에"),(100,190,"시간도 기름도\n내 혈압도")]),
'B':({},"LV.T>=.35",bar(3,6),[(120,190,"그래서\n직접 치우기로 했다")]),
'C':({'ultL':9},"G.rush&&G.wave===4&&!G.cleared&&bads().length>=4",bar(6,9),[]),
'D':({'ult':.985},"G.boss&&G.boss.st==='intro'",bar(9,11),[]),
'E':({'ult':.985},"G.boss&&G.boss.st==='fight'&&bhp()<.998",bar(11,13),[]),
'H':({'ult':.985},"G.boss&&(G.boss.st==='dying'||bhp()<.16)",bar(13,16),[]),
'F':({'ult':.985},"G.mode==='win'",bar(16,18),[]),
'G':(None,None,bar(18,21),[(24,999,"1차로는 추월할 때만")]),
'P':({'map':'sea','done':3,'deck':['rail', 'saw', 'tow', 'msl6', 'cam', 'drone'],'bot':{'ultL': 1}},"G.wave>=5&&!G.cleared&&bads().length>=4&&G.rage<95&&G.units.filter(Boolean).length>=9",bar(14,18),[]),
'Q':({'map':'city','done':3,'deck':['laser', 'zap', 'nuke', 'cop', 'dump', 'beam'],'bot':{'ultL': 1}},"G.wave>=6&&!G.cleared&&bads().length>=4&&G.rage<95&&G.units.filter(Boolean).length>=9",bar(19,23),[]),
'R':({'map':'canyon','done':3,'deck':['sat', 'heli', 'msl2', 'fire', 'rail', 'cone'],'bot':{'ultL': 1}},"G.wave>=7&&!G.cleared&&!hold.c&&bads().length>=4&&G.rage<70&&G.units.filter(Boolean).length>=9",bar(24,28),[]),
'T':({'map':'snow','done':3,'deck':['lord', 'tow', 'drone', 'horn', 'saw', 'zap'],'bot':{'ultL': 1}},"G.wave>=4&&!G.cleared&&bads().length>=4&&G.rage<56&&G.units.filter(Boolean).length>=9",bar(29,33),[]),
}
if __name__=='__main__':
    names=sys.argv[1]; every=int(sys.argv[2]) if len(sys.argv)>2 else 0
    with sync_playwright() as p:
        b,pg,e=boot(p); live=None
        for n in names:
            ev=[]
            if n in SY: st,N,ev,caps=SY[n]; bot={}; cond=None; caps=[q for q in caps]
            else: bot,cond,N,caps=S[n]
            if not every and os.path.exists(f'seg{n}.mp4'): continue
            if n in SY: b.close(); b,pg,e=boot(p); pg.evaluate(st); live=None
            elif bot is not None and bot!=live: pg.evaluate("o=>LV.start(o)",dict(MAIN,**(bot if 'bot' in bot else {'bot':bot}))); live=bot
            if bot is None: b.close(); b,pg,e=boot(p); pg.evaluate("()=>{store('stars',{san:0});store('class',2);for(let i=0;i<40;i++)LV.step(true)}")
            if cond: pg.evaluate("()=>{const bhp=()=>G.boss.parts.reduce((a,c)=>a+Math.max(0,c.hp),0)/G.boss.parts.reduce((a,c)=>a+c.max,0);let k=0;while(!(%s)&&LV.T<420&&k++<14000)LV.step(true)}"%cond)
            t0=pg.evaluate("()=>{LV.LOG.length=0;LV.n0=performance.now();return LV.T}"); print(n,'시작',round(t0,2),pg.evaluate("LV.info()"),flush=True)
            out=f'seg{n}.tmp.mp4'; ff=None if every else subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-vf','scale=out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-g','60','-video_track_timescale','15360',out],stdin=subprocess.PIPE)
            fs=[]
            for i in range(N):
                shot=not every or i%every==0
                c=next((q for q in caps if q[0]<=i<q[1]),None); k=min(1,(i-c[0]+1)/5,(c[1]-i)/4) if c else 0
                for q,j in ev:
                    if q==i: pg.evaluate(j)
                pg.evaluate("([s,t,k,y])=>{LV.step(s);LV.cap(t,k,y)}",[not shot,c[2] if c else '',k,c[3] if c and len(c)>3 else 232])
                if n=='G' and i==N-21: pg.evaluate("LV.tap(()=>{const r=$('start').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})")
                if shot:
                    d=pg.screenshot(type='jpeg',quality=92,timeout=60000)
                    if ff: ff.stdin.write(d)
                    else: f=f'/tmp/f{n}{i:03}.jpg'; open(f,'wb').write(d); fs.append(f)
                if not every and i%60==0: print(n,i,N,flush=True)
            json.dump(pg.evaluate("LV.LOG.map(q=>[(q[0]-LV.n0)/1000,q[1],q[2]])"),open(f'log{n}.json','w'))
            print(n,'끝',pg.evaluate("LV.info()"),flush=True)
            if ff: ff.stdin.close(); ff.wait(); os.rename(out,f'seg{n}.mp4')
            else: subprocess.run(['montage',*fs,'-resize','300x','-tile','7x','-geometry','+3+3',f'pv{n}.jpg'])
        print(e); b.close()
