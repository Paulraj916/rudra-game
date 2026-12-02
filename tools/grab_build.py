"""Grab/throw sheets -> per-character frames in work/frames/<char>/ (pair grab frames, Rudra throw pose,
knockdown frames) normalised into each character's existing 4x-source pixel space, plus boss portraits.
Gang sheet: white bg; boss sheet: cream paper bg with divider lines. Text-free sheets (verified by eye)."""
import sys, os, json, numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import grab_seg as G
ROOT='/workspace/rudra-game'; UP=ROOT+'/work/up'; FR=ROOT+'/work/frames'; PUB=ROOT+'/public/assets'; REV=ROOT+'/work/grab'
GANG=['chain','lathi','knife','dacoit','bouncer','gunman']; BOSS=['pappu','kesar','rani','lohar','aghori','vikram']
COLS={'gang_grab_throw':[(10,136),(136,245),(245,376),(376,512),(512,648),(648,778),(778,930),(930,1080)],
      'boss_grab_throw':[(0,176),(176,286),(286,372),(372,486),(486,618),(618,740),(740,868),(868,1008),(1008,1124)]}
def bands_of(a,m):
    ink=(a.astype(int).min(axis=2)<150); f=ink.mean(axis=1)
    quiet=(f<0.02)|(f>0.85); runs=[]; s0=None
    for i,q in enumerate(quiet):
        if q and s0 is None: s0=i
        if not q and s0 is not None:
            if i-s0>=3 and s0>0: runs.append((s0,i))
            s0=None
    cuts=[0]+[(r0+r1)//2 for r0,r1 in runs]+[m.shape[0]]
    return [(cuts[i],cuts[i+1]) for i in range(len(cuts)-1) if cuts[i+1]-cuts[i]>60]
def sheet_masks(name):
    a=np.asarray(Image.open(f'{G.SRC}/{name}.png').convert('RGB')); bg=G.bgcol(a)
    if name.startswith('boss'):
        # paper is textured/vignetted: compare against a local paper estimate (bright max-filter, blurred)
        lb=cv2.GaussianBlur(cv2.dilate(a,np.ones((25,25),np.uint8)),(0,0),12).astype(int)
        m=(np.abs(a.astype(int)-lb).max(axis=2)>40).astype(np.uint8)
    else:
        m=(np.abs(a.astype(int)-bg).max(axis=2)>40).astype(np.uint8)
    ink=(a.astype(int).min(axis=2)<150); f=ink.mean(axis=1)
    for y in np.where(f>0.85)[0]: m[max(0,y-2):y+3]=0
    m=G.deshadow(a,m)
    return a,bg,m
def row_frames(name,a,m,y0,y1):
    """returns list of src-res masks (full-sheet sized boolean arrays restricted) per frame, in order"""
    sub=np.zeros_like(m); sub[y0:y1]=m[y0:y1]
    n,lab,st,cen=cv2.connectedComponentsWithStats(sub,8)
    cols=COLS[name]; tumble_x=cols[-1][1]-4
    frames=[np.zeros(m.shape,bool) for _ in cols]
    tum=[]
    for i in range(1,n):
        x,y,w,h,ar=st[i]
        if ar<6: continue
        cx=x+w/2
        if cx>=tumble_x: tum.append(i); continue
        comp=(lab==i)
        for j,(c0,c1) in enumerate(cols):
            if c0<=cx<c1:
                if w>1.3*(c1-c0):   # touching neighbours: clip to the column
                    clip=np.zeros_like(comp); clip[:,c0:c1]=True; comp=comp&clip
                frames[j]|=comp; break
    # tumble region -> 4 figures
    groups=[]
    big=sorted([i for i in tum if st[i][4]>=120],key=lambda i:-st[i][4])
    for i in big:
        x,y,w,h,_=st[i]; placed=False
        for g in groups:
            gx0,gy0,gx1,gy1=g['box']
            ix=min(gx1,x+w)-max(gx0,x); iy=min(gy1,y+h)-max(gy0,y)
            if ix>-3 and iy>-3 and (ix>0.45*min(w,gx1-gx0) or st[i][4]<600):
                g['ids'].append(i); g['box']=[min(gx0,x),min(gy0,y),max(gx1,x+w),max(gy1,y+h)]; placed=True; break
        if not placed: groups.append({'ids':[i],'box':[x,y,x+w,y+h]})
    groups.sort(key=lambda g:g['box'][0])
    while len(groups)>4:   # merge the smallest into its nearest neighbour
        areas=[sum(st[i][4] for i in g['ids']) for g in groups]; k=int(np.argmin(areas))
        j=k-1 if k==len(groups)-1 or (k>0 and groups[k]['box'][0]-groups[k-1]['box'][2]<groups[k+1]['box'][0]-groups[k]['box'][2]) else k+1
        a_,b_=groups[j],groups[k]; a_['ids']+=b_['ids']; a_['box']=[min(a_['box'][0],b_['box'][0]),min(a_['box'][1],b_['box'][1]),max(a_['box'][2],b_['box'][2]),max(a_['box'][3],b_['box'][3])]
        del groups[k]
    tf=[]
    for g in groups:
        fm=np.isin(lab,g['ids']); tf.append(fm)
    while len(tf)<4:   # split the widest figure at its column-profile minimum
        k=int(np.argmax([np.ptp(np.where(t.any(axis=0))[0]) for t in tf])); t=tf[k]
        xs=np.where(t.any(axis=0))[0]; x0,x1=xs.min(),xs.max(); col=t.sum(axis=0)
        a0=x0+int((x1-x0)*0.3); a1=x0+int((x1-x0)*0.7); cx=a0+int(np.argmin(col[a0:a1]))
        l=t.copy(); l[:,cx:]=False; r=t.copy(); r[:,:cx]=False; tf[k:k+1]=[l,r]
    # attach specks (dust/debris) to nearest figure within 10 px
    for i in tum:
        if st[i][4]>=120: continue
        x,y,w,h,_=st[i]; best=None; bd=1e9
        for t in tf:
            ys,xs=np.where(t[max(0,y-12):y+h+12,max(0,x-12):x+w+12])
            if len(xs): best=t; break
        if best is not None: best|=(lab==i)
    return frames+tf
def matte4(up,bg,fm,pad=3):
    ys,xs=np.where(fm); x0,y0,x1,y1=max(0,xs.min()-pad),max(0,ys.min()-pad),xs.max()+1+pad,ys.max()+1+pad
    keep=cv2.dilate(fm[y0:y1,x0:x1].astype(np.uint8),np.ones((3,3),np.uint8))
    c=up[y0*4:y1*4,x0*4:x1*4].astype(np.float32)
    keep=cv2.resize(keep,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR)>0
    d=np.abs(c-np.array(bg,np.float32)).max(axis=2); T=46
    cand=(d<T).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(cand,4)
    H,W=d.shape; bgm=np.zeros((H,W),bool)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])).tolist())
    for i in range(1,n):
        if i in border: bgm|=(lab==i); continue
        if st[i][4]>=300:
            x,y,w,h,_=st[i]; r=(lab[y:y+h,x:x+w]==i)
            if np.median(d[y:y+h,x:x+w][r])<=14: bgm[y:y+h,x:x+w]|=r
    al=np.ones((H,W),np.float32); ramp=np.clip((d-8)/(T-8),0,1); al[bgm]=ramp[bgm]; al[~keep]=0
    # thin grey strokes (ground shadows) at 4x
    m=(al>0.5).astype(np.uint8); s_=c.max(axis=2)-c.min(axis=2)
    thin=(G.vrun_up(m)<=18)&(s_<45)&(m>0)
    thin=cv2.dilate(thin.astype(np.uint8),np.ones((3,3),np.uint8))>0
    al[thin&(s_<55)]=0
    al=cv2.GaussianBlur(al,(3,3),0.6)*keep; al=np.clip(al,0,1)
    # drop tiny islands
    mm=(al>0.3).astype(np.uint8); n2,l2,s2,_=cv2.connectedComponentsWithStats(mm,8)
    for i in range(1,n2):
        if s2[i][4]<60: al[l2==i]=0
    aa=np.maximum(al,1e-3)[...,None]; col=np.clip((c-(1-aa)*np.array(bg,np.float32))/aa,0,255); col[al<0.02]=0
    rgba=np.dstack([col,al*255]).astype(np.uint8)
    t=np.where(rgba[...,3]>8); ty0,ty1,tx0,tx1=t[0].min(),t[0].max()+1,t[1].min(),t[1].max()+1
    return rgba[ty0:ty1,tx0:tx1]
def resize(rgba,f):
    im=Image.fromarray(rgba).convert('RGBa'); im=im.resize((max(1,round(im.width*f)),max(1,round(im.height*f))),Image.LANCZOS).convert('RGBA'); return np.asarray(im)
def flipx(r): return r[:,::-1].copy()
def anchor_centroid(al):
    m=al>128; ys,xs=np.nonzero(m); return float(xs.mean()),float(ys.max()+1)
def anchor_feet(al,left=0.55):
    """Rudra's feet: centroid of the bottom 7% rows within the left part of a paired frame"""
    m=al>128; ys,xs=np.nonzero(m); H=ys.max()+1; W=m.shape[1]
    sel=(ys>=H-max(6,int(0.07*H)))&(xs<W*left)
    if sel.sum()<10: sel=ys>=H-max(6,int(0.07*H))
    return float(xs[sel].mean()),float(H)
def run():
    report={}; srcboxes={}
    for name,chars in (('gang_grab_throw',GANG),('boss_grab_throw',BOSS)):
        a,bg,m=sheet_masks(name); up=np.asarray(Image.open(f'{UP}/{name}.png').convert('RGB'))
        bands=bands_of(a,m); assert len(bands)==6,(name,bands)
        boss=name.startswith('boss')
        for r,(ch,(y0,y1)) in enumerate(zip(chars,bands)):
            fr=row_frames(name,a,m,y0,y1)
            off=1 if boss else 0
            if boss:   # portrait: plain crop (rectangular painting), no matte
                ys,xs=np.where(fr[0]); x0,y0_,x1,y1_=xs.min(),ys.min(),xs.max()+1,ys.max()+1
                S=max(x1-x0,y1_-y0_); cx,cy=(x0+x1)//2,(y0_+y1_)//2
                x0,x1=max(0,cx-S//2),cx+S//2; y0_,y1_=max(y0,cy-S//2),min(y1,cy+S//2); S=min(x1-x0,y1_-y0_)
                x0,x1,y0_,y1_=cx-S//2,cx-S//2+S,cy-S//2,cy-S//2+S
                x0+=2; y0_+=2; x1-=2; y1_-=2   # trim the thin painted border
                P=Image.fromarray(up[y0_*4:y1_*4,x0*4:x1*4])
                for tier,w in (('hi',512),('lo',256)):
                    d=f'{PUB}/{tier}/img'; os.makedirs(d,exist_ok=True)
                    P.resize((w,round(w*P.height/P.width)),Image.LANCZOS).save(f'{d}/portrait_{ch}.webp','WEBP',quality=88,method=6)
            def bb(f_):
                ys,xs=np.where(f_); return [int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]
            srcboxes[ch]={'sheet':name,**{f'p{k}':bb(fr[off+1+k]) for k in range(6)},'pt':bb(fr[off+7]),**{f'k{k}':bb(fr[off+8+k]) for k in range(4)}}
            idle=matte4(up,bg,fr[off]); pairs=[matte4(up,bg,fr[off+1+k]) for k in range(6)]
            throw=matte4(up,bg,fr[off+7]); knock=[matte4(up,bg,fr[off+8+k]) for k in range(4)]
            meta=json.load(open(f'{FR}/{ch}/meta.json')); Hs=meta['Hsrc']*4
            fe=Hs/idle.shape[0]                       # new 4x px -> old 4x px (enemy scale from its idle)
            # Rudra scale check: throw pose vs hero's own throw frame, in world units
            hm=json.load(open(f'{FR}/hero/meta.json')); hero_ref_w=hm['frames']['26'][3]*362/(hm['Hsrc']*4)   # hero's old clinch frame ~ same posture as the new 'reach' frame
            from chars import CHARS
            H=CHARS[ch]['H']; w_per_px=H/Hs
            rudra_ref_world=pairs[0].shape[0]*fe*w_per_px
            fr_=hero_ref_w/rudra_ref_world          # extra factor to bring Rudra to hero size
            fp=fe*fr_
            out={}
            for k,p in enumerate(pairs): out[f'p{k}']=('pair',resize(p,fp))
            out['pt']=('pair',resize(throw,fp))
            for k,p in enumerate(knock): out[f'k{k}']=('knock',flipx(resize(p,fe)))   # source faces LEFT (toward Rudra) -> flip to RIGHT
            for k,(kind,rg) in out.items():
                ax,ay=anchor_feet(rg[...,3]) if kind=='pair' else anchor_centroid(rg[...,3])
                if k=='pt': ax,ay=anchor_feet(rg[...,3],left=0.7)
                Image.fromarray(rg).save(f'{FR}/{ch}/{k}.png',compress_level=1)
                meta['frames'][k]=[ax,ay,rg.shape[1],rg.shape[0]]
            json.dump(meta,open(f'{FR}/{ch}/meta.json','w'))
            report[ch]={'rudra_vs_hero_scale':round(fr_,3),'pair_h_world':[round(out[f'p{k}'][1].shape[0]*w_per_px) for k in range(6)],
                        'knock_h_world':[round(out[f'k{k}'][1].shape[0]*w_per_px) for k in range(4)]}
            # review strip
            strip=[idle]+pairs+[throw]+knock; Hh=200
            ims=[Image.fromarray(s).resize((max(1,round(s.shape[1]*Hh/max(1,s.shape[0]))),Hh)) for s in strip]
            W=sum(i.width for i in ims)+10*len(ims); sheet=Image.new('RGBA',(W,Hh),(60,90,60,255)); x=0
            for i in ims: sheet.alpha_composite(i,(x,0)); x+=i.width+10
            sheet.convert('RGB').save(f'{REV}/review_{ch}.jpg',quality=85)
            print(ch,report[ch],flush=True)
    json.dump(report,open(f'{REV}/report.json','w'),indent=1)
    json.dump(srcboxes,open(f'{REV}/source_boxes.json','w'),indent=1)
if __name__=='__main__': run()
