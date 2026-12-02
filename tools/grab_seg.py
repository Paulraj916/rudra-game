"""Segment the grab/throw sheets (gang: white bg, boss: cream bg + divider lines) into rows of frame boxes.
Writes work/grab/<sheet>.json {bg, rows:[[box,...],...]} and an overlay jpg for review."""
import sys, json, numpy as np, cv2
from PIL import Image, ImageDraw
SRC='/workspace/rudra-game/source_art/grab_throw'; OUT='/workspace/rudra-game/work/grab'
def bgcol(a):
    b=np.concatenate([a[:3].reshape(-1,3),a[-3:].reshape(-1,3),a[:,:3].reshape(-1,3),a[:,-3:].reshape(-1,3)]); return np.median(b,axis=0)
def mask(a,bg,thr):
    m=(np.abs(a.astype(int)-bg).max(axis=2)>thr).astype(np.uint8)
    # divider lines: rows where most pixels differ from bg but are thin (<=4 px tall runs)
    frac=m.mean(axis=1); div=np.where(frac>0.45)[0]
    for y in div: m[y]=0
    # also kill near-full-width faint lines one px around
    for y in div:
        for yy in (y-1,y+1,y-2,y+2):
            if 0<=yy<m.shape[0] and m[yy].mean()>0.2: m[yy]=0
    return m,div
def vrun_up(m):
    """length of the contiguous vertical mask run through each pixel"""
    H,W=m.shape; up=np.zeros((H,W),np.int32); dn=np.zeros((H,W),np.int32)
    for y in range(H): up[y]=(up[y-1]+1)*m[y] if y else m[y]
    for y in range(H-1,-1,-1): dn[y]=(dn[y+1]+1)*m[y] if y<H-1 else m[y]
    return up+dn-1
def deshadow(a,m,maxrun=5,sat=45):
    """drop thin grey horizontal strokes (ground shadows, divider lines, speed lines)"""
    s_=a.max(axis=2).astype(int)-a.min(axis=2)
    thin=(vrun_up(m)<=maxrun)&(s_<sat)&(m>0)
    m=m.copy(); m[thin]=0; return m
def seg(name,thr):
    a=np.asarray(Image.open(f'{SRC}/{name}.png').convert('RGB')); bg=bgcol(a)
    m,div=mask(a,bg,thr)
    m=deshadow(a,m)
    ink=(a.astype(int).min(axis=2)<150); f=ink.mean(axis=1)
    for y in np.where(f>0.85)[0]: m[max(0,y-2):y+3]=0      # full-width divider lines
    quiet=(f<0.02)|(f>0.85)
    runs=[]; s0=None
    for i,q in enumerate(quiet):
        if q and s0 is None: s0=i
        if not q and s0 is not None:
            if i-s0>=3 and s0>0: runs.append((s0,i))
            s0=None
    cuts=[0]+[(r0+r1)//2 for r0,r1 in runs]+[m.shape[0]]
    bands=[(cuts[i],cuts[i+1]) for i in range(len(cuts)-1) if cuts[i+1]-cuts[i]>60]
    rows=[]
    ncol=9 if name.startswith('boss') else 8
    for y0,y1 in bands:
        sub=m[y0:y1].copy()
        pass
        col=cv2.dilate(sub,np.ones((9,5),np.uint8)).sum(axis=0)
        occ=col>4
        segs=[]; s0=None
        for x,o in enumerate(list(occ)+[False]):
            if o and s0 is None: s0=x
            if not o and s0 is not None: segs.append([s0,x]); s0=None
        # merge slivers into neighbours (gap <= 6 px), drop isolated specks
        changed=True
        while changed:
            changed=False
            for i in range(len(segs)):
                g=segs[i]
                if g[1]-g[0]>=14: continue
                cand=[]
                if i>0 and g[0]-segs[i-1][1]<=6: cand.append(i-1)
                if i<len(segs)-1 and segs[i+1][0]-g[1]<=6: cand.append(i+1)
                if cand:
                    j=min(cand,key=lambda j:abs((segs[j][0]+segs[j][1])/2-(g[0]+g[1])/2))
                    segs[j]=[min(segs[j][0],g[0]),max(segs[j][1],g[1])]
                del segs[i]; changed=True; break
        # left part: first ncol columns; split over-wide ones
        def width(g): return g[1]-g[0]
        left=[]; rest=list(segs)
        med=np.median([width(g) for g in segs[1:ncol+1]])
        while len(left)<ncol and rest:
            g=rest.pop(0)
            if width(g)>1.6*med and len(left)<ncol-1 and not (ncol==9 and not left):
                a0=g[0]+int(width(g)*0.3); a1=g[0]+int(width(g)*0.7); cx=a0+int(np.argmin(col[a0:a1]))
                left.append([g[0],cx]); rest.insert(0,[cx,g[1]])
            else: left.append(g)
        boxes=[]
        for g in left:
            ys=np.where(sub[:,g[0]:g[1]].sum(axis=1)>0)[0]
            boxes.append([int(g[0]),int(y0+ys.min()),int(g[1]),int(y0+ys.max()+1)])
        # tumble region: connected components right of the last left column
        xs=boxes[-1][2]+2
        reg=np.zeros_like(sub); reg[:,xs:]=sub[:,xs:]
        n,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(reg,np.ones((3,3),np.uint8)),8)
        comps=[[st[i][0],st[i][1]+y0,st[i][0]+st[i][2],st[i][1]+st[i][3]+y0,st[i][4]] for i in range(1,n) if st[i][4]>=6]
        big=sorted([c for c in comps if c[4]>=350],key=lambda c:-c[4]); small=[c for c in comps if c[4]<350]
        figs=[]
        for c in big:
            for f_ in figs:  # same figure if bbox overlap substantial
                ix=min(f_[2],c[2])-max(f_[0],c[0]); iy=min(f_[3],c[3])-max(f_[1],c[1])
                if ix>0 and iy>0 and ix*iy>0.3*(c[2]-c[0])*(c[3]-c[1]):
                    f_[0]=min(f_[0],c[0]);f_[1]=min(f_[1],c[1]);f_[2]=max(f_[2],c[2]);f_[3]=max(f_[3],c[3]);f_[4]+=c[4];break
            else: figs.append(c[:])
        for c in small:
            best=None;bd=1e9
            for f_ in figs:
                dx=max(0,max(f_[0],c[0])-min(f_[2],c[2])); dy=max(0,max(f_[1],c[1])-min(f_[3],c[3])); gg=max(dx,dy)
                if gg<bd: bd=gg;best=f_
            if best and bd<=12:
                best[0]=min(best[0],c[0]);best[1]=min(best[1],c[1]);best[2]=max(best[2],c[2]);best[3]=max(best[3],c[3])
        figs.sort(key=lambda f_:f_[0])
        rows.append(boxes+[[int(v) for v in f_[:4]] for f_ in figs])
    im=Image.fromarray(a).copy(); d=ImageDraw.Draw(im)
    for r,row in enumerate(rows):
        for i,b in enumerate(row):
            d.rectangle(b,outline=(0,140,255),width=2); d.text((b[0]+2,b[1]+1),f'{r}.{i}',fill=(255,0,180))
    im.save(f'{OUT}/{name}_ov.jpg',quality=88)
    json.dump({'bg':[float(x) for x in bg],'div':[int(x) for x in div],'rows':rows},open(f'{OUT}/{name}.json','w'))
    print(name,'bg',bg,'rows',[len(r) for r in rows])
if __name__=='__main__':
    seg('gang_grab_throw',40); seg('boss_grab_throw',40)
