import sys, os, json
from PIL import Image
sys.path.insert(0,os.path.dirname(__file__))
from chars import CHARS, GRAB_ANIMS, GRAB_CHARS, GANG_DEATH
from pack import TIERS, trim, save_multiatlas, PUB
FR='/workspace/rudra-game/work/frames'
def run(names):
    man_path=f'{PUB}/sprites.json'
    man=json.load(open(man_path)) if os.path.exists(man_path) else {}
    for n in names:
        cfg=CHARS[n]; meta=json.load(open(f'{FR}/{n}/meta.json')); Hsrc=meta['Hsrc']
        s1=cfg['H']/(Hsrc*4)   # world units per 4x-source pixel
        L=R=T=B=0
        for k,(ax,ay,w,h) in meta['frames'].items():
            L=max(L,ax*s1);R=max(R,(w-ax)*s1);T=max(T,ay*s1);B=max(B,(h-ay)*s1)
        half=max(L,R)+4; cellW=int(2*half+0.5); cellH=int(T+B+8)
        top=T+4
        for tier,(mult,_) in TIERS.items():
            sc=s1*mult; frames={}
            for k,(ax,ay,w,h) in meta['frames'].items():
                im=Image.open(f'{FR}/{n}/{k}.png'); im=im.convert('RGBa').resize((max(1,round(w*sc)),max(1,round(h*sc))),Image.LANCZOS).convert('RGBA')
                t,tx,ty=trim(im)
                ox=round(half*mult-ax*sc)+tx; oy=round(top*mult-ay*sc)+ty
                frames['f'+str(k)]=(t,ox,oy,round(cellW*mult),round(cellH*mult))
            pages=save_multiatlas(n,frames,tier,'chars')
            print(n,tier,'pages',pages,flush=True)
        A=dict(cfg['anims'])
        if n in GRAB_CHARS and 'p0' in meta['frames']:
            A.update(GRAB_ANIMS)
            if n in ('chain','lathi','knife','dacoit','bouncer','gunman'): A['death']=GANG_DEATH
        anims={a:{'frames':['f'+str(k) for k in fl],'fps':fps,'loop':loop} for a,(fl,fps,loop) in A.items()}
        man[n]={'cellW':cellW,'cellH':cellH,'ox':0.5,'oy':round(top/cellH,4),'H':cfg['H'],'anims':anims,
                'vfx':{v:['f'+str(k) for k in fl] for v,fl in cfg.get('vfx',{}).items()}}
    json.dump(man,open(man_path,'w'),indent=1)
if __name__=='__main__': run(sys.argv[1:] or list(CHARS))
