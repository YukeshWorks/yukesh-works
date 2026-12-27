"""Turns a recorded scene into a reel: one still layer, moving pieces stored once, and the order they are shown in."""
import cv2,numpy as np,os,sys,json,shutil,math
R='/home/claude/reel/';BUD=3.6e6;STEPS=170
def load(k):
    p=R+f'raw/{k}'
    return np.load(p+'.npy',mmap_mode='r') if os.path.exists(p+'.npy') else np.load(p+'.npz')['F']
def small(F):
    o=[]
    for f in F:
        q=f.astype(np.float32);q[...,:3]*=q[...,3:]/255;o.append(cv2.resize(q,(66,66),interpolation=cv2.INTER_AREA))
    return np.stack(o).astype(np.int16)
def boxes(m,maxn=4,gap=9):
    """groups of moving pixels, joined when they are near each other"""
    q=cv2.dilate(cv2.resize(m,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA).__gt__(0).astype(np.uint8),np.ones((gap,gap),np.uint8))
    n,l,s,_=cv2.connectedComponentsWithStats(q,connectivity=8);o=[]
    for i in range(1,n):
        ys,xs=np.where((l==i));y0,y1,x0,x1=ys.min()*4,ys.max()*4+4,xs.min()*4,xs.max()*4+4;w=m[y0:y1,x0:x1]
        lm=cv2.resize((l[y0//4:y1//4,x0//4:x1//4]==i).astype(np.uint8),(w.shape[1],w.shape[0]),interpolation=cv2.INTER_NEAREST) if w.size else w
        z=w*lm
        if z.sum()<14:continue
        yy,xx=np.where(z);o.append([x0+xx.min(),y0+yy.min(),x0+xx.max()+1,y0+yy.max()+1])
    A=lambda b:(b[2]-b[0])*(b[3]-b[1]);U=lambda a,b:[min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])]
    while len(o)>1:                                   # join while it is needed or costs nothing
        best=min(((A(U(o[i],o[j]))-A(o[i])-A(o[j]),i,j) for i in range(len(o)) for j in range(i)),key=lambda t:t[0])
        if len(o)<=maxn and best[0]>0:break
        u=U(o[best[1]],o[best[2]]);o=[b for t,b in enumerate(o) if t not in best[1:]]+[u]
    return o
LOW={'camp':40,'smith':34,'ramen':30,'roof':16,'heart':34,'jelly':26,'m_pulse':30,'m_hex':26,'yumi':30}
def clean(k,F):
    """cuts the faint glow that would show as a box, fills eyes and other holes that are black on the black screen"""
    lo=LOW.get(k,12);lut=np.clip((np.arange(256)-lo)*255./(255-lo),0,255).astype(np.uint8);F=np.array(F)
    for f in F:
        a=f[...,3]=lut[f[...,3]]
        if k=='yumi':
            m=(a>110).astype(np.uint8);z=cv2.copyMakeBorder(m,1,1,1,1,cv2.BORDER_CONSTANT);cv2.floodFill(z,None,(0,0),2);h=(z[1:-1,1:-1]==0);h&=cv2.dilate(m,np.ones((3,3),np.uint8))>-1
            c=f[...,:3].astype(np.float32)*(a[...,None]/255.);f[h,:3]=c[h];f[h,3]=255
    return F
def split(F,tol=20,maxn=4,still=True):
    """still layer and, per picture, the pieces that differ from it"""
    L=len(F);S=np.stack([F[i] for i in np.linspace(0,L-1,min(L,41)).astype(int)]);med=np.median(S,axis=0).astype(np.uint8)
    P=lambda f:(f[...,:3].astype(np.int16)*(f[...,3:].astype(np.int16)+1)>>8)
    mp=P(med);bad=np.zeros(med.shape[:2],np.uint16)
    for f in S:
        d=np.maximum(np.abs(P(f)-mp).max(2),np.abs(f[...,3].astype(np.int16)-med[...,3]));bad+=((d>tol)&(f[...,3]<215)).astype(np.uint16)
    keep=(bad<=max(1,len(S)*.05))&(med[...,3]>8);keep=cv2.morphologyEx(keep.astype(np.uint8),cv2.MORPH_OPEN,np.ones((1,1),np.uint8))
    n,l,s,_=cv2.connectedComponentsWithStats(cv2.dilate(keep,np.ones((5,5),np.uint8)));
    for i in range(1,n):
        if s[i][4]<500:keep[l==i]=0
    if not still:keep[:]=0
    st=med.copy();st[keep==0]=0;sp=P(st);out=[]
    for i in range(L):
        f=F[i];d=np.maximum(np.abs(P(f)-sp).max(2),np.abs(f[...,3].astype(np.int16)-st[...,3]));m=((d>tol)&(f[...,3]>14)).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
        ps=[]
        for b in boxes(m,maxn):
            x0,y0,x1,y1=max(0,b[0]-3),max(0,b[1]-3),min(f.shape[1],b[2]+3),min(f.shape[0],b[3]+3);c=f[y0:y1,x0:x1].copy();mm=cv2.dilate(m[y0:y1,x0:x1],np.ones((9,9),np.uint8));c[mm==0]=0;ps.append((x0,y0,c))
        out.append(ps)
    return st,out
HANG=('m_pulse','m_hex','w_spider')
def hang(k,lib,steps):
    """a web behind the spider; the mood spiders also hang from it on a thread and go slowly down and up"""
    w=cv2.imread(R+'web.png',-1);n=len(steps)
    X0=min(r[1] for s in steps for r in s);X1=max(r[1]+lib[r[0]].shape[1] for s in steps for r in s);Y0=min(r[2] for s in steps for r in s);Y1=max(r[2]+lib[r[0]].shape[0] for s in steps for r in s)
    W=int((X1-X0)*(1.25 if k in HANG else 1.05));wb=cv2.resize(w,(W,int(W*w.shape[0]/w.shape[1])),interpolation=cv2.INTER_AREA);lib.append(wb);wi=len(lib)-1;cx=(X0+X1)//2
    if k not in HANG:
        for s in steps:s.insert(0,(wi,cx-W//2,(Y0+Y1)//2-wb.shape[0]//2))
        return
    th=np.zeros((24,4,4),np.uint8);th[:,1:3]=(235,240,235,190);lib.append(th);ti=len(lib)-1;D=int((Y1-Y0)*.42);top=Y0-int((Y1-Y0)*.30)
    for i,s in enumerate(steps):
        dy=round(D*(.5-.5*math.cos(2*math.pi*i/n)));mv=[(r[0],r[1],r[2]+dy) for r in s];big=max(mv,key=lambda r:lib[r[0]].size) if mv else (0,0,Y0+dy);head=max(top+6,big[2]+(3 if k=='w_spider' else 10))
        s[:]=[(wi,cx-W//2,top)]+([] if k=='w_spider' and False else [(ti,cx-2,top,4,head-top)])+mv
def build(k,out,i0,n,ms=83,extra=None,sil=1.0,tol=20,every=1,F=None,maxn=4):
    F=load(k) if F is None else F;F=clean(k,F[i0] if isinstance(i0,np.ndarray) else F[i0:i0+n*every:every]);st,fr=split(F,tol,maxn,k not in HANG)
    if sil!=1:st=st.copy();st[...,3]=np.clip(st[...,3].astype(np.float32)*sil,0,255).astype(np.uint8)
    lib=[];steps=[]
    def add(c,x,y):
        for i,q in enumerate(lib):
            if q.shape==c.shape and np.abs(q.astype(np.int16)-c).mean()<1.6:return i
        lib.append(c);return len(lib)-1
    ys,xs=np.where(st[...,3]>6);base=None
    if len(ys):x0,y0,x1,y1=xs.min(),ys.min(),xs.max()+1,ys.max()+1;base=(add(st[y0:y1,x0:x1],x0,y0),x0,y0)
    for ps in fr:
        row=[base] if base else []
        for x,y,c in ps:row.append((add(c,x,y),x,y))
        steps.append(row)
    if k in HANG or k=='mech_wire':hang(k,lib,steps)
    X0=min(r[1] for s in steps for r in s);Y0=min(r[2] for s in steps for r in s);X1=max(r[1]+(r[3] if len(r)>3 else lib[r[0]].shape[1]) for s in steps for r in s);Y1=max(r[2]+(r[4] if len(r)>4 else lib[r[0]].shape[0]) for s in steps for r in s)
    area=sum(q.shape[0]*q.shape[1] for q in lib);w,h=X1-X0,Y1-Y0;z=min(1,math.sqrt(BUD/area));z=min(z,520/max(w,h))
    shutil.rmtree(out,ignore_errors=True);os.makedirs(out);T=[f'ms {ms*every}',f'size {round(w*z)} {round(h*z)}'];kb=0
    for i,q in enumerate(lib):
        c=q.astype(np.float32)
        if z<1 or True:pass
        c=c.copy();c[...,:3]*=c[...,3:]/255;big=c;c=cv2.resize(c,(max(1,round(q.shape[1]*z)),max(1,round(q.shape[0]*z))),interpolation=cv2.INTER_AREA if z<1 else cv2.INTER_LINEAR);
        if min(c.shape[:2])>5:c=np.clip(c+(c-cv2.GaussianBlur(c,(0,0),.9))*.55,0,255);c[...,:3]=np.minimum(c[...,:3],c[...,3:])      # crisp edges at the size it is shown
        a=np.maximum(c[...,3:],.01);c[...,:3]=np.clip(c[...,:3]*255/a,0,255)
        cv2.imwrite(f'{out}/{i:03d}.webp',c.clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86]);kb+=os.path.getsize(f'{out}/{i:03d}.webp')
    sp={}
    def spot(r):
        l=f's {r[0]:03d}.webp {(r[1]-X0)*z:.1f} {(r[2]-Y0)*z:.1f}'+(f' {r[3]*z:.1f} {r[4]*z:.1f}' if len(r)>4 else '')
        if l not in sp:sp[l]=len(sp)
        return sp[l]
    rows=['f 0 0 '+' '.join(str(spot(r)) for r in s) for s in steps];open(out+'/reel','w').write('\n'.join(T+list(sp)+rows)+'\n')
    return dict(k=k,stage=(round(w*z),round(h*z)),pics=len(lib),steps=len(steps),tiny=sum((lambda a:a+200 if a<=16384 else 300)(4*q.shape[0]*q.shape[1]*z*z) for q in lib)//1000,mp=round(area*z*z/1e6,2),kb=kb//1024,layers=max(map(len,steps)))
def loops(k,lo,hi,every=1,F=None):
    """starts and lengths where the last picture runs into the first, and a lot happens in between"""
    s=small(load(k) if F is None else F)[::every].astype(np.float32);N=len(s);mo=np.abs(np.diff(s,axis=0)).mean((1,2,3));q=s.reshape(N,66,66,4)[...,3].reshape(N,-1);q2=np.concatenate([[0],np.cumsum((q**2).sum(1))]);c=np.concatenate([np.zeros((1,q.shape[1])),np.cumsum(q,0,dtype=np.float64)]);o=[]
    lim=4*mo.mean()+.6;lim=max(lim,min(np.abs(s[L:]-s[:-L]).mean((1,2,3)).min() for L in range(lo,min(hi,N-1),4))*1.6)
    for L in range(lo,min(hi,N-1),2):
        d=np.abs(s[L:]-s[:-L]).mean((1,2,3))
        for i in range(0,len(d)):
            if d[i]>lim:continue
            var=(q2[i+L]-q2[i])/L-(((c[i+L]-c[i])/L)**2).sum();o.append([d[i]/(mo.mean()+.05),var,i,L,round(float(d[i]),2)])
    if not o:return None
    v=max(x[1] for x in o);o=sorted([(x[0]*(1.6 if k in ('ember','storm','valka') else .9)-1.1*min(1,x[1]/(v+1e-6)/.7)-.3*x[3]/hi,*x[2:]) for x in o if x[1]>.4*v]);return o[:3],round(float(mo.mean()),2)
def bat(F,total=150):
    """hang, wake, fly, come back and hang: the long middle of the flight is left out where two pictures match"""
    s=small(F).astype(np.float32);a=s[...,3]-np.percentile(s[...,3],10,axis=0);N=len(s)
    top=a[:,2:30,22:44].sum((1,2));low=a.sum((1,2))-top;h=(top>.6*np.percentile(top,95))&(low<.25*np.percentile(top,95));h=np.array([h[max(0,i-3):i+4].mean()>.6 for i in range(N)])
    runs=[];i=0
    while i<N:
        j=i
        while j<N and h[j]==h[i]:j+=1
        runs.append((bool(h[i]),i,j));i=j
    print('runs',[(int(x),y,z-y) for x,y,z in runs]);best=None
    for q,(x,u,v) in enumerate(runs):
        if x or v-u<30 or q==0 or q==len(runs)-1:continue
        pre,post=min(22,runs[q-1][2]-runs[q-1][1]),min(16,runs[q+1][2]-runs[q+1][1])
        if v-u<=total-pre-post:
            c=(0,u-pre,v,v,v+post)
        else:
            c=min(((float(np.abs(s[m]-s[p]).mean()),u-pre,m,p+1,v+post) for m in range(u+25,v-30) for p in range(m+2,v-20) if (m-u)+(v-p)<=total-pre-post and (m-u)+(v-p)>70),default=None)
        if c and (best is None or c[0]<best[0]):best=c
    print('cut',best);return np.concatenate([np.arange(best[1],best[2]+1),np.arange(best[3],best[4])])
SP=('pulse','hex','mechspider','glitch','nox')
def auto(k,out,want=365,his=(165,140,116,96,78,62,50),lo=.72,**kw):
    if k in('ember','storm'):his=(200,170,140);want=330
    if k=='valka':his=(76,64,54);lo=.8
    F=load(k)
    if k in('ember','storm'):
        ix=bat(F);b=build(k,out,ix,len(ix),F=F,**kw);b=b if b['tiny']<330 else build(k,out,ix,len(ix),F=F,maxn=2,**kw);b['from']=(int(ix[0]),int(ix[-1]));return b
    for hi in his:
        r=loops(k,int(hi*lo),hi,F=F)
        if r is None:continue
        l=r[0];b=build(k,out,l[0][1],l[0][2],sil=2.6 if k in SP else 1,F=F,**kw)
        for mx in (2,1):
            if b['tiny']>330:b=build(k,out,l[0][1],l[0][2],sil=2.6 if k in SP else 1,F=F,maxn=mx,**kw)
        b['from'],b['jump']=l[0][1],l[0][3]
        if max(b['stage'])>=want or b['mp']<3.3:break
    return b
if __name__=='__main__':
    import time
    for a in sys.argv[1:]:
        while not os.path.exists(R+f'raw/{a}.npz'):time.sleep(3)
        print({q:(float(v) if isinstance(v,np.floating) else v) for q,v in auto(a,f'/tmp/reel/{a}').items()},flush=True)
