import mido,subprocess,numpy as np,soundfile as sf
from pedalboard import *
SR=48000; m=mido.MidiFile('bgm.mid'); L=int(SR*(81*4*60/112+2.2))
def stem(chs,name,prog=None):
    o=mido.MidiFile(ticks_per_beat=480); t=mido.MidiTrack(); o.tracks.append(t); acc=0
    for x in m.tracks[0]:
        acc+=x.time
        if x.is_meta or x.channel in chs:
            y=x.copy(time=acc); acc=0
            if prog is not None and x.type=='program_change': y=y.copy(program=prog)
            if x.type=='control_change' and x.control in(91,93): y=y.copy(value=0)
            t.append(y)
    o.save(f'/tmp/{name}.mid'); subprocess.run(['fluidsynth','-ni','-g','0.7','-R','0','-C','0','-r',str(SR),'-F',f'/tmp/{name}.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2',f'/tmp/{name}.mid'],capture_output=True)
    a,_=sf.read(f'/tmp/{name}.wav',dtype='float32',always_2d=True); a=a[:L]; return np.pad(a,((0,L-len(a)),(0,0))).T.copy()
P=lambda a,*fx: Pedalboard(list(fx))(a,SR)
def norm(a,db): # 소리 나는 구간 기준으로 크기를 맞춘다
    e=a[:,np.abs(a).max(0)>1e-3]; r=np.sqrt((e**2).mean()); return a*(10**(db/20)/r)
def wah(a,lo=500,hi=2300,q=.55): # 세기에 따라 열리는 와와(입 벌리는 소리)
    env=np.abs(a).max(0); k=np.exp(-1/(SR*.018)); from scipy.signal import lfilter
    env=lfilter([1-k],[1,-k],env); env/=env.max()+1e-9; f=lo*(hi/lo)**np.clip(env*1.5,0,1); out=np.zeros_like(a); B=64
    for c in range(2):
        low=band=0.; x=a[c]; y=out[c]; g=np.minimum(.9,2*np.sin(np.pi*f/SR))
        xs=x.tolist(); gs=g.tolist(); r=[0.]*len(xs)
        for i in range(len(xs)):
            low+=gs[i]*band; high=xs[i]-low-q*band; band+=gs[i]*high; r[i]=band
        out[c]=r
    return out
bs=norm(P(stem([0],'bs'),HighpassFilter(38),Distortion(7),LowpassFilter(5200),PeakFilter(900,3,.9),Compressor(-24,4,6,90)),-19)
sub=norm(P(bs.copy(),LowpassFilter(110)),-23)
dr=stem([9],'dr',16); dr=norm(P(dr,HighpassFilter(32),PeakFilter(70,3.5,1),PeakFilter(3800,2.5,.8),HighShelfFilter(9000,2)),-18)
par=norm(P(dr.copy(),Compressor(-34,10,1,70),Distortion(9),HighpassFilter(90)),-24)
eg=norm(P(wah(P(stem([2],'eg'),Distortion(8))),HighpassFilter(260),PeakFilter(2400,3,.8),Compressor(-22,3,3,80)),-27)
gt=norm(P(stem([1],'gt'),Distortion(16),HighpassFilter(170),LowpassFilter(4800),PeakFilter(1500,3,1)),-29)
br=norm(P(stem([3],'br'),HighpassFilter(200),Distortion(6),PeakFilter(3000,3,.8),Compressor(-20,3,4,100)),-22.5)
sx=norm(P(stem([5],'sx'),HighpassFilter(220),Distortion(9),PeakFilter(2200,2.5,.8),Compressor(-20,3,4,100)),-23)
og=norm(P(stem([4],'og'),Distortion(12),Chorus(6.2,.35,7,.1,.5),HighpassFilter(220),LowpassFilter(5000)),-31)
vb=norm(P(stem([6],'vb'),HighpassFilter(300),Chorus(4.5,.2,6,0,.4)),-26)
def pan(a,p): l=np.cos((p+1)*np.pi/4)*1.414; r=np.sin((p+1)*np.pi/4)*1.414; q=a.mean(0); return np.stack([q*l,q*r])
eg=pan(eg,.55); gt=pan(gt,-.6); vb=pan(vb,.2)
d=int(.013*SR); sxw=sx*.8+np.stack([np.roll(sx[0],d),np.roll(sx[1],d*2)])*.35
send=br*.5+sxw*.4+eg*.22+vb*.7+og*.3; send+=P(dr.copy(),HighpassFilter(500))*.1
rv=P(send,Reverb(room_size=.42,damping=.55,wet_level=1,dry_level=0,width=1),HighpassFilter(260))*.32
# 킥이 칠 때 나머지가 살짝 눌린다
k=np.zeros(L); acc=0
for x in m:
    acc+=x.time
    if x.type=='note_on' and x.channel==9 and x.note==36 and x.velocity>80:
        i=int(acc*SR); w=np.exp(-np.arange(int(.14*SR))/(.05*SR)); j=min(L,i+len(w)); k[i:j]=np.maximum(k[i:j],w[:j-i])
duck=1-.3*k
mix=(bs+sub)*(1-.22*k)+dr+par*.8+(eg+gt+br+sxw+og+vb+rv)*duck
mix=P(mix.astype('float32'),HighpassFilter(30),Compressor(-17,2,18,140),Distortion(1.5),HighShelfFilter(8500,1.5),Limiter(-1.5,90))
sf.write('bgm.wav',mix.T,SR); 
f=np.abs(np.fft.rfft(mix.mean(0)))**2; fr=np.fft.rfftfreq(L,1/SR); tot=f.sum()
print([(a,round(10*np.log10(f[(fr>=a)&(fr<b)].sum()/tot),1)) for a,b in((30,80),(80,200),(200,500),(500,1200),(1200,3000),(3000,7000),(7000,16000))])
b=int(SR*4*60/112); print('마디별 dB',[round(20*np.log10(np.sqrt((mix[:,i*b:(i+1)*b]**2).mean())),1) for i in range(81)])
