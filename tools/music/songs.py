# 맵별 전투 음악. 16마디 고리, 아래층(A: 드럼·베이스·화음)과 위층(B: 가락·장식). 두 번 이어 그려 둘째 바퀴를 잘라 이음매를 없앤다
import mido,random,subprocess,sys,numpy as np,soundfile as sf
from pedalboard import *
SR=44100;Q=480;S=Q//4;BAR=Q*4;SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'
K,SN,HH,OH,CR,RIM,TB,CL,SH,LT,MT,HT,RD,WB,CB,CGH,CGL=36,38,42,46,49,37,54,39,70,45,47,50,51,76,56,63,64
class Song:
    def __init__(s,bpm,swing=.0,seed=1): s.bpm=bpm;s.sw=swing;s.ev={};s.r=random.Random(seed)
    def n(s,c,p,b,st,ln,v,j=5):
        if not isinstance(p,(list,tuple)): p=[p]
        for rep in(0,16):
            t=int((b+rep)*BAR+st*S+(S*s.sw if int(st)%2==1 else 0)+s.r.randint(0,j))
            for q in p:
                w=max(1,min(127,int(v+s.r.randint(-5,5)))); s.ev.setdefault(c,[]).extend([(t,1,q,w),(t+max(20,int(ln*S)),0,q,0)])
    def seq(s,c,b,L,v,o=0,g=.95):
        for st,p,l in L: s.n(c,[x+o for x in p] if isinstance(p,(list,tuple)) else p+o,b,st,l*g,v)
    def grid(s,b,p,row,v=1.): # 'x..o' 한 글자가 16분음표. X 세게 x 보통 o 약하게
        for i,ch in enumerate(row.replace(' ','')):
            if ch in 'Xxo': s.n(9,p,b,i,.5,{'X':118,'x':92,'o':48}[ch]*v,3)
P=lambda a,*fx: Pedalboard(list(fx))(a.astype('float32'),SR)
def stem(song,c,prog):
    o=mido.MidiFile(ticks_per_beat=Q);t=mido.MidiTrack();o.tracks.append(t);t.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(song.bpm)));t.append(mido.Message('program_change',channel=c,program=prog));a=0
    for x in sorted(song.ev.get(c,[]),key=lambda e:(e[0],e[1])): t.append(mido.Message('note_on' if x[1] else 'note_off',channel=c,note=x[2],velocity=x[3],time=x[0]-a));a=x[0]
    f=f'/tmp/st_{song.name}_{c}';o.save(f+'.mid');subprocess.run(['fluidsynth','-ni','-g','0.6','-R','0','-C','0','-r',str(SR),'-F',f+'.wav',SF,f+'.mid'],capture_output=True)
    y,_=sf.read(f+'.wav',dtype='float32',always_2d=True);L=song.L;y=y[:L];return np.pad(y,((0,L-len(y)),(0,0))).T.copy()
def norm(a,db):
    e=a[:,np.abs(a).max(0)>1e-3]
    return a*0 if e.shape[1]<100 else a*(10**(db/20)/np.sqrt((e**2).mean()))
def pan(a,p): q=a.mean(0);l=np.cos((p+1)*np.pi/4)*1.414;r=np.sin((p+1)*np.pi/4)*1.414;return np.stack([q*l,q*r])*.6+a*.4
FX=dict(
 bass=lambda:(HighpassFilter(38),Distortion(5),LowpassFilter(4200),Compressor(-24,4,6,90)),
 synb=lambda:(HighpassFilter(36),Distortion(11),LowpassFilter(2600),Compressor(-22,4,4,80)),
 up=lambda:(HighpassFilter(40),PeakFilter(700,2,.8),LowpassFilter(5200),Compressor(-22,3,8,90)),
 keys=lambda:(HighpassFilter(200),Chorus(1.1,.25,7,0,.35),PeakFilter(2600,1.5,.8),Compressor(-20,2.5,6,90)),
 clean=lambda:(HighpassFilter(280),Compressor(-26,4,2,70),Chorus(.9,.2,6,0,.3),HighShelfFilter(6000,2)),
 crunch=lambda:(Distortion(15),HighpassFilter(180),LowpassFilter(4600),Compressor(-20,3,3,80)),
 pad=lambda:(HighpassFilter(240),Chorus(.5,.4,9,.1,.5),LowpassFilter(5200)),
 lead=lambda:(HighpassFilter(260),PeakFilter(2400,2,.8),Compressor(-20,3,4,100)),
 syn=lambda:(HighpassFilter(260),Distortion(8),Chorus(.8,.3,7,.05,.45),LowpassFilter(6800),Compressor(-20,3,4,90)),
 bell=lambda:(HighpassFilter(400),HighShelfFilter(7000,1.5)))
def render(song,name,parts,drum=(-17,16),room=.4,width=1): # parts: {채널:(악기,크기dB,좌우,효과,울림,층,메아리)}
    mel=[]
    for c in(4,5,6):
        if parts.get(c,(47,))[0] in(47,116): continue
        on={}
        for t,o,p,v in sorted(song.ev.get(c,[])):
            if o: on[p]=t
            elif p in on:
                a0=on.pop(p)
                if t-a0>2.6*S: mel.append((a0,t,p))
    for c in(1,3): # 길게 끄는 화음에서 가락과 반음으로 부딪히는 음을 뺀다
        on={};drop=set()
        for t,o,p,v in sorted(song.ev.get(c,[])):
            if o: on[p]=t
            elif p in on:
                a0=on.pop(p)
                if t-a0>3.5*S and any(m0<t and m1>a0 and(q-p)%12==1 for m0,m1,q in mel): drop|={(a0,p),(t,p)}
        song.ev[c]=[e for e in song.ev.get(c,[]) if (e[0],e[2]) not in drop]
    song.name=name;bar=4*60/song.bpm;NB=16;song.L=int(SR*(2*NB*bar+2.5));L=song.L
    dr=stem(song,9,drum[1]);dr=norm(P(dr,HighpassFilter(32),PeakFilter(68,3,1),PeakFilter(3600,2,.8),HighShelfFilter(9000,2)),drum[0]);par=norm(P(dr,Compressor(-34,10,1,70),Distortion(8),HighpassFilter(90)),drum[0]-7)
    k=np.zeros(L)
    for t,on,p,v in song.ev.get(9,[]):
        if on and p==K and v>80: i=int(t/Q*60/song.bpm*SR);w=np.exp(-np.arange(int(.16*SR))/(.055*SR));j=min(L,i+len(w));k[i:j]=np.maximum(k[i:j],w[:j-i])
    A=dr+par*.7;B=np.zeros((2,L),'float32');sa=P(dr,HighpassFilter(500))*.08;sb=np.zeros((2,L),'float32')
    for c,(prog,db,pn,fx,rv,lay,ec) in parts.items():
        a=norm(P(stem(song,c,prog),*FX[fx]()),db)
        if ec: a=a+P(a,Delay(60/song.bpm*.75,.34,1),HighpassFilter(500),LowpassFilter(4200))*ec
        if fx in('bass','synb','up'): a=a.mean(0,keepdims=True).repeat(2,0)*(1-.3*k)
        else: a=pan(a,pn)*(1-.34*k)
        if lay=='A': A=A+a;sa=sa+a*rv
        else: B=B+a;sb=sb+a*rv
    V=lambda x: P(x,Reverb(room_size=room,damping=.5,wet_level=1,dry_level=0,width=width),HighpassFilter(280))*.34
    def out(x,tag,tgt):
        x=P(x,HighpassFilter(30),Compressor(-17,2,18,140),HighShelfFilter(8500,1.5));n=round(NB*bar*SR);pad=int(.3*SR);y=x[:,n-pad:2*n+pad];y=y*(tgt/np.sqrt((y**2).mean()));y=np.tanh(y*1.05)*.93
        f=f'{name}{tag}';sf.write(f+'.wav',y.T,SR);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f+'.wav','-ar','44100','-b:a','80k',f+'.mp3'],check=True);return y
    a=out(A+V(sa),'A',.13);b=out(B+V(sb),'B',.085);m=a+b
    sf.write(name+'.wav',m.T,SR);F=np.abs(np.fft.rfft(m.mean(0)))**2;fr=np.fft.rfftfreq(m.shape[1],1/SR);print(name,f'{NB*bar:.1f}초',[round(10*np.log10(F[(fr>=x)&(fr<y)].sum()/F.sum()),1) for x,y in((30,80),(80,200),(200,500),(500,1200),(1200,3000),(3000,7000),(7000,16000))])
def V4(n): return n
