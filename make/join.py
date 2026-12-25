import json,os,subprocess,numpy as np,soundfile as sf
from pedalboard import *
from scipy.signal import resample_poly
SR=48000;B=60/112*4;O=[('t00',0,2),('t01',2,3),('t02',3,4),('t03',4,5),('t04',5,7),('B',7,10),('C',10,13),('W',0,0),('X',0,0),('Y',0,0),('Z',0,0),('t33',0,0),('t25',0,0),('t26',0,0),('t27',0,0),('t28',0,0),('t29',0,0),('t30',0,0),('t31',0,0),('t32',0,0),('t06',13,14),('P',14,18),('t08',18,19),('Q',19,23),('t10',23,24),('R',24,28),('t12',28,29),('T',29,33),('t14',33,34),('t15',34,35),('t16',35,36),('t17',36,37.5),('t18',37.5,39),('t19',39,40.5),('t20',40.5,42),('t21',42,44),('D',44,46),('H',46,49),('t23',49,52)]
sr=int(next(iter(json.load(open('/home/claude/tz2/sfx/m.json')).values()))[0])
L=int(SR*81*B); c={}
AL=dict(boom='boom1',thump='thud',laser='laserL',beam='laserA',flame='flameL',heli='heliL',merge='evolve',summon='cast',clear='bell',reload='rlM')
def get(k):
    k=AL.get(k,k)
    if k not in c:
        f=f'/home/claude/tz2/sfx/{k}.f32'; a=np.fromfile(f,'<f4') if os.path.exists(f) else None
        if a is not None and sr!=SR: a=resample_poly(a,SR,sr).astype('f4')
        if a is not None and np.abs(a).max()>0: a=a/np.abs(a).max()
        c[k]=a
    return c[k]
fx=np.zeros(L,'f4'); miss=set(); cnt=0
FN=lambda n:(n if n[0]=='t' else 'seg'+n)+'.mp4'
pos=0
for n,a,b in O:
    cnt_f=int(subprocess.check_output(['ffprobe','-v','error','-select_streams','v','-count_packets','-show_entries','stream=nb_read_packets','-of','csv=p=0',FN(n)]).decode().strip().strip(','))
    t0=pos/30; pos+=cnt_f; t1=pos/30; print(n,round(t0,1),end=' '); last={}
    for t,k,v in json.load(open(f'log{n}.json')):
        s=get(k)
        if s is None: miss.add(k); continue
        big=k in('boom','thump','crush','siren','charge','clear','win','boss','ult','big'); gap=.28 if big else .13
        if t-last.get(k,-9)<gap or t0+t>=t1: continue
        last[k]=t; i=int((t0+t)*SR); j=min(L,i+len(s)); seg=s[:j-i].copy(); e=min(len(seg),int((t1+.5-t0-t)*SR)); seg=seg[:e]; q=min(e,int(.08*SR)); seg[e-q:]*=np.linspace(1,0,q)
        fx[i:i+e]+=seg*(.34 if big else .15); cnt+=1
print('효과음',cnt,'없음',miss)
fx=Pedalboard([HighpassFilter(45),Compressor(-20,3,3,120)])(np.stack([fx,fx]),SR)
m,_=sf.read('bgm.wav',dtype='float32'); m=m.T[:,:L]; m=np.pad(m,((0,0),(0,L-m.shape[1])))
e=np.abs(fx).max(0); k=int(.03*SR); e=np.convolve(e,np.ones(k)/k,'same'); m=m*(1-.35*np.clip(e*2.2,0,1))
x=m*.72+fx*.95; q=int(.25*SR); x[:,-q:]*=np.linspace(1,0,q)
x*=.15/np.sqrt((x**2).mean()); sf.write('mix.wav',x.T,SR)
open('l.txt','w').write(''.join(f"file '{n if n[0]==chr(116) else chr(115)+chr(101)+chr(103)+n}.mp4'\n" for n,_,_ in O))
out='/home/claude/tz/out/jeongsok-teaser.mp4'
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-i','l.txt','-i','mix.wav','-map','0:v','-map','1:a','-c:v','libx264','-preset','fast','-crf','22','-maxrate','4800k','-bufsize','9600k','-pix_fmt','yuv420p','-af','aresample=192000,alimiter=limit=0.74:attack=3:release=60:level=false,aresample=48000','-c:a','aac','-b:a','256k','-shortest','-movflags','+faststart',out],check=True)
subprocess.run(f"ffprobe -v error -show_entries format=duration,size -of csv=p=0 {out}; ffmpeg -hide_banner -i {out} -af ebur128=peak=true -f null - 2>&1 | grep -E '^ +(I|Peak):'; ffmpeg -y -loglevel error -i {out} -vf fps=1/3,scale=150:-1,tile=15x4 -frames:v 1 sheet.jpg",shell=True)
