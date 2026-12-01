"""Real-ESRGAN x4plus_anime_6B (ONNX, CPU) tiled upscaler.
usage: python3 upscale.py in.png out.png [--scale 4|3|2] [--tile 192]
Output is 4x then Lanczos-resized to the requested scale. RGBA alpha is upscaled with Lanczos separately."""
import sys, os, argparse, numpy as np, onnxruntime as ort
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
_sess=None
def sess():
    global _sess
    if _sess is None:
        o=ort.SessionOptions(); o.intra_op_num_threads=int(os.environ.get('ORT_THREADS','8'))
        _sess=ort.InferenceSession(os.path.join(HERE,'models','anime6b.onnx'),o,providers=['CPUExecutionProvider'])
    return _sess
def up4(rgb, tile=192, pad=12):
    a=np.asarray(rgb.convert('RGB'),dtype=np.float32)/255.0
    h,w,_=a.shape; out=np.zeros((h*4,w*4,3),np.float32); s=sess()
    for y in range(0,h,tile):
        for x in range(0,w,tile):
            y0,x0=max(0,y-pad),max(0,x-pad); y1,x1=min(h,y+tile+pad),min(w,x+tile+pad)
            t=a[y0:y1,x0:x1].transpose(2,0,1)[None]
            r=s.run(None,{'input':t})[0][0].transpose(1,2,0)
            ty1,tx1=min(h,y+tile),min(w,x+tile)
            out[y*4:ty1*4,x*4:tx1*4]=r[(y-y0)*4:(y-y0)*4+(ty1-y)*4,(x-x0)*4:(x-x0)*4+(tx1-x)*4]
    return Image.fromarray((np.clip(out,0,1)*255+0.5).astype(np.uint8))
def upscale(im, scale=4, tile=192):
    big=up4(im,tile)
    if im.mode=='RGBA':
        al=im.getchannel('A').resize(big.size,Image.LANCZOS); big=big.convert('RGBA'); big.putalpha(al)
    if scale!=4:
        big=big.resize((round(im.width*scale),round(im.height*scale)),Image.LANCZOS)
    return big
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('i'); p.add_argument('o'); p.add_argument('--scale',type=float,default=4); p.add_argument('--tile',type=int,default=192)
    a=p.parse_args(); im=Image.open(a.i); upscale(im,a.scale,a.tile).save(a.o)
