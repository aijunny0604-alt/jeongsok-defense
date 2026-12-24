# 여러 장을 한 장으로: python tools/sheet.py out.png a.png b.png ...
import sys
from PIL import Image
H=760;L=[Image.open(p).convert('RGB') for p in sys.argv[2:]];L=[m.resize((round(m.width*H/m.height),H)) for m in L]
W=min(2400,sum(m.width for m in L));rows=[[]];x=0
for m in L:
    if x+m.width>2400:rows.append([]);x=0
    rows[-1].append((x,m));x+=m.width
o=Image.new('RGB',(max(r[-1][0]+r[-1][1].width for r in rows),H*len(rows)))
for j,r in enumerate(rows):
    for x,m in r:o.paste(m,(x,j*H))
o.save(sys.argv[1])
