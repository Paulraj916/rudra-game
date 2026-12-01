import json,sys
from PIL import Image,ImageDraw
def rows_of(B):
    rows=[];cur=[]
    for i,b in enumerate(B):
        if cur and b[0]<B[cur[-1]][0]: rows.append(cur);cur=[]
        cur.append(i)
    rows.append(cur); return rows
name=sys.argv[1]; want=[int(x) for x in sys.argv[2].split(',')]; H=int(sys.argv[3]) if len(sys.argv)>3 else 260
d=json.load(open(f'work/seg/{name}.json')); im=Image.open(f'source_art/{name}.png').convert('RGB')
R=rows_of(d['boxes']); strips=[]
for r in want:
    fr=[im.crop(d['boxes'][i][:4]) for i in R[r]]
    fr=[f.resize((int(f.width*H/165),int(f.height*H/165))) for f in fr]
    w=sum(f.width+8 for f in fr); h=max(f.height for f in fr)
    s=Image.new('RGB',(w,h+4),'white'); x=0
    for f in fr: s.paste(f,(x,h-f.height)); x+=f.width+8
    strips.append(s)
W=max(s.width for s in strips); out=Image.new('RGB',(W,sum(s.height+10 for s in strips)),(200,200,200)); y=0
for s in strips: out.paste(s,(0,y)); y+=s.height+10
if out.width>2000: out=out.resize((2000,int(out.height*2000/out.width)))
out.save(f'work/review/{name}_r{sys.argv[2].replace(",","-")}.jpg',quality=88)
