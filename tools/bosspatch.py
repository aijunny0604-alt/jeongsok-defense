# 보스 연결 코드를 game.js에 넣는다: python tools/bosspatch.py <보스 결과 journal.jsonl> <game.js>
import json,sys,io
sys.stdout=io.TextIOWrapper(sys.stdout.buffer,encoding='utf-8')
P=[]
for l in open(sys.argv[1],encoding='utf-8'):
    d=json.loads(l)
    if d.get('type')=='result': P=d['result']['game_js_patches']; R=d['result']
s=open(sys.argv[2],encoding='utf-8').read(); bad=[]
for p in P:
    if s.count(p['old'])!=1: bad.append((s.count(p['old']),p['old'],p['new'])); continue
    s=s.replace(p['old'],p['new'])
print(len(P),'중 실패',len(bad)); [print(b) for b in bad]
if not bad: open(sys.argv[2],'w',encoding='utf-8',newline='\n').write(s)
print(R['verified'][-1800:])
