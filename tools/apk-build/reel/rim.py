"""Makes dark creatures visible on a dark wallpaper: lifts the darkest tones and draws a thin pale line around the body.
Also replaces the single faded step between two moods, where the body was hardly there.   python3 rim.py <in assets/anim> <out assets/anim>
Run it once on freshly packed reels: a second run would add a second line."""
import os,shutil,sys
import cv2,numpy as np
DARK=['pulse_spider','hex_spider','mech_spider','glitch','nox','web','m_pulse','m_hex','centi','volt']
FADED={'m_pulse':None,'m_hex':None,'ember':[127],'storm':[131]}                 # None: found by itself
# not beetle: it is made of several pieces side by side, the line would run across its shell
PAD=4;LINE=(232,226,206)                                                         # BGR
def body(c):
    """the solid parts, without threads of the web"""
    a=(c[...,3]>120).astype(np.uint8);a=cv2.copyMakeBorder(a,3,3,3,3,cv2.BORDER_CONSTANT);o=cv2.morphologyEx(a,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
    return (cv2.dilate(o,np.ones((3,3),np.uint8))&a)[3:-3,3:-3]
def light(c):
    c=cv2.copyMakeBorder(c,PAD,PAD,PAD,PAD,cv2.BORDER_CONSTANT);b=body(c)
    if b.sum()<60 or (c[...,:3].max(2)[b>0]<75).mean()<.12:return c
    f=c[...,:3].astype(np.float32);v=f.max(2,keepdims=True);up=255*(v/255)**.74;k=np.where(v>1,up/np.maximum(v,1),1);w=np.clip((150-v)/110,0,1)
    f=f*(1+(k-1)*w)+w*np.array([16,10,12],np.float32)                          # only the dark end moves
    line=np.clip(cv2.GaussianBlur(cv2.dilate(b*255,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))),(0,0),.7).astype(np.float32)/255,0,1)[...,None]*.88
    a=c[...,3:].astype(np.float32)/255;A=a+line*(1-a);f=(f*a+np.array(LINE,np.float32)*line*(1-a))/np.maximum(A,1e-3)
    return np.concatenate([f,A*255],2).clip(0,255).astype(np.uint8)
def solid(lib,sp,row):
    return sum(int((cv2.erode((lib[sp[z][1]][...,3]>200).astype(np.uint8),np.ones((5,5),np.uint8))).sum()) for z in row)
def run(src,dst,k):
    d=f'{dst}/{k}';shutil.rmtree(d,ignore_errors=True);shutil.copytree(f'{src}/{k}',d);T=[l.split() for l in open(d+'/reel') if l.strip()]
    sp=[t for t in T if t[0]=='s'];st=[t for t in T if t[0]=='f'];lib={}
    for t in sp:
        if t[1] not in lib:
            c=cv2.imread(f'{d}/{t[1]}',-1);lib[t[1]]=c if c.shape[2]==4 else np.dstack([c,np.full(c.shape[:2],255,np.uint8)])
    if k in FADED:
        bad=FADED[k];R=[[int(x) for x in s[3:]] for s in st]
        if bad is None:n=np.array([solid(lib,sp,r) for r in R]);bad=[i for i in range(len(n)) if n[i]<.35*np.median(n)]
        for i in bad:st[i]=list(st[i-1])
        print(k,'faded steps replaced',bad)
    if k in DARK:
        thread={t[1] for t in sp if len(t)>4};n=0
        for f,c in lib.items():
            if f in thread:continue
            o=light(c);n+=1;cv2.imwrite(f'{d}/{f}',o,[cv2.IMWRITE_WEBP_QUALITY,90])
        for t in T:
            if t[0]=='size':t[1],t[2]=str(int(t[1])+2*PAD),str(int(t[2])+2*PAD)
        for t in sp:
            if len(t)>4:t[2],t[3]=f'{float(t[2])+PAD:.1f}',f'{float(t[3])+PAD:.1f}'        # the thread keeps its size
        print(k,'pictures',n)
    open(d+'/reel','w').write('\n'.join(' '.join(t) for t in [t for t in T if t[0] not in 'sf']+sp+st)+'\n')
if __name__=='__main__':
    os.makedirs(sys.argv[2],exist_ok=True)
    for k in sorted(set(DARK)|set(FADED)):run(sys.argv[1],sys.argv[2],k)
