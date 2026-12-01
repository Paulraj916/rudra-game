"""Pack frame images into Phaser 3 multiatlas pages (WebP) for two tiers."""
import os, json, numpy as np
from PIL import Image
TIERS={'hi':(2.0,4096),'lo':(1.0,2048)}
PUB='/workspace/rudra-game/public/assets'
def trim(im):
    a=np.asarray(im.getchannel('A')); ys,xs=np.nonzero(a>3)
    if len(xs)==0: return im.crop((0,0,1,1)),0,0
    x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1
    return im.crop((int(x0),int(y0),int(x1),int(y1))),int(x0),int(y0)
def shelf_pack(items,maxs,pad=2):
    """items: list of (name,img). returns pages: list of (w,h,[(name,img,x,y)])"""
    items=sorted(items,key=lambda it:-it[1].height); pages=[]; cur=[]; x=y=rowh=0; W=0
    for name,img in items:
        w,h=img.size
        if x+w+pad>maxs: x=0; y+=rowh+pad; rowh=0
        if y+h+pad>maxs:
            pages.append(cur); cur=[]; x=y=rowh=0
        cur.append((name,img,x,y)); x+=w+pad; rowh=max(rowh,h)
    if cur: pages.append(cur)
    out=[]
    for p in pages:
        W=int(max(x+i.width for _,i,x,_ in p)); H=int(max(y+i.height for _,i,_,y in p))
        W=int(2**np.ceil(np.log2(W))) if W>256 else W; H=(H+3)//4*4
        out.append((W,H,p))
    return out
def save_multiatlas(key,frames,tier,subdir,quality=88):
    """frames: dict name -> (img(trimmed), offx, offy, srcW, srcH)"""
    mult,maxs=TIERS[tier]; d=f'{PUB}/{tier}/{subdir}'; os.makedirs(d,exist_ok=True)
    pages=shelf_pack([(n,f[0]) for n,f in frames.items()],maxs)
    tex=[]
    for pi,(W,H,p) in enumerate(pages):
        page=Image.new('RGBA',(W,H),(0,0,0,0)); fl=[]
        for name,img,x,y in p:
            page.paste(img,(x,y)); _,ox,oy,sw,sh=frames[name]
            fl.append({'filename':name,'rotated':False,'trimmed':True,'sourceSize':{'w':sw,'h':sh},
                       'spriteSourceSize':{'x':ox,'y':oy,'w':img.width,'h':img.height},'frame':{'x':x,'y':y,'w':img.width,'h':img.height}})
        fn=f'{key}-{pi}.webp'; page.save(f'{d}/{fn}','WEBP',quality=quality,method=6,alpha_quality=90)
        tex.append({'image':fn,'format':'RGBA8888','size':{'w':W,'h':H},'scale':1,'frames':fl})
    json.dump({'textures':tex,'meta':{'app':'rudra-pack','version':'1'}},open(f'{d}/{key}.json','w'))
    return len(pages)
