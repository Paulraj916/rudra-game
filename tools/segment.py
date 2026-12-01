"""Segment loosely spaced concept sheets into frame boxes; write numbered overlays for review."""
import sys, json, os, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
SRC='/workspace/rudra-game/source_art'; OUT='/workspace/rudra-game/work/seg'
os.makedirs(OUT,exist_ok=True)
def bgcolor(a):
    b=np.concatenate([a[:4].reshape(-1,3),a[-4:].reshape(-1,3),a[:,:4].reshape(-1,3),a[:,-4:].reshape(-1,3)])
    return np.median(b,axis=0)
def fg_mask(a,thr=40):
    bg=bgcolor(a); d=np.abs(a.astype(int)-bg).max(axis=2); return (d>thr).astype(np.uint8),bg
def segment(name,dil=1,minarea=900,thr=40,region=None,seed=4000,attach=40,keep=1500):
    im=Image.open(f'{SRC}/{name}').convert('RGB'); a=np.asarray(im)
    m,bg=fg_mask(a,thr)
    if region:
        rm=np.zeros_like(m); x0,y0,x1,y1=region; rm[y0:y1,x0:x1]=1; m=m*rm
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(dil,dil))
    md=cv2.dilate(m,k)
    n,lab,st,cen=cv2.connectedComponentsWithStats(md,8)
    comps=[]
    for i in range(1,n):
        x,y,w,h,ar=st[i]
        if ar<60: continue
        comps.append([int(x),int(y),int(x+w),int(y+h),int(ar)])
    seeds=[c[:] for c in comps if c[4]>=seed]
    rest=[c for c in comps if c[4]<seed]
    def gap(a,b):
        dx=max(0,max(a[0],b[0])-min(a[2],b[2])); dy=max(0,max(a[1],b[1])-min(a[3],b[3])); return max(dx,dy)
    rest.sort(key=lambda c:-c[4])
    for c in rest:
        best=None;bd=1e9
        for s_ in seeds:
            g=gap(c,s_)
            if g<bd: bd=g;best=s_
        if best is not None and bd<=attach:
            best[0]=min(best[0],c[0]);best[1]=min(best[1],c[1]);best[2]=max(best[2],c[2]);best[3]=max(best[3],c[3]);best[4]+=c[4]
        elif c[4]>=keep: seeds.append(c[:])
    boxes=[b for b in seeds if b[4]>=minarea]
    # row sort: cluster by vertical center
    boxes.sort(key=lambda b:(b[1]+b[3])/2)
    rows=[];
    for b in boxes:
        cy=(b[1]+b[3])/2
        if rows and abs(cy-rows[-1]['cy'])<(b[3]-b[1])*0.35: rows[-1]['b'].append(b); rows[-1]['cy']=np.mean([(c[1]+c[3])/2 for c in rows[-1]['b']])
        else: rows.append({'cy':cy,'b':[b]})
    ordered=[]
    for r in rows: ordered+=sorted(r['b'],key=lambda b:b[0])
    ov=im.copy(); d=ImageDraw.Draw(ov)
    try: f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',18)
    except: f=None
    for i,b in enumerate(ordered):
        d.rectangle(b[:4],outline=(0,160,255),width=2); d.text((b[0]+2,b[1]+1),str(i),fill=(255,0,200),font=f)
    base=os.path.splitext(name)[0]
    ov.save(f'{OUT}/{base}_ov.jpg',quality=85)
    json.dump({'name':name,'bg':[float(x) for x in bg],'boxes':ordered},open(f'{OUT}/{base}.json','w'))
    return ordered
if __name__=='__main__':
    name=sys.argv[1]; kw={}
    for a in sys.argv[2:]:
        k,v=a.split('='); kw[k]=json.loads(v)
    b=segment(name,**kw); print(name,len(b),'boxes')
