"""Backgrounds, title, cutscene panels, UI/HUD, VFX, items, tiles -> public/assets/{hi,lo}."""
import sys, os, json, numpy as np, cv2
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
sys.path.insert(0, os.path.dirname(__file__))
from pack import save_multiatlas, trim
ROOT='/workspace/rudra-game'; UP=ROOT+'/work/up'; SRC=ROOT+'/source_art'; PUB=ROOT+'/public/assets'; SEG=ROOT+'/work/seg'
TIERS={'hi':2.0,'lo':1.0}
def up(name): return Image.open(f'{UP}/{name}.png')
def save_img(im,tier,name,q=84,fmt='WEBP'):
    d=f'{PUB}/{tier}/img'; os.makedirs(d,exist_ok=True)
    if fmt=='WEBP': im.save(f'{d}/{name}.webp','WEBP',quality=q,method=6)
    else: im.convert('RGB').save(f'{d}/{name}.jpg',quality=q,optimize=True,progressive=True)
def tiers_img(im,name,w1,h1=None,q=84,fmt='WEBP'):
    for t,m in TIERS.items():
        size=(round(w1*m),round((h1 or im.height*w1/im.width)*m))
        r=im.convert('RGBa' if im.mode=='RGBA' else 'RGB').resize(size,Image.LANCZOS)
        if im.mode=='RGBA': r=r.convert('RGBA')
        save_img(r,t,name,q if t=='lo' else q+2,fmt)
BG={'bg1':'bg_dharavi','bg2':'bg_train','bg3':'bg_thar_fort','bg4':'bg_kolkata_shipyard','bg5':'bg_varanasi_ghats','bg6':'bg_delhi_penthouse'}
def backgrounds():
    for k,n in BG.items():
        im=up(n).convert('RGB'); tiers_img(im,k,1920,1080,q=82)
        th=im.resize((640,360),Image.LANCZOS); th.save(f'{PUB}/thumb_{k}.jpg',quality=82)
        print('bg',k,flush=True)
def gutters(a,axis):
    """indices of near-white lines along axis"""
    w=(a.min(axis=2)>225).mean(axis=axis); return w
def panels():
    """Cutscene stills: ONLY single-scene paintings (never the chapters_composite sheets, never bg_train_v1)."""
    P={'cut_p1':up('bg_dharavi_v1').convert('RGB'),'cut_p2':up('bg_dharavi_v2').convert('RGB'),
       'cut_p3':up('bg_dharavi_v3').convert('RGB'),'cut_p5':up('bg_varanasi_ghats_v1').convert('RGB')}
    T=up('screen_title').convert('RGB'); P['cut_dock']=T.crop((690*4,520*4,1672*4,941*4))
    for k,im in P.items(): tiers_img(im,k,1600,q=82); print('panel',k,im.size,flush=True)
def title():
    """Title art: keep only the skyline/sky/lettering part of screen_title (x>=700, y<660 src), never the off-model man."""
    T=up('screen_title').convert('RGB'); s=4
    crop=T.crop((700*s,0,1672*s,660*s))
    OW,OH=3840,2160; sc=OH/crop.height; cw=int(crop.width*sc)
    crop=crop.resize((cw,OH),Image.LANCZOS)
    a=np.zeros((OH,OW,3),np.float32); x0=OW-cw
    a[:,x0:]=np.asarray(crop).astype(np.float32)
    # left fill: mirrored, blurred, darkened copy of the leftmost strip
    strip=np.asarray(crop)[:,:x0][:, ::-1].astype(np.float32)
    strip=cv2.GaussianBlur(strip,(0,0),22)*0.55
    a[:,:x0]=strip
    bw=260; ramp=np.linspace(0,1,bw)[None,:,None]
    a[:,x0:x0+bw]=strip[:,-1:]*(1-ramp)*0+a[:,x0:x0+bw]*ramp+cv2.GaussianBlur(a[:,x0-bw:x0+bw],(0,0),22)[:,bw:]*0.55*(1-ramp)
    x=np.linspace(0,1,OW)[None,:,None]; dark=np.clip(0.35+x*1.3,0.35,1.0); a=a*dark
    yy=np.linspace(0,1,OH)[:,None,None]; fog=np.clip((yy-0.80)/0.2,0,1)
    a=a*(1-fog*0.75)+np.array([30,10,6])*fog*0.75
    img=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    tiers_img(img,'title_plain',1920,1080,q=84)
    base=img.convert('RGBA'); Wt,Ht=base.size
    hero=Image.open(f'{ROOT}/work/frames/_turn0.png')
    hh=int(Ht*0.9); hw=int(hero.width*hh/hero.height); hero=hero.convert('RGBa').resize((hw,hh),Image.LANCZOS).convert('RGBA')
    glow=Image.new('RGBA',hero.size,(255,80,25,0)); al=hero.getchannel('A').filter(ImageFilter.GaussianBlur(40))
    glow.putalpha(al.point(lambda v:int(v*0.6)))
    px=int(Wt*0.06); py=Ht-hh
    base.alpha_composite(glow,(px,py)); base.alpha_composite(hero,(px,py))
    fogi=np.zeros((Ht,Wt,4),np.uint8); fogi[...,:3]=(28,9,6); fogi[...,3]=(np.clip((np.linspace(0,1,Ht)[:,None]-0.88)/0.12,0,1)*170).astype(np.uint8).repeat(Wt,1)
    base.alpha_composite(Image.fromarray(fogi))
    tiers_img(base.convert('RGB'),'title_bg',1920,1080,q=84)
    print('title done',flush=True)
def matte_white(rgb, keep=None, T=48):
    c=np.asarray(rgb).astype(np.float32); d=(255-c).max(axis=2)
    cand=(d<T).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(cand,4)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))
    bgm=np.isin(lab,[i for i in border if i>0])
    a=np.ones(d.shape,np.float32); ramp=np.clip((d-5)/(T-5),0,1); a[bgm]=ramp[bgm]
    a=cv2.GaussianBlur(a,(3,3),0.6); aa=np.maximum(a,1e-3)[...,None]
    col=np.clip((c-(1-aa)*255)/aa,0,255); col[a<0.02]=0
    return Image.fromarray(np.dstack([col,a*255]).astype(np.uint8))
def turnaround():
    d=json.load(open(f'{SEG}/hero_turnaround.json')); U=up('hero_turnaround').convert('RGB')
    os.makedirs(f'{ROOT}/work/frames',exist_ok=True)
    for i in (0,1):
        b=d['boxes'][i]; crop=U.crop(((b[0]-4)*4,(b[1]-4)*4,(b[2]+4)*4,(b[3]+4)*4))
        m=matte_white(crop); m.save(f'{ROOT}/work/frames/_turn{i}.png')
    print('turnaround done',flush=True)
def matte_dark(rgb,bgc=(18,17,17),T=26):
    c=np.asarray(rgb.convert('RGB')).astype(np.float32); d=np.abs(c-np.array(bgc)).max(axis=2)
    cand=(d<T).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(cand,4)
    border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))
    bgm=np.isin(lab,[i for i in border if i>0])
    a=np.ones(d.shape,np.float32); ramp=np.clip((d-6)/(T-6),0,1); a[bgm]=ramp[bgm]
    a=cv2.GaussianBlur(a,(3,3),0.7)
    return Image.fromarray(np.dstack([c,a*255]).astype(np.uint8))
def matte_black_additive(rgb, boost=1.0, gamma=1.0):
    c=np.asarray(rgb.convert('RGB')).astype(np.float32)/255; m=c.max(axis=2)
    a=np.clip((m*boost)**gamma,0,1); aa=np.maximum(a,1e-3)[...,None]
    col=np.clip(c/aa,0,1)
    return Image.fromarray(np.dstack([col*255,a*255]).astype(np.uint8))
def crop4(U,b,pad=0): return U.crop(((b[0]-pad)*4,(b[1]-pad)*4,(b[2]+pad)*4,(b[3]+pad)*4))
def atlas_from(images,key,sub):
    """images: name -> (RGBA image at 4x source, world width). Build both tiers."""
    for tier,m in TIERS.items():
        fr={}
        for n,(im,ww) in images.items():
            w=max(2,round(ww*m)); h=max(2,round(im.height*w/im.width))
            r=im.convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA'); t,tx,ty=trim(r)
            fr[n]=(t,tx,ty,w,h)
        save_multiatlas(key,fr,tier,sub)
def ui():
    d=json.load(open(f'{SEG}/hud.json')); U=up('hud').convert('RGB'); B=d['boxes']
    ims={}
    def dm(b,pad=2,T=30): return matte_dark(crop4(U,b,pad),(0,0,0),T)
    # health bar: box0 minus portrait (portrait frame ends ~ x=285 src)
    b0=B[0]; hb=dm([292,100,945,180]); ims['hpbar']=(hb,620)
    # portrait frame region (we will mask the off-model face and put Rudra inside)
    ims['ammo']=(dm([B[1][0],B[1][1],B[1][0]+235,B[1][3]]),230)   # revolver + bullets only, numbers cut off
    ims['pause']=(dm(B[2]),110)
    ims['ragebar']=(dm(B[3]),520)
    ims['bossbar']=(dm(B[7]),900)
    names=['b_shoot','b_light','b_heavy','b_jump','b_dodge','b_grab']
    for i,n in enumerate(names): ims[n]=(dm(B[9+i]),170 if n!='b_heavy' else 190)
    js=dm(B[8]); ims['joy']=(js,300)
    # joystick knob: centre disc of the joystick art
    jb=B[8]; cx=(jb[0]+jb[2])/2; cy=(jb[1]+jb[3])/2; r=(jb[2]-jb[0])*0.24
    knob=crop4(U,[int(cx-r),int(cy-r),int(cx+r),int(cy+r)]).convert('RGBA'); kk=np.asarray(knob).copy()
    yy,xx=np.mgrid[:kk.shape[0],:kk.shape[1]]; rr=np.hypot(xx-kk.shape[1]/2,yy-kk.shape[0]/2)/(kk.shape[0]/2)
    kk[...,3]=(np.clip((1-rr)/0.04,0,1)*255).astype(np.uint8); ims['knob']=(Image.fromarray(kk),130)
    # rage button: lion emblem from the rage bar
    b3=B[3]; lion=crop4(U,[b3[0]+10,b3[1]+28,b3[0]+130,b3[1]+148]).convert('RGBA'); ll=np.asarray(lion).copy()
    yy,xx=np.mgrid[:ll.shape[0],:ll.shape[1]]; rr=np.hypot(xx-ll.shape[1]/2,yy-ll.shape[0]/2)/(ll.shape[0]/2)
    ll[...,3]=(np.clip((1-rr)/0.05,0,1)*255).astype(np.uint8); ims['b_rage']=(Image.fromarray(ll),170)
    # Rudra portrait from the turnaround (front view head)
    t=Image.open(f'{ROOT}/work/frames/_turn1.png'); W_,H_=t.size
    face=t.crop((int(W_*0.22),int(H_*0.0),int(W_*0.78),int(H_*0.2)))
    ims['portrait']=(face,170)
    # portrait frame: rough ink square drawn procedurally
    fr=Image.new('RGBA',(400,400),(0,0,0,0)); dr=ImageDraw.Draw(fr)
    rng=np.random.default_rng(3)
    for k in range(7):
        o=10+k*3; j=lambda: int(rng.integers(-6,7))
        dr.line([(o+j(),o+j()),(400-o+j(),o+j()),(400-o+j(),400-o+j()),(o+j(),400-o+j()),(o+j(),o+j())],fill=(30+k*25,12+k*6,6,255),width=9)
    ims['pframe']=(fr,190)
    # soft round glow / dot textures (procedural)
    for n,sz,col in [('dot',64,(255,255,255)),('glow',128,(255,255,255))]:
        g=np.zeros((sz,sz,4),np.uint8); yy,xx=np.mgrid[:sz,:sz]; rr=np.hypot(xx-sz/2,yy-sz/2)/(sz/2)
        al=np.clip(1-rr,0,1)**(1.0 if n=='dot' else 2.2); g[...,:3]=col; g[...,3]=(al*255).astype(np.uint8); ims[n]=(Image.fromarray(g),sz/2 if n=='dot' else sz)
    # brush stroke (menu highlight) procedural
    st=Image.new('RGBA',(1200,220),(0,0,0,0)); dr=ImageDraw.Draw(st)
    for k in range(260):
        x=rng.uniform(30,1170); y=110+rng.normal(0,30)*(1-abs(x-600)/700); r=rng.uniform(20,55)*(1-abs(x-600)/800)
        dr.ellipse([x-r*1.6,y-r*0.6,x+r*1.6,y+r*0.6],fill=(150+int(rng.integers(0,40)),18,12,int(rng.integers(140,230))))
    st=st.filter(ImageFilter.GaussianBlur(1.2)); ims['stroke']=(st,600)
    atlas_from(ims,'ui','ui'); print('ui done',flush=True)
def vfx():
    d=json.load(open(f'{SEG}/vfx_a.json')); U=up('vfx_a').convert('RGB'); B=d['boxes']; ims={}
    def ad(b,ww,boost=1.3,g=1.0,pad=4): ims_im=matte_black_additive(crop4(U,b,pad),boost,g); return (ims_im,ww)
    ims['blood0']=ad(B[0],120,2.2,0.8); ims['blood1']=ad(B[1],220,2.2,0.8); ims['blood2']=ad(B[2],340,2.2,0.8)
    ims['slash0']=ad(B[3],260); ims['slash1']=ad(B[4],420); ims['slash2']=ad(B[5],560)
    ims['flash0']=ad(B[6],130); ims['flash1']=ad(B[7],220); ims['flash2']=ad(B[8],320)
    b9=B[9]; ims['muzzle']=ad([b9[0]+int((b9[2]-b9[0])*0.36),b9[1],b9[2],b9[3]],220)
    ims['sparks']=ad(B[10],300); ims['fire0']=ad(B[11],170)
    ims['boom0']=ad(B[12],340); ims['boom1']=ad(B[13],520); ims['smoke']=ad(B[14],560,1.6)
    for i,k in enumerate(range(15,21)): ims[f'dust{i}']=ad(B[k],260,1.5)
    for i,k in enumerate(range(21,26)): ims[f'flame{i}']=ad(B[k],150)
    b26=B[26]; ims['bloodburst']=ad([b26[0],b26[1],b26[0]+int((b26[2]-b26[0])*0.42),b26[3]],640,2.0,0.8)
    # big explosions from boss sheets (white bg) - already matted frames
    for k,src in [('xboom0','kesar/32'),('xboom1','kesar/33'),('xboom2','vikram/33'),('xboom3','vikram/34')]:
        p=f'{ROOT}/work/frames/{src}.png'
        if os.path.exists(p): ims[k]=(Image.open(p),420)
    atlas_from(ims,'vfx','vfx'); print('vfx done',flush=True)
def items():
    S=Image.open(f'{SRC}/items.png'); A=np.asarray(S)[...,3]
    n,lab,st,_=cv2.connectedComponentsWithStats((A>20).astype(np.uint8),8)
    cards=sorted([tuple(st[i][:4]) for i in range(1,n) if st[i][4]>20000],key=lambda r:(round(r[1]/100),r[0]))
    names=['kukri','claws','chain','pistol','shotgun','molotov','grenade','chainsaw','roti','chai','medkit','ammo','coins','rupees','key']
    U=up('items'); ims={}
    rgb=np.asarray(S.convert('RGB'))
    for nm,(x,y,w,h) in zip(names,cards):
        img=rgb[y:y+h,x:x+w].copy(); mask=np.zeros(img.shape[:2],np.uint8)
        rect=(int(w*0.08),int(h*0.08),int(w*0.84),int(h*0.84)); bgd=np.zeros((1,65),np.float64); fgd=np.zeros((1,65),np.float64)
        cv2.grabCut(cv2.cvtColor(img,cv2.COLOR_RGB2BGR),mask,rect,bgd,fgd,6,cv2.GC_INIT_WITH_RECT)
        m=np.where((mask==1)|(mask==3),255,0).astype(np.uint8)
        nn,ll,ss,_=cv2.connectedComponentsWithStats(m,8)
        if nn>1:
            big=1+np.argmax(ss[1:,4]); keep=[i for i in range(1,nn) if ss[i][4]>ss[big][4]*0.08]; m=np.isin(ll,keep).astype(np.uint8)*255
        big=np.asarray(U.convert('RGB'))[y*4:(y+h)*4,x*4:(x+w)*4]
        mb=cv2.resize(m,(w*4,h*4),interpolation=cv2.INTER_LINEAR); mb=cv2.GaussianBlur(mb,(5,5),1.5)
        ims[nm]=(Image.fromarray(np.dstack([big,mb])),110)
        ims['card_'+nm]=(Image.fromarray(np.dstack([big,cv2.resize(A[y:y+h,x:x+w],(w*4,h*4))])),150)
    atlas_from(ims,'items','items'); print('items done',flush=True)
def tiles():
    d=json.load(open(f'{SEG}/tileset_a.json')); U=up('tileset_a').convert('RGB'); B=d['boxes']; ims={}
    def piece(b,ww,pad=3): return (matte_dark(crop4(U,b,pad)),ww)
    for n,i,ww in [('crate0',26,170),('crate1',27,165),('crate2',28,170),('drum0',29,95),('drum1',30,92),('drum2',31,85),('cyl',32,300),
                   ('chainh',33,130),('chain1',34,34),('hook',35,60),('lantern',36,80),('pot0',37,95),('pot1',38,90),('potb',39,170),
                   ('spikes0',40,200),('spikes1',41,110),('spikes2',42,160),('banner0',43,140),('canopy',44,240),('banner1',45,130),
                   ('ladder0',24,80),('ladder1',25,64),('flag',9,150),('scaff',14,330),('scaff2',15,330),('stairs',16,300),
                   ('girder',10,340),('girder2',11,200),('post',12,80),('crane',13,240),('pillar0',21,150),('pillar1',22,120),('arch',8,520),
                   ('wall0',4,260),('wall1',5,260),('wall2',6,380),('ruin',7,210),('shacks',0,900),('car0',1,520),('car1',2,230),('car2',3,410),
                   ('ghat0',17,420),('ghat1',18,480),('marble0',19,260),('marble1',20,230)]:
        ims[n]=piece(B[i],ww)
    atlas_from(ims,'tiles','tiles')
    # ground strips: tileable (piece + mirror), height GH world units, top = walking surface
    GH=240
    G={'g1':([11,40,772,199],None),'g2':([1116,20,1256,196],None),'g3':([233,214,442,366],None),'g4':([1063,400,1299,541],None),
       'g5':([361,566,764,698],None),'g6':([792,577,1188,698],None)}
    for k,(b,_) in G.items():
        im=crop4(U,b).convert('RGB'); im=matte_dark(im).convert('RGBA')
        bgc=Image.new('RGBA',im.size,(24,14,10,255)); bgc.alpha_composite(im); im=bgc.convert('RGB')
        both=Image.new('RGB',(im.width*2,im.height)); both.paste(im,(0,0)); both.paste(im.transpose(Image.FLIP_LEFT_RIGHT),(im.width,0))
        for tier,m in TIERS.items():
            h=round(GH*m); w=round(both.width*h/both.height); w=w//2*2
            r=both.resize((w,h),Image.LANCZOS); save_img(r,tier,k,86)
    print('tiles done',flush=True)
def cutscenes():
    """Chapter comic panels dropped into source_art/cutscenes/ named cut_ch<N>_start|end.(png|jpg|webp):
    4x Real-ESRGAN anime upscale -> {hi,lo}/img/<name>.webp, then register them in assets/slots.json."""
    import glob, re
    from upscale import upscale
    slots=json.load(open(PUB+'/slots.json')); slots.setdefault('images',{})
    for f in sorted(glob.glob(SRC+'/cutscenes/*')):
        n=os.path.splitext(os.path.basename(f))[0]
        if not re.fullmatch(r'cut_ch[1-6]_(start|end)',n): continue
        im=Image.open(f).convert('RGB'); big=upscale(im,4) if im.width<3200 else im
        tiers_img(big,n,1920,q=84); slots['images'][n]='assets/{T}/img/'+n+'.webp'; print('cutscene',n,flush=True)
    json.dump(slots,open(PUB+'/slots.json','w'),indent=1)
if __name__=='__main__':
    steps=sys.argv[1:] or ['backgrounds','panels','turnaround','title','ui','vfx','items','tiles']
    for s in steps: globals()[s]()
