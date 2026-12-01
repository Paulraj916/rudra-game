import sys,os,glob,time
sys.path.insert(0,os.path.dirname(__file__)); import upscale
from PIL import Image
for f in sorted(glob.glob('/workspace/rudra-game/source_art/*.png')):
    o='/workspace/rudra-game/work/up/'+os.path.basename(f)
    if os.path.exists(o): continue
    t=time.time(); im=Image.open(f)
    if im.mode=='RGBA':
        bg=Image.new('RGBA',im.size,(0,0,0,255)); bg.alpha_composite(im); keep=im.getchannel('A')
        big=upscale.upscale(bg.convert('RGB'),4); big=big.convert('RGBA'); big.putalpha(keep.resize(big.size,Image.LANCZOS))
    else: big=upscale.upscale(im.convert('RGB'),4)
    big.save(o,compress_level=1); print(os.path.basename(f),round(time.time()-t,1),flush=True)
