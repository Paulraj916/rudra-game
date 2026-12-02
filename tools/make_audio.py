"""Offline synthesis of RUDRA's score and SFX (all original, numpy only). Output OGG + M4A."""
import numpy as np, os, subprocess, wave
SR=44100; rng=np.random.default_rng(7)
OUT='/workspace/rudra-game/public/audio'; TMP='/workspace/rudra-game/work/audio'
def t(d): return np.arange(int(d*SR))/SR
def env(n,a=0.002,dcy=0.2,sus=0.0):
    x=np.arange(n)/SR; e=np.exp(-x/max(dcy,1e-4)); at=np.clip(x/a,0,1); return at*(e*(1-sus)+sus)
def lp(x,fc):
    # one-pole lowpass applied twice
    a=np.exp(-2*np.pi*fc/SR); y=np.zeros_like(x); s=0.0
    from scipy.signal import lfilter
    y=lfilter([1-a],[1,-a],x); return lfilter([1-a],[1,-a],y)
from scipy.signal import butter, sosfilt
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],btype='band',fs=SR,output='sos'),x)
def hp(x,f,o=2): return sosfilt(butter(o,f,btype='high',fs=SR,output='sos'),x)
def lowp(x,f,o=2): return sosfilt(butter(o,f,btype='low',fs=SR,output='sos'),x)
def noise(n): return rng.standard_normal(n)
def sat(x,k=1.5): return np.tanh(k*x)/np.tanh(k)
# ---------------- instruments
def dhol_bass(d=0.5,p=1.0):
    n=int(d*SR); x=t(d); f=55*p+75*p*np.exp(-x*28); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*env(n,0.001,0.22)+0.25*np.sin(2*ph)*env(n,0.001,0.08)
    s+=0.5*lowp(noise(n),900)*env(n,0.0005,0.012)
    return sat(s*1.2,1.4)
def dhol_tilli(d=0.18):
    n=int(d*SR); s=bp(noise(n),1800,6000)*env(n,0.0005,0.03)
    x=t(d); s+=0.4*np.sin(2*np.pi*(420+120*np.exp(-x*60))*x)*env(n,0.0005,0.05)
    return s*0.8
def tabla_na(d=0.5,f0=520):
    n=int(d*SR); x=t(d); s=np.zeros(n)
    for k,(m,dc) in enumerate([(1,0.35),(2.0,0.25),(3.0,0.16),(4.02,0.1),(5.1,0.06)]):
        s+=np.sin(2*np.pi*f0*m*x+k)*np.exp(-x/dc)/(k+1)
    s+=0.4*bp(noise(n),2000,7000)*env(n,0.0003,0.006)
    return s*0.5*np.clip(x/0.001,0,1)
def tabla_ge(d=0.6,f0=95):
    n=int(d*SR); x=t(d); f=f0*(1+0.35*(1-np.exp(-x*9)))  # pitch bend up (bayan meend)
    ph=2*np.pi*np.cumsum(f)/SR; return (np.sin(ph)+0.3*np.sin(2*ph))*env(n,0.002,0.25)*0.8
def tabla_ka(d=0.12):
    n=int(d*SR); return bp(noise(n),300,1400)*env(n,0.0005,0.02)*1.2
def drone(d,root=110.0,bright=1.0):
    x=t(d); s=np.zeros_like(x)
    for f,a in [(root,1.0),(root*1.5,0.6),(root*2,0.7),(root*0.5,0.5)]:
        for h in range(1,14):
            s+=a*np.sin(2*np.pi*f*h*x*(1+0.0007*np.sin(2*np.pi*0.13*x*h))+h)*(1/h**(1.25/bright))*(1+0.5*np.sin(2*np.pi*(0.2+0.05*h)*x))
    s/=np.abs(s).max(); return s
def reed(f,d,vib=5.5,bright=1.0):
    """shehnai-ish double-reed lead"""
    n=int(d*SR); x=t(d); fm=f*(1+0.012*np.sin(2*np.pi*vib*x)*np.clip(x/0.15,0,1))
    ph=2*np.pi*np.cumsum(fm)/SR; s=np.zeros(n)
    for h in range(1,16): s+=np.sin(h*ph)*(1/h)*(1.0 if h%2 else 0.7)
    s=bp(s,500,4500*bright); e=np.clip(x/0.03,0,1)*np.clip((d-x)/0.06,0,1)
    return sat(s*e*1.8,2.0)*0.5
def brass_hit(f,d=0.9):
    n=int(d*SR); x=t(d); s=np.zeros(n)
    for det in (0.995,1.0,1.006):
        ph=2*np.pi*f*det*x; s+=sum(np.sin(h*ph)/h for h in range(1,20))
    s1=lowp(s,600); s2=lowp(s,3100); s=s1+(s2-s1)*np.exp(-x*5); return sat(s*env(n,0.01,0.5)*0.6,2)
def sub_bass(f,d):
    n=int(d*SR); x=t(d); return np.sin(2*np.pi*f*x)*env(n,0.005,d*0.6)*0.9
def gong(d=4.0,f=70):
    n=int(d*SR); x=t(d); s=np.zeros(n)
    for m,a in [(1,1),(1.47,0.6),(2.09,0.5),(2.56,0.35),(3.2,0.3),(4.1,0.2)]:
        s+=a*np.sin(2*np.pi*f*m*x*(1-0.01*np.exp(-x)))*np.exp(-x/(d*0.35/m**0.4))
    return s*0.5*np.clip(x/0.003,0,1)
# Bhairav-ish scale (S r G m P d N) relative semitones
BHAIRAV=[0,1,4,5,7,8,11]
def note(root,deg,octv=0):
    o,dd=divmod(deg,7); return root*2**((BHAIRAV[dd]+12*(o+octv))/12)
def place(buf,s,at,g=1.0):
    i=int(at*SR)
    if i<0: s=s[-i:]; i=0
    j=min(len(buf),i+len(s))
    if i<len(buf) and j>i: buf[i:j]+=s[:j-i]*g
def reverb(x,mix=0.25,decay=1.8):
    n=int(decay*SR); ir=noise(n)*np.exp(-np.arange(n)/SR/(decay/5)); ir=lowp(ir,5000); ir/=np.sqrt((ir**2).sum())
    from scipy.signal import fftconvolve
    w=fftconvolve(x,ir)[:len(x)]; return x*(1-mix)+w*mix*2.2
def finish_loop(buf,tail_from):
    """wrap anything past loop length to the start so it loops seamlessly"""
    L=tail_from; out=buf[:L].copy(); extra=buf[L:]; out[:len(extra)]+=extra; return out
def master(x,lvl=0.89):
    x=x-np.mean(x); x=sat(x/np.abs(x).max()*1.3,1.2); return x/np.abs(x).max()*lvl
def write(name,x,loop=False):
    p=f'{TMP}/{name}.wav'; y=(np.clip(x,-1,1)*32767).astype(np.int16)
    if y.ndim==1: y=np.stack([y,y],1)
    with wave.open(p,'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-c:a','libvorbis','-q:a','4' if loop else '3',f'{OUT}/{name}.ogg'],check=True)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-c:a','aac','-b:a','128k' if loop else '96k',f'{OUT}/{name}.m4a'],check=True)
def stereo(x,w=0.0012):
    d=int(w*SR); r=np.concatenate([np.zeros(d),x[:-d]]); return np.stack([x*0.9+r*0.1,r*0.9+x*0.1],1)
# ---------------- music
def track(bpm,bars,root,pattern,lead=None,dens=1.0,boss=False,menu=False):
    beat=60/bpm; L=int(bars*4*beat*SR); buf=np.zeros(L+SR*5); dr=np.zeros_like(buf)
    D=drone(bars*4*beat+5,root,1.3 if boss else 1.0)*(0.20 if menu else 0.13); dr[:len(D)]+=D
    for bar in range(bars):
        b0=bar*4*beat
        for (pos,inst,g) in pattern(bar):
            at=b0+pos*beat
            s={'B':lambda:dhol_bass(0.5,1.0),'b':lambda:dhol_bass(0.4,1.25),'T':lambda:dhol_tilli(),'n':lambda:tabla_na(0.5,560),
               'N':lambda:tabla_na(0.6,470),'g':lambda:tabla_ge(),'k':lambda:tabla_ka()}[inst]()
            place(buf,s,at+rng.normal(0,0.003),g)
        if boss and bar%2==0:
            place(buf,brass_hit(root*0.5,1.2),b0,0.55); place(buf,sub_bass(root*0.25,beat*4),b0,0.6)
        if boss and bar%8==7: place(buf,gong(3.5,root*0.5),b0+2*beat,0.5)
        if not boss and not menu and bar%4==0: place(buf,sub_bass(root*0.5,beat*3),b0,0.5)
        if menu and bar%4==0: place(buf,gong(5,root*0.5),b0,0.35)
    ld=np.zeros_like(buf)
    if lead:
        for (at,deg,dur,octv) in lead:
            place(ld,reed(note(root*2,deg,octv),dur*beat+0.05),at*beat,0.33)
    mix=buf*0.8+reverb(ld,0.35,2.4)+reverb(dr,0.2,3.0)
    mix=finish_loop(mix,L); return master(mix)
def pat_chapter(bar):
    p=[(0,'B',1),(0.75,'b',0.6),(1.5,'B',0.8),(2,'B',1),(2.75,'b',0.6),(3.5,'B',0.7)]
    p+=[(i*0.5,'T',0.55 if i%2 else 0.35) for i in range(8)]
    p+=[(1,'n',0.5),(3,'n',0.5),(2.25,'k',0.6),(3.75,'N',0.4)]
    if bar%4==3: p+=[(3.25,'b',0.7),(3.5,'b',0.8),(3.75,'b',0.9)]+[(3+i*0.125,'T',0.5) for i in range(8)]
    return p
def pat_boss(bar):
    p=[(i*0.5,'B',1 if i%2==0 else 0.7) for i in range(8)]+[(i*0.25,'T',0.5 if i%2 else 0.25) for i in range(16)]
    p+=[(1,'N',0.6),(3,'N',0.6),(1.75,'n',0.5),(3.75,'n',0.5),(0,'g',0.5),(2,'g',0.5)]
    if bar%2==1: p+=[(3.5,'b',0.9),(3.75,'b',1)]
    return p
def pat_menu(bar):
    p=[(0,'g',0.7),(1.5,'g',0.45),(2,'n',0.35),(3,'N',0.3),(3.5,'k',0.4)]
    if bar%2: p+=[(2.5,'n',0.3),(2.75,'n',0.25)]
    return p
def phrase(bars,seed,density=0.6,base=0):
    r=np.random.default_rng(seed); out=[]; deg=base; at=0.0
    motif=[0,1,2,1,0,-1,0,2,3,4,3,2,1,0]
    i=0
    while at<bars*4-1:
        dur=r.choice([0.5,0.5,1,1,1.5,2]) if r.random()<density else 2
        deg=base+motif[i%len(motif)]+(r.integers(-1,2) if i%5==4 else 0); i+=1
        out.append((at,int(deg),float(dur),0)); at+=dur+(0 if r.random()<0.8 else 0.5)
    return out
def make_music():
    write('music_menu',stereo(track(78,16,98.0,pat_menu,phrase(16,3,0.4,0),menu=True)),True)
    lead=[(16*4+x[0],)+x[1:] for x in phrase(16,11,0.8,2)]  # lead enters in second half
    write('music_chapter',stereo(track(132,32,110.0,pat_chapter,lead)),True)
    write('music_boss',stereo(track(152,32,98.0,pat_boss,phrase(32,21,0.9,4),boss=True)),True)
    # stings
    for name,deg,seq in [('sting_victory',0,[0,2,4,7]),('sting_gameover',0,[4,2,1,0])]:
        buf=np.zeros(SR*6)
        for i,dg in enumerate(seq): place(buf,reed(note(196 if 'vic' in name else 147,dg),0.9 if i<3 else 2.4),i*0.45,0.5)
        place(buf,gong(5,65),0,0.6); place(buf,dhol_bass(0.6),0,1); place(buf,dhol_bass(0.6),1.35,1)
        write(name,stereo(master(reverb(buf,0.3,2.5))))
# ---------------- sfx
def sfx(name,x,g=0.9): write(name,stereo(master(x,g)))
def whoosh(d=0.28,f0=600,f1=3800,g=1):
    n=int(d*SR); x=t(d); s=noise(n); fc=f0+(f1-f0)*np.sin(np.pi*x/d)
    out=np.zeros(n); chunk=512
    for i in range(0,n,chunk):
        c=s[i:i+chunk]; f=float(fc[min(i,n-1)]); out[i:i+chunk]=bp(c,max(80,f*0.5),min(SR/2-100,f*1.5),1)
    return out*np.sin(np.pi*x/d)**1.5*g
def make_sfx():
    sfx('slash1',whoosh(0.22,900,5000)+0.3*hp(noise(int(0.22*SR)),6000)*env(int(0.22*SR),0.05,0.05))
    sfx('slash2',whoosh(0.3,700,4200))
    sfx('slash3',whoosh(0.4,400,3000)+0.5*whoosh(0.4,1200,6000))
    def flesh(d=0.35,f=90):
        n=int(d*SR); x=t(d); s=np.sin(2*np.pi*(f+60*np.exp(-x*40))*x)*env(n,0.001,0.09)
        s+=0.7*lowp(noise(n),1500)*env(n,0.001,0.05)+0.3*bp(noise(n),300,2500)*env(n,0.01,0.12)  # wet
        return sat(s*1.6,2)
    sfx('hit1',flesh(0.3,95)); sfx('hit2',flesh(0.35,75)); sfx('hit3',flesh(0.45,60)+0.5*dhol_bass(0.45,0.7)[:int(0.45*SR)])
    def crack():
        d=0.45; n=int(d*SR); s=np.zeros(n)
        for k in range(9):
            i=int((0.005+k*0.012+rng.random()*0.01)*SR); m=int(0.01*SR)
            s[i:i+m]+=hp(noise(m),1500)*np.exp(-np.arange(m)/SR/0.002)*(1-k/10)
        return s*1.4+flesh(d,70)*0.6
    sfx('bone',crack())
    def gun(d=0.7,big=1.0):
        n=int(d*SR); x=t(d); s=noise(n)*env(n,0.0003,0.03*big); s=lowp(s,7000)
        s+=1.3*np.sin(2*np.pi*(60+120*np.exp(-x*50))*x)*env(n,0.0005,0.12*big)
        s+=0.4*lowp(noise(n),800)*env(n,0.001,0.25*big)
        return sat(s*2,2.5)
    sfx('gun',gun()); sfx('rifle',gun(0.9,1.5)); sfx('revolver',gun(0.8,1.25))
    def boom(d=2.2):
        n=int(d*SR); x=t(d); s=lowp(noise(n),2500)*env(n,0.002,0.35)+lowp(noise(n),200)*env(n,0.01,0.9)*2
        s+=np.sin(2*np.pi*(40+40*np.exp(-x*6))*x)*env(n,0.002,0.7)*1.2
        return sat(s,2)
    sfx('explosion',boom())
    def grunt(f0=120,d=0.35,vowel='a',seed=0):
        n=int(d*SR); x=t(d); f=f0*(1.15-0.35*x/d)*(1+0.02*np.sin(2*np.pi*7*x)); ph=2*np.pi*np.cumsum(f)/SR
        src=sum(np.sin(h*ph)/h for h in range(1,40))+0.25*noise(n)
        F={'a':[(750,90),(1150,110),(2600,160)],'u':[(400,80),(900,100),(2400,150)],'e':[(500,80),(1700,100),(2500,150)]}[vowel]
        s=sum(bp(src,fc-bw,fc+bw,2)*g for (fc,bw),g in zip(F,[1,0.6,0.3]))
        e=np.clip(x/0.02,0,1)*np.clip((d-x)/(d*0.6),0,1)**1.2
        return sat(s*e*3,2.5)
    sfx('grunt_hero',grunt(105,0.3,'u'),0.8); sfx('grunt_hero2',grunt(95,0.42,'a'),0.8)
    sfx('grunt_enemy',grunt(140,0.32,'a'),0.8); sfx('grunt_enemy2',grunt(125,0.4,'e'),0.8)
    sfx('scream',grunt(190,0.7,'a'),0.8); sfx('roar',grunt(80,1.1,'a')+0.4*grunt(60,1.1,'u'),0.9)
    def chime(freqs,d=0.5):
        b=np.zeros(int((d+0.1*len(freqs))*SR))
        for i,f in enumerate(freqs):
            n=int(d*SR); x=t(d); s=(np.sin(2*np.pi*f*x)+0.4*np.sin(2*np.pi*f*2.01*x))*env(n,0.002,0.18); place(b,s,i*0.06)
        return b
    sfx('pickup',chime([880,1175,1568]),0.7); sfx('pickup_hp',chime([660,880,1320]),0.7)
    sfx('ui_move',tabla_na(0.15,900),0.5); sfx('ui_ok',np.concatenate([tabla_na(0.1,700)[:int(0.08*SR)],tabla_na(0.4,1050)]),0.6)
    sfx('ui_back',tabla_ge(0.3,120),0.6)
    sfx('jump',whoosh(0.18,300,1500)*0.6,0.5); sfx('land',dhol_bass(0.25,1.6)*0.5+0.3*lowp(noise(int(0.25*SR)),600)*env(int(0.25*SR),0.001,0.04),0.6)
    sfx('roll',whoosh(0.35,200,900),0.6)
    def chain():
        d=0.5; b=np.zeros(int(d*SR))
        for k in range(10): place(b,bp(noise(int(0.03*SR)),2500,9000)*env(int(0.03*SR),0.0005,0.008),k*0.035+rng.random()*0.01,0.8)
        return b+whoosh(d,400,2000)*0.7
    sfx('chain',chain())
    def whip():
        d=0.45; n=int(d*SR); s=whoosh(d,500,4000)*0.6; i=int(0.3*SR); m=int(0.03*SR)
        s[i:i+m]+=hp(noise(m),2000)*np.exp(-np.arange(m)/SR/0.004)*3; return s
    sfx('whip',whip())
    def chainsaw(d=1.4):
        x=t(d); f=55+25*np.sin(2*np.pi*3*x)+40*np.clip(x/0.3,0,1); ph=2*np.pi*np.cumsum(f)/SR
        s=((ph/(2*np.pi))%1*2-1); s=s+0.3*bp(noise(len(x)),1000,4000); s=lowp(sat(s*2,3),3500)
        return s*np.clip(x/0.05,0,1)*np.clip((d-x)/0.2,0,1)
    sfx('chainsaw',chainsaw(),0.7)
    def fire(d=1.2):
        n=int(d*SR); s=lowp(noise(n),1200)*(0.6+0.4*np.sin(np.pi*t(d)/d))
        for k in range(25): place(s,hp(noise(200),2000)*0.5,rng.random()*d)
        return s*np.sin(np.pi*t(d)/d)
    sfx('fire',fire())
    sfx('rage',grunt(85,1.0,'a')+boom(1.0)[:SR]*0.6,0.95)
    sfx('finisher',crack()[:int(0.45*SR)]*1.0+np.concatenate([np.zeros(int(0.05*SR)),flesh(0.5,55)])[:int(0.45*SR)])
    sfx('blade_clang',(lambda d:sum(np.sin(2*np.pi*f*t(d))*np.exp(-t(d)/dc) for f,dc in [(1800,0.25),(2650,0.18),(4100,0.12),(5300,0.08)]))(0.6)*0.5+hp(noise(int(0.6*SR)),3000)*env(int(0.6*SR),0.0005,0.01),0.7)
    sfx('heartbeat',np.concatenate([dhol_bass(0.25,0.7),np.zeros(int(0.05*SR)),dhol_bass(0.35,0.65)]),0.6)
    sfx('throw',whoosh(0.4,200,1200),0.7)
    sfx('empty',tabla_ka(0.08)*0.6,0.4)
def make_grab_sfx():
    # body slam: low dhol thump + dirt crunch + short bone crack; grab: cloth/flesh clinch
    d=0.7; n=int(d*SR); x=t(d)
    thump=1.4*np.sin(2*np.pi*(48+90*np.exp(-x*30))*x)*env(n,0.0008,0.18)+0.9*dhol_bass(d,0.55)[:n]
    dirt=0.8*lowp(noise(n),2200)*env(n,0.001,0.09)+0.35*bp(noise(n),2000,7000)*env(n,0.004,0.05)
    crack=np.zeros(n)
    for k in range(5):
        i=int((0.012+k*0.011)*SR); m=int(0.008*SR); crack[i:i+m]+=hp(noise(m),1800)*np.exp(-np.arange(m)/SR/0.002)*(1-k/6)
    sfx('slam',sat(thump+dirt+0.8*crack,1.8),0.95)
    d=0.3; n=int(d*SR)
    sfx('grab',sat(0.9*bp(noise(n),250,1800)*env(n,0.004,0.07)+0.6*np.sin(2*np.pi*90*t(d))*env(n,0.002,0.06),1.5),0.7)
if __name__=='__main__':
    import sys
    if 'grab' in sys.argv[1:]: make_grab_sfx(); print('done'); sys.exit(0)
    if 'music' not in sys.argv[1:]: make_sfx(); make_grab_sfx()
    make_music(); print('done')
