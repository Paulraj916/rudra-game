import sys,json
from PIL import Image,ImageDraw
for n in sys.argv[1:]:
  m=json.load(open(f'work/frames/{n}/meta.json'))['frames']; ks=list(m)
  ims=[Image.open(f'work/frames/{n}/{k}.png') for k in ks]
  sc=0.2; rows=[];row=[];x=0
  for k,im in zip(ks,ims):
    w=int(im.width*sc)
    if x+w>2000: rows.append(row);row=[];x=0
    row.append((k,im));x+=w+6
  rows.append(row); H=int(max(i.height for i in ims)*sc)+6
  out=Image.new('RGB',(2000,H*len(rows)),(70,90,70)); d=ImageDraw.Draw(out)
  for r,row in enumerate(rows):
    x=0
    for k,im in row:
      t=im.resize((int(im.width*sc),int(im.height*sc)));out.paste(t,(x,r*H+H-t.height-3),t)
      ax=m[k][0]; d.line([(x+ax*sc,r*H+H-12),(x+ax*sc,r*H+H)],fill=(255,0,0),width=2); d.text((x+2,r*H+2),str(k),fill=(255,255,0)); x+=t.width+6
  out.save(f'work/review/frames_{n}.jpg',quality=85)
