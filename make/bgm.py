# 112BPM, A단조 펑크: 슬랩 베이스 + 와와 느낌 뮤트 기타 + 브라스. 마디 구성은 영상 컷과 같다(21마디 + 여운)
import mido,random
random.seed(3)
Q=480;S=Q//4;BAR=Q*4
mf=mido.MidiFile(ticks_per_beat=Q)
ev=[]  # (tick,msg)
def ch(c,prog,vol,pan,rev=40):
    ev.append((0,mido.Message('program_change',channel=c,program=prog)))
    for k,v in((7,vol),(10,pan),(91,rev),(93,10)): ev.append((0,mido.Message('control_change',channel=c,control=k,value=v)))
MP=[0, 1, 1, 9, 2, 3, 4, 3, 4, 5, 6, 7, 8, 16, 17, 16, 17, 8, 3, 4, 3, 5, 0, 1, 9, 10, 8, 6, 7, 11, 8, 18, 19, 11, 6, 7, 11, 12, 6, 7, 13, 14, 16, 6, 7, 11, 8, 17, 11, 12, 6, 8, 16, 13, 14, 15, 5, 17, 6, 7, 13, 14, 16, 17, 5, 9, 10, 9, 10, 11, 12, 9, 10, 11, 12, 13, 14, 15, 18, 19, 20]
def n(c,p,bar,st,ln,v,j=6):
    for nb,ob in enumerate(MP):
        if ob==int(bar): n1(c,p,nb,st,ln,v,j)
def n1(c,p,bar,st,ln,v,j=6):
    t=int(bar*BAR+st*S+(S*.16 if st%2==1 else 0)+random.randint(0,j)); v=max(1,min(127,int(v+random.randint(-5,5))))
    ev.append((t,mido.Message('note_on',channel=c,note=p,velocity=v))); ev.append((t+int(ln*S),mido.Message('note_off',channel=c,note=p)))
BASS,GTR,EGT,BRS,ORG,SAX,DR,VIB=0,1,2,3,4,5,9,6
ch(BASS,36,118,64,8);ch(GTR,28,92,34,20);ch(EGT,27,84,96,30);ch(BRS,61,100,72,45);ch(ORG,16,62,50,40);ch(SAX,66,92,60,40);ch(VIB,11,88,80,60)
ev.append((0,mido.Message('program_change',channel=DR,program=0)));ev.append((0,mido.Message('control_change',channel=DR,control=7,value=118)));ev.append((0,mido.Message('control_change',channel=DR,control=91,value=22)))
K,SN,HH,OH,CR,RIM,TB,CL=36,38,42,46,49,37,54,39
# 화음: Am7 Am7 D9 E7#9
CH={'Am':(33,[57,60,64,67]),'D9':(38,[54,60,64,66]),'E7':(28,[56,62,67,68]),'F':(29,[57,60,64,65]),'G':(31,[55,59,62,65]),'C':(36,[55,60,64,67])}
def bass(b,c,hot=1):
    r=CH[c][0]; r=r+12 if r<33 else r
    for st,iv,ln,v in((0,0,2.2,118),(3,0,.7,86),(4,12,.8,108),(6,0,1,96),(7,10,.7,84),(10,0,1.4,110),(11,12,.6,88),(12,7,1,100),(14,10,.9,102),(15,12,.6,90)):
        if hot or st in(0,3,6,10): n(BASS,r+iv,b,st,ln,v,3)
def chank(b,c,v=74):
    ns=CH[c][1]
    for st,l,a in((2,.5,1),(3,.35,.6),(4,.9,1.1),(7,.4,.7),(10,.5,1),(11,.35,.6),(12,.9,1.15),(14,.5,.8)):
        for p in ns[1:]: n(EGT,p+12,b,st,l,v*a,5)
def muted(b,c,v=80):
    r=CH[c][0]; r=r+24 if r<33 else r+12
    for i,st in enumerate((0,2,3,6,8,10,11,14)): n(GTR,r+(0,0,3,5,0,0,7,5)[i]+12,b,st,.7,v,4)
def drums(b,lv=2,fill=0):
    for st,v in((0,122),(7,84),(10,112)) if lv>1 else ((0,112),(10,92)): n(DR,K,b,st,.5,v,2)
    for st in(4,12): n(DR,SN,b,st,.5,120 if lv>1 else 90,2)
    if lv>1:
        for st in(3,9,15): n(DR,SN,b,st,.3,34,4)
        for st in(4,12): n(DR,CL,b,st,.3,70,4)
    for st in range(0,16,1 if lv>2 else 2):
        if fill and st>=12: break
        n(DR,HH,b,st,.3,(92 if st%4==0 else 66 if st%2==0 else 44),3)
    if lv>1: n(DR,OH,b,14,.8,70,2)
    if fill:
        for st,p,v in((12,SN,96),(13,48,100),(14,45,108),(15,41,118)): n(DR,p,b,st,.6,v,2)
def stab(b,c,sts,v=108,up=0):
    ns=[p+up for p in CH[c][1]]
    for st,l in sts:
        for p in ns: n(BRS,p,b,st,l,v,3)
        n(BRS,ns[-1]+12,b,st,l,v*.9,3)
def lick(b,seq,v=104,c=SAX,o=0):
    for st,p,l in seq: n(c,p+o,b,st,l,v,4)
# 0-2 정체: 까치발 베이스 + 림샷만. 짜증이 쌓인다(긴장)
for b in range(3):
    for i,st in enumerate((0,3,6,8,11,14)): n(BASS,(45,45,48,50,49,48)[i] if b<2 else (45,46,47,48,49,50)[i],b,st,1.1,84+b*8,3)
    for st in range(0,16,4): n(DR,HH,b,st,.3,60,2); n(DR,RIM,b,st+(0 if st%8==4 else 2),.3,58+b*8,2)
    if b>0: muted(b,'Am',52+b*8)
lick(0,[(4,69,1),(6,72,1),(7,71,1.6)],70,VIB); lick(1,[(4,69,1),(6,72,1),(7,75,.8),(8,74,2.4)],76,VIB)
for i,st in enumerate(range(8,16)): n(DR,SN,2,st,.3,40+i*9,2)
# 3-5 카드 놓기: 그루브 등장
P1=['Am','Am','D9']
for i,c in enumerate(P1):
    b=3+i; bass(b,c); chank(b,c,66); drums(b,2,i==2); muted(b,c,62)
n(DR,CR,3,0,4,112); stab(3,'Am',[(0,2.4)],112)
lick(4,[(0,69,1.4),(2,72,.8),(3,74,.8),(4,75,.9),(5,74,.8),(6,72,1.6),(10,69,.8),(12,67,.8),(13,69,2.4)],96)
stab(5,'D9',[(10,.7),(12,.7),(14,1.6)],104)
# 6-8 러시: 전원 합주 + 브라스 리프
for i,c in enumerate(['Am','D9','E7']):
    b=6+i; bass(b,c); chank(b,c,82); drums(b,3,i==2); muted(b,c,72)
    for p in CH[c][1]: n(ORG,p+12,b,0,15,62)
n(DR,CR,6,0,4,118)
R=[(0,69,.9),(2,69,.6),(3,72,.9),(5,74,.9),(6,75,.6),(7,74,.8),(8,72,1.2),(10,69,.9),(12,67,.8),(13,69,2)]
lick(6,R,112); lick(6,R,104,BRS); lick(7,[(s,p+(0 if s<8 else 2),l) for s,p,l in R],112); lick(7,R,104,BRS)
stab(8,'E7',[(0,1),(3,1),(6,1),(10,.8),(12,3)],116)
# 9-10 보스 등장: 뚝 끊고 낮은 음(이완→긴장)
n(DR,CR,9,0,8,124); n(DR,K,9,0,1,127)
for p in(28,40): n(BASS,p,9,0,10,120)
stab(9,'E7',[(0,3)],122,-12)
for st in(12,14): n(BASS,40,9,st,1,100); n(DR,K,9,st,.5,100)
for st in range(0,16,2): n(BASS,(40,40,41,40,43,40,46,47)[st//2],10,st,1.3,92+st*2)
for st in range(16): n(DR,SN,10,st,.3,36+st*5,2)
for st in range(0,16,4): n(DR,K,10,st,.5,108)
lick(10,[(0,64,1),(2,65,1),(4,64,1),(6,67,1),(8,64,1),(10,70,1),(12,71,3.4)],92,BRS)
# 11-12 참교육: 최고조
for i,c in enumerate(['Am','D9']):
    b=11+i; bass(b,c); chank(b,c,90); drums(b,3); muted(b,c,80)
    for p in CH[c][1]: n(ORG,p+12,b,0,15,74)
    stab(b,c,[(0,1),(3,.8),(6,1.6),(11,.7),(14,1.4)],118); lick(b,[(s,p+12,l) for s,p,l in R] if i==0 else [(s,p+14 if s>7 else p+12,l) for s,p,l in R],110)
n(DR,CR,11,0,5,124); n(DR,CR,12,0,4,104)
# 13-15 마지막 한 방: 숨 멈춤 → 폭발
for i,c in enumerate(['F','G','Am']):
    b=13+i; bass(b,c); chank(b,c,84); drums(b,3 if i else 2,i==1); muted(b,c,74); 
    for p in CH[c][1]: n(ORG,p+12,b,0,15,76)
stab(13,'F',[(0,5),(8,1),(11,1),(14,1.4)],114); stab(14,'G',[(0,5),(8,1),(11,.8),(12,.8),(13,.8),(14,1.4)],118)
n(DR,CR,13,0,4,110); n(DR,CR,15,0,6,126); stab(15,'Am',[(0,2),(6,.8),(8,2),(14,1.2)],124); lick(15,[(0,81,2.4),(3,79,.8),(4,76,.9),(6,74,.9),(8,76,1),(10,72,.9),(12,74,.8),(13,72,.6),(14,69,1.6)],116)
# 16-17 개통: 밝고 느긋하게(이완)
for i,c in enumerate(['C','F']):
    b=16+i; bass(b,c,0); drums(b,1); chank(b,c,54)
    for p in CH[c][1]: n(ORG,p+12,b,0,15.5,66)
lick(16,[(0,76,1.4),(2,79,1.4),(4,84,3),(8,83,1),(10,79,1),(12,76,3)],92,VIB); lick(17,[(0,77,1.4),(2,81,1.4),(4,84,3),(8,81,1),(10,79,1),(12,77,1),(14,79,1.6)],92,VIB)
# 18-20 타이틀: 리프 한 번 더 → 딱 멈춤
for i,c in enumerate(['Am','D9']):
    b=18+i; bass(b,c); chank(b,c,82); drums(b,2,i==1); muted(b,c,72); lick(b,R,110); lick(b,R,102,BRS)
n(DR,CR,18,0,4,122)
stab(20,'E7',[(0,.8),(3,.8),(6,.8)],118); 
for st in(0,3,6): n(BASS,40,20,st,.9,116); n(DR,K,20,st,.5,118); n(DR,SN,20,st,.5,104)
for i,st in enumerate((8,9,10,11)): n(DR,(48,48,45,41)[i],20,st,.5,96+i*8)
stab(20,'Am',[(12,2.2)],126); n(BASS,33,20,12,3,124); n(BASS,45,20,12,3,110); n(DR,CR,20,12,6,124); n(DR,K,20,12,1,127)
tr=mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(112)))
ev.sort(key=lambda e:(e[0],e[1].type=='note_on')); t=0
for a,m in ev: tr.append(m.copy(time=a-t)); t=a
mf.save('bgm.mid')
