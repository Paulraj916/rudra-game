"""Extract, matte, anchor, normalize-facing and pack character atlases (two tiers).
hi tier = 2x logical (for 4K), lo tier = 1x logical (1920x1080)."""
import sys, os, json, math, numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from chars import CHARS
ROOT='/workspace/rudra-game'; SEG=ROOT+'/work/seg'; UP=ROOT+'/work/up'; SRC=ROOT+'/source_art'
FR=ROOT+'/work/frames'; os.makedirs(FR,exist_ok=True)

def comps_for(sheet):
    a=np.asarray(Image.open(f'{SRC}/{sheet}.png').convert('RGB'))
    d=json.load(open(f'{SEG}/{sheet}.json')); bg=np.array(d['bg'])
    m=(np.abs(a.astype(int)-bg).max(axis=2)>40).astype(np.uint8)
    n,lab,st,cen=cv2.connectedComponentsWithStats(m,8)
    return a,d['boxes'],lab,st

def assign(boxes,st):
    """component id -> box index (box containing most of the component bbox)"""
    own={}
    for i in range(1,len(st)):
        x,y,w,h,ar=st[i]
        if ar<20: continue
        best=-1;bo=0
        for j,b in enumerate(boxes):
            ox=max(0,min(x+w,b[2])-max(x,b[0])); oy=max(0,min(y+h,b[3])-max(y,b[1]))
            o=ox*oy/(w*h)
            if o>bo: bo=o;best=j
        if bo>0.5: own[i]=best
    return own

def frame_mask(key,boxes,lab,st,own,fix):
    if isinstance(key,str):  # split frame e.g. '34a'
        bi=int(key[:-1]); part=key[-1]
    else: bi=key; part=None
    b=boxes[bi]; ids=[i for i,j in own.items() if j==bi]
    if part:
        cys=sorted(ids,key=lambda i:st[i][4],reverse=True)[:2]
        ys=sorted(st[i][1]+st[i][3]/2 for i in cys); cut=(ys[0]+ys[1])/2
        ids=[i for i in ids if ((st[i][1]+st[i][3]/2)<cut)==(part=='a')]
    if fix.get(bi) in ('leftpart','main'):
        big=max(ids,key=lambda i:st[i][4]); x,y,w,h,_=st[big]; pad=int(0.06*h)
        ids=[i for i in ids if st[i][0]<x+w+pad and st[i][0]+st[i][2]>x-pad and st[i][1]<y+h+pad and st[i][1]+st[i][3]>y-pad]
    xs=[st[i][0] for i in ids]; ys=[st[i][1] for i in ids]; xe=[st[i][0]+st[i][2] for i in ids]; ye=[st[i][1]+st[i][3] for i in ids]
    x0,y0,x1,y1=min(xs),min(ys),max(xe),max(ye)
    x0,y0=max(0,x0-6),max(0,y0-6); x1,y1=min(lab.shape[1],x1+6),min(lab.shape[0],y1+6)
    sub=np.isin(lab[y0:y1,x0:x1],ids).astype(np.uint8)
    sub=cv2.dilate(sub,np.ones((5,5),np.uint8))
    return (x0,y0,x1,y1),sub

def matte(up,box,sub):
    x0,y0,x1,y1=box; c=up[y0*4:y1*4,x0*4:x1*4].astype(np.float32)
    keep=cv2.resize(sub,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR)>0
    d=(255-c).max(axis=2)          # 0 = pure white
    T=48
    cand=(d<T).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(cand,4)
    H,W=d.shape; bgm=np.zeros_like(cand,bool)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))
    for i in range(1,n):
        reg=None
        if i in border: bgm|=(lab==i); continue
        if st[i][4]>=260:
            x,y,w,h,_=st[i]; r=(lab[y:y+h,x:x+w]==i)
            if np.median(d[y:y+h,x:x+w][r])<=6: bgm[y:y+h,x:x+w]|=r
    a=np.ones((H,W),np.float32)
    ramp=np.clip((d-5)/(T-5),0,1)
    a[bgm]=ramp[bgm]
    a[~keep]=0
    # tiny feather
    a=cv2.GaussianBlur(a,(3,3),0.6)*np.where(keep,1,0)
    a=np.clip(a,0,1)
    aa=np.maximum(a,1e-3)[...,None]
    col=np.clip((c-(1-aa)*255)/aa,0,255)
    col[a<0.02]=0
    rgba=np.dstack([col,a*255]).astype(np.uint8)
    return rgba

def anchor_of(alpha,Hsrc):
    m=(alpha>128).astype(np.uint8)
    rows=np.where(m.any(axis=1))[0]
    if len(rows)==0: return alpha.shape[1]/2,alpha.shape[0]
    bottom=rows[-1]+1
    k=max(3,int(0.07*Hsrc*4))
    e=cv2.erode(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
    if e.sum()<50: e=m
    ys,xs=np.nonzero(e); return float(xs.mean()),float(bottom)

def build_char(name,cfg):
    a,boxes,lab,st=comps_for(cfg['sheet'])
    if 'split' in cfg: pass
    own=assign(boxes,st)
    up=np.asarray(Image.open(f"{UP}/{cfg['sheet']}.png").convert('RGB'))
    ref=[boxes[i][3]-boxes[i][1] for i in cfg['ref']]; Hsrc=float(np.median(ref))
    fix=cfg.get('fix',{})
    frames={}
    keys=[]
    for an,(fl,fps,loop) in cfg['anims'].items():
        for k in fl:
            if k not in keys: keys.append(k)
    for vk,fl in cfg.get('vfx',{}).items():
        for k in fl:
            if k not in keys: keys.append(k)
    for k in keys:
        box,sub=frame_mask(k,boxes,lab,st,own,fix)
        rgba=matte(up,box,sub)
        frames[k]=rgba
    out={}
    for k,rgba in frames.items():
        # facing: which anims use it?
        flip=any(k in fl for an,(fl,_,_) in cfg['anims'].items() if an in cfg['src_left'])
        if flip: rgba=rgba[:,::-1].copy()
        ax,ay=anchor_of(rgba[...,3],Hsrc)
        out[k]=(rgba,ax,ay)
    return out,Hsrc

if __name__=='__main__':
    names=sys.argv[1:] or list(CHARS)
    for n in names:
        cfg=CHARS[n]; out,Hsrc=build_char(n,cfg)
        d=f'{FR}/{n}'; os.makedirs(d,exist_ok=True); meta={'Hsrc':Hsrc,'frames':{}}
        for k,(rgba,ax,ay) in out.items():
            Image.fromarray(rgba).save(f'{d}/{k}.png',compress_level=1); meta['frames'][str(k)]=[ax,ay,rgba.shape[1],rgba.shape[0]]
        json.dump(meta,open(f'{d}/meta.json','w'))
        print(n,len(out),'frames Hsrc',Hsrc,flush=True)
