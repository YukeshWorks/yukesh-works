"""Records the always-on display's own scenes on a clear background, in a square window, 12 pictures a second."""
from playwright.sync_api import sync_playwright
import sys,base64,numpy as np,cv2,time,json
N=440;D=1.6;FPS=12
# scene: (size %, seconds to skip, seconds to keep, extra settings)
SC={'ghost':(210,2,40,{}),'heart':(170,2,30,{}),'jelly':(92,2,60,{}),'box':(98,2,45,{}),'camp':(92,2,60,{}),'smk':(200,2,60,{}),'smk2':(200,2,60,{}),'ramen':(175,2,40,{}),'roof':(140,2,40,{}),'smith':(190,2,40,{}),
 'nox':(100,55,60,{'spSize':90}),'pulse':(100,55,60,{'spSize':115}),'hex':(100,55,60,{'spSize':115}),'mechspider':(100,55,60,{'spSize':115}),'glitch':(100,55,60,{'spSize':115}),'web':(110,2,60,{}),
 'lumen':(150,2,40,{}),'volt':(110,2,40,{}),'beetle':(150,2,40,{}),'centi':(150,2,40,{}),'mech_wire':(115,2,40,{}),'paws':(120,4,30,{}),'ronin':(120,1,40,{}),'valka':(100,1,60,{}),'ember':(125,1,60,{}),'storm':(125,1,60,{}),'mecha':(150,1,40,{}),'yumi':(120,1,60,{}),
 'm_pulse':(118,1,60,{}),'m_hex':(118,1,60,{}),'w_spider':(135,1,20,{}),'w_signal':(180,1,20,{}),'w_sweeper':(180,1,20,{}),'w_battery_eye':(180,1,20,{}),'w_motion_eye':(180,1,20,{}),'w_motion_rack':(170,1,20,{}),'w_motion_relay':(170,1,20,{}),'w_motion_archive':(170,1,20,{}),'w_motion_buds':(170,1,20,{})}
ks=sys.argv[1:] or list(SC)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for k in ks:
        sz,skip,keep,ex=SC[k];sc='smk' if k=='smk2' else k;t0=time.time()
        c=b.new_context(viewport={'width':N,'height':N},device_scale_factor=D,service_workers='block');g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)))
        S=dict(scene=sc,nl='off',night=False,pos='c',nestAt='br',bright=100,intro=False,size=sz,notchY=6,**ex)
        g.add_init_script("if(!localStorage.pdaod)localStorage.setItem('pdaod',%s)"%json.dumps(json.dumps(S)));g.add_init_script("{const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return G.call(this,t,o?{...o,alpha:true}:o)}}");
        def ed(route):
            t=open('/home/claude/yukesh-works/public/aod/index.html').read();n=t.count('spinneret(),.4')+t.count('spinneret(),.35')+t.count('spinneret(),.3')
            t=re.sub(r'spinneret\(\),\.\d+','spinneret(),1.6',t)
            if sc=='web':
                for a,b in (('const sw=Math.sin(t*Math.PI*2/6+ri)*.01;','const sw=0;'),('rgba(190,230,255,.22)','rgba(215,240,255,.62)'),('rgba(190,230,255,${.16+.1*Math.sin(t*Math.PI*2/4+f*9)**2})','rgba(215,240,255,.5)'),('if(tw>.7)dot','if(tw>9)dot'),('SZ()*.085*(S.spSize','SZ()*.135*(S.spSize'),('(st.sleepy?.25:.55)*dt','1.5*dt'),('rnd(3,8)','rnd(.3,1.4)'),('wait:rnd(1,4)','wait:.5')):
                    assert a in t,a;t=t.replace(a,b)
            route.fulfill(body=t,content_type='text/html')
        import re;g.route('**/aod/index.html*',ed);g.goto('http://localhost:8123/aod/index.html');g.wait_for_timeout(1500)
        g.evaluate("""()=>{window.requestAnimationFrame=()=>0;running=true;shift.x=shift.y=0;st.level=.85;st.charging=false;st.full=false;st.night=false;st.sleepy=0;
          window._RS=(n,dt)=>{for(let i=0;i<n;i++){st.t+=dt;st.night=false;st.away=0;st.sleepy=0;st.level=.85;lastSeen=Date.now();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.setTransform(DPR,0,0,DPR,0,0);regOff={x:0,y:0};
            const sc=scene[S.scene];if(sc!==drawn){drawn=sc;sc.init()}curSc=sc;sc.draw(dt,st.t);st.tap=null}};
          window._SH=()=>ctx.canvas.toDataURL('image/png')}""")
        g.evaluate("setScene(S.scene)");g.wait_for_timeout(1500 if sc not in('ember','storm','ronin','valka','yumi') else 4000)
        if k=='smk2': g.evaluate("S.look={...S.look,smk:'B'}")
        g.evaluate("n=>_RS(n,1/36)",36);g.wait_for_timeout(1500);g.evaluate("n=>_RS(n,1/36)",skip*36);F=None
        for i in range(keep*FPS):
            g.evaluate("_RS(3,1/36)");im=cv2.imdecode(np.frombuffer(base64.b64decode(g.evaluate("_SH()").split(',')[1]),np.uint8),cv2.IMREAD_UNCHANGED);F=np.empty((keep*FPS,)+im.shape,np.uint8) if F is None else F;F[i]=im
        np.savez_compressed(f'/home/claude/reel/raw/{k}.tmp.npz',F=F);import os;os.rename(f'/home/claude/reel/raw/{k}.tmp.npz',f'/home/claude/reel/raw/{k}.npz');print(k,F.shape,round(time.time()-t0),er[:2],flush=True)
        W=np.full((2*220,8*220,3),(120,85,60),np.uint8)
        for j,i in enumerate(np.linspace(0,len(F)-1,16).astype(int)):
            f=cv2.resize(F[i],(218,218),interpolation=cv2.INTER_AREA).astype(np.float32);a=f[...,3:]/255;y,x=j//8*220,j%8*220;W[y:y+218,x:x+218]=f[...,:3]*a+W[y:y+218,x:x+218]*(1-a)
        cv2.imwrite(f'/home/claude/reel/raw/{k}.jpg',W);c.close()
