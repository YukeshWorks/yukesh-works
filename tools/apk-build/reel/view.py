import cv2,numpy as np,sys,os
def play(d,n=None):
    lib={};sp=[];st=[];
    for l in open(d+'/reel'):
        p=l.split()
        if p[0]=='size':w,h=int(p[1]),int(p[2])
        elif p[0]=='s':
            if p[1] not in lib:lib[p[1]]=cv2.imread(f'{d}/{p[1]}',-1);lib[p[1]]=lib[p[1]] if lib[p[1]].shape[2]==4 else np.dstack([lib[p[1]],np.full(lib[p[1]].shape[:2],255,np.uint8)])
            c=lib[p[1]];sp.append((c if len(p)<5 else cv2.resize(c,(max(1,round(float(p[4]))),max(1,round(float(p[5]))))),round(float(p[2])),round(float(p[3]))))
        elif p[0]=='f':st.append([int(x) for x in p[3:]])
    idx=range(len(st)) if n is None else np.linspace(0,len(st)-1,n).astype(int);bg=np.zeros((h,w,3),np.float32);bg[:]=(120,85,60);bg[h//2:]=(70,45,95)
    for i in idx:
        o=bg.copy()
        for z in st[i]:
            c,x,y=sp[z];c=c[:max(0,h-y),:max(0,w-x)];
            if not c.size:continue
            a=c[...,3:].astype(np.float32)/255;o[y:y+c.shape[0],x:x+c.shape[1]]=c[...,:3]*a+o[y:y+c.shape[0],x:x+c.shape[1]]*(1-a)
        yield o.astype(np.uint8)
if __name__=='__main__':
    n=int(sys.argv[1]);R=[]
    for d in sys.argv[2:]:
        r=[]
        for o in play(d,n):
            s=170/max(o.shape[:2]);o=cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_AREA);q=np.zeros((172,172,3),np.uint8);q[:o.shape[0],:o.shape[1]]=o;r.append(q)
        r=np.hstack(r);cv2.putText(r,os.path.basename(d),(3,166),0,.45,(255,255,255),1);R.append(r)
    cv2.imwrite('/home/claude/val/m.png',np.vstack(R))
