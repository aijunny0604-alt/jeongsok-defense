import sys,subprocess,os,base64; sys.path.insert(0,'/home/claude/js/t')
import h; from h import *
h.R='/home/claude/jeongsok-defense'
def boot(p):
    b,pg,e=open_page(p,540,960,2); pg.evaluate("Snd.init();Snd.mute(true);window.requestAnimationFrame=()=>0"); pg.wait_for_timeout(1500); pg.add_script_tag(content=open('/home/claude/tz2/cine.js').read()); pg.evaluate("TZ.prep()"); return b,pg,e
if __name__=='__main__':
    mode=sys.argv[1]
    with sync_playwright() as p:
        b,pg,e=boot(p)
        if mode=='still':
            for a in sys.argv[2].split(','):
                T=float(a); s0=pg.evaluate("T=>TZ.SH.find(s=>T>=s[0]&&T<s[1])[0]",T); i0=round(s0*30+.499) if abs(s0*30-round(s0*30))>1e-6 else round(s0*30); i1=int(T*30)
                try: pg.evaluate("([a,b])=>{TZ.reset();for(let i=a;i<=b;i++){TZ.frame(i,i<b-1)}}",[i0,i1]); open(f'st{T:05.2f}.jpg','wb').write(base64.b64decode(pg.evaluate('TZ.jpg(.85)')))
                except Exception as x: print(T,str(x)[:400])
        else:
            C=[0,2,3,4,5,7,13,14,18,19,23,24,28,29,33,34,35,36,37.5,39,40.5,42,44,49,52,60,61,62,63,64,65,66,67,68,71]; B=60/112*4
            for j in map(int,sys.argv[2].split(',')):
                a,z=round(C[j]*B*30),round(C[j+1]*B*30); out=f't{j:02}.mp4'; tmp=f't{j:02}.tmp.mp4'; L=[]
                if os.path.exists(out): continue
                ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-g','60','-video_track_timescale','15360','-pix_fmt','yuv420p','-r','30',tmp],stdin=subprocess.PIPE)
                pg.evaluate("TZ.reset()")
                for i in range(a,z): ff.stdin.write(base64.b64decode(pg.evaluate("i=>{TZ.frame(i);return TZ.jpg(.93)}",i))); L+=[] if (i+1)%30 and i+1<z else pg.evaluate('TZ.LOG.splice(0)')
                ff.stdin.close()
                if ff.wait()==0: os.rename(tmp,out); import json; json.dump(L,open(f'logt{j:02}.json','w')); print(out,flush=True)
        print(e); b.close()
