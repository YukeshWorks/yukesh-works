import subprocess as S,time,os,json,re
os.makedirs('shots',exist_ok=True);L=open('shots/log.txt','w')
def log(*a): print(*a,flush=True);print(*a,file=L,flush=True)
def adb(c,t=90):
    try:return S.run('adb '+c,shell=True,capture_output=True,text=True,timeout=t).stdout
    except Exception as e:return 'ERR '+str(e)
sh=lambda c:adb('shell '+c)
def shot(n): S.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
def rec(n,sec=8): sh(f'screenrecord --time-limit {sec} --bit-rate 12000000 /sdcard/{n}.mp4');adb(f'pull /sdcard/{n}.mp4 shots/{n}.mp4')
def draft(**k):
    j=json.dumps(k,separators=(',',':')).replace('"','&quot;')
    open('p.xml','w').write(f"<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n<string name=\"draft\">{j}</string>\n</map>\n")
    sh('am force-stop app.pulsedeck');d='/data/data/app.pulsedeck/shared_prefs';u=sh('stat -c %u /data/data/app.pulsedeck').strip()
    sh(f'mkdir -p {d}');adb(f'push p.xml {d}/anim_widgets.xml');sh(f'chown -R {u}:{u} {d}');sh(f'restorecon -R {d}')
def T(x,y,w=2): sh(f'input tap {x} {y}');time.sleep(w)

adb('root');time.sleep(4);adb('wait-for-device');sh('settings put global hide_error_dialogs 1');time.sleep(30);sh('logcat -c')
def find(t):
    sh('uiautomator dump /sdcard/u.xml');x=sh('cat /sdcard/u.xml')
    m=re.search(r'<node [^>]*text="'+t+r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x)
    return m and ((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2)
H='com.google.android.apps.nexuslauncher'
def measure(n):
    sh('dumpsys gfxinfo '+H+' reset');t=time.time();time.sleep(10);g=sh('dumpsys gfxinfo '+H);d=time.time()-t
    log(n,round(d,1),'s',re.findall(r'(Total frames rendered: \d+|Janky frames: [^\n]+|50th percentile: \w+|90th percentile: \w+)',g)[:4])
def burst(n,k=26):
    os.makedirs('shots/'+n,exist_ok=True)
    S.run(['adb','shell','mkdir -p /sdcard/b; for i in `seq 1 %d`; do screencap -p /sdcard/b/$i.png; done'%k],timeout=200)
    log('burst',n,adb('pull /sdcard/b shots/'+n,120).strip()[-90:]);sh('rm -r /sdcard/b')

def oversize(when):
    x=sh('logcat -d -v threadtime');ps={l.split()[1]:l.split()[-1] for l in sh('ps -A').splitlines()[1:] if len(l.split())>2}
    for l in x.splitlines():
        if re.search('FAILED BINDER|exceeds maximum bitmap|TransactionTooLarge|OutOfMemory',l): log(when,ps.get(l.split()[2],'?'),l[:260])
    k=[i for i,l in enumerate(x.splitlines()) if 'FAILED BINDER' in l]
    if k: L_=x.splitlines();open('shots/around.txt','a').write(when+'\n'+'\n'.join(L_[max(0,k[0]-25):k[0]+40])+'\n')
    sh('logcat -c')

import threading
def jif(p):
    x=sh('cat /proc/%s/stat'%p).split(')')[-1].split();return int(x[11])+int(x[12])
def cpu(tag,sec=20):
    pid=sh('pidof '+H).split();sf=sh('pidof surfaceflinger').split()
    a=[jif(p[0]) for p in (pid,sf)];t=time.time();time.sleep(sec);b=[jif(p[0]) for p in (pid,sf)];d=time.time()-t
    log(tag,'cpu% home screen',round((b[0]-a[0])/d,1),'display',round((b[1]-a[1])/d,1))
def page():
    sh('input keyevent HOME');time.sleep(2)
    for q in range(4): sh('input swipe 950 1500 100 1500 200');time.sleep(.8)
    time.sleep(2)

SRC=['pulse_spider','web','nox','m_pulse']
def prefs(m):
    X="<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n"+''.join(f'<string name="{k}">'+json.dumps(v,separators=(',',':')).replace('"','&quot;')+'</string>\n' for k,v in m.items())+'</map>\n'
    open('p.xml','w').write(X);sh('am force-stop app.pulsedeck');d='/data/data/app.pulsedeck/shared_prefs';u=sh('stat -c %u /data/data/app.pulsedeck').strip()
    sh(f'mkdir -p {d}');r=adb(f'push p.xml {d}/anim_widgets.xml');sh(f'chown -R {u}:{u} {d}');sh(f'chmod 771 {d}; chmod 660 {d}/anim_widgets.xml');sh(f'restorecon -RF {d}')
def wid(): return sorted(set(int(x) for x in re.findall(r'id=(\d+)[^\n]*\n(?:[^\n]*\n){0,3}?[^\n]*AnimWidget',sh('dumpsys appwidget').split('Hosts:')[0].split('Widgets:')[-1])))
def beat(): sh('am broadcast -n app.pulsedeck/.AnimWidget -a app.pulsedeck.BEAT --ez now true');time.sleep(9)
def show(tag,srcs,ids):
    m={'draft':dict(src=srcs[0],stats=False,size=100)}
    for i,x in enumerate(ids): m['w_%d'%x]=dict(src=srcs[i%4],stats=False,size=100)
    prefs(m);time.sleep(2);beat();beat();page();log(tag,srcs,sh('grep -o "src&quot;:&quot;[a-z_]*" /data/data/app.pulsedeck/shared_prefs/anim_widgets.xml').split())

def both(tag,sec=10):
    """frames and cpu over the very same seconds, with the busiest threads"""
    p=sh('pidof '+H).split()[0];f=sh('pidof surfaceflinger').split()[0]
    def th():
        r={}
        for l in sh('cat /proc/%s/task/*/stat'%p).splitlines():
            m=re.match(r'(\d+) \((.*)\) \S (.*)',l)
            if m: x=m[3].split();r[m[1]]=(m[2],int(x[10])+int(x[11]))
        return r
    sh('dumpsys gfxinfo '+H+' reset');a,b,c=jif(p),jif(f),th();t=time.time();time.sleep(sec)
    d=time.time()-t;a2,b2,c2=jif(p),jif(f),th();g=sh('dumpsys gfxinfo '+H)
    n=re.findall(r'Total frames rendered: (\d+)',g)[:1];w=sorted(((c2[k][1]-c.get(k,(0,0))[1],c2[k][0]) for k in c2),reverse=True)[:4]
    log(tag,'| fps',round(int((n or [0])[0])/d,1),'| home cpu%',round((a2-a)/d,1),'| display',round((b2-b)/d,1),'|',[(n_,round(j/d,1)) for j,n_ in w if j])
def put(tag,cfg,ids):
    m={'draft':dict(src='web',stats=False,size=100)}
    for x,c in zip(ids,cfg): m['w_%d'%x]=dict(stats=False,size=100,**c)
    prefs(m);time.sleep(1);beat();page();time.sleep(12)
v=os.environ['V'];apk={'2.6':'test/pd.apk','2.7':'test/pd27.apk'}[v]
sh('input keyevent HOME');time.sleep(15);page();both(v+' no widget')
log('=====',v,adb('install '+apk,200).split()[-1:]);sh('am start -n app.pulsedeck/.Dashboard');time.sleep(5);ids=[]
def add(k):
    prefs({'draft':dict(src=k,stats=False,size=100),**{'w_%d'%x:dict(src='web',stats=False,size=100) for x in ids}});sh('am start -W -n app.pulsedeck/.WidgetStudio');time.sleep(5);T(888,218,4)
    p=find('Add to home screen') or find('Add automatically') or find('Add')
    if p: T(*p,5)
    sh('input keyevent HOME');time.sleep(2);ids[:]=wid();log('ids',ids)
add('web')
for sp in (100,50,25): put('',[dict(src='web',speed=sp)],ids);both(f'{v} ONE web speed {sp}');both(f'{v} ONE web speed {sp} again')
for k in ('kick_a','m_pulse'): put('',[dict(src=k)],ids);both(f'{v} ONE {k}')
sh('input keyevent HOME');time.sleep(1)
for q in range(4): sh('input swipe 100 1500 950 1500 200');time.sleep(.6)
time.sleep(4);shot(v+'-otherpage');both(v+' widget on another home page')
put('',[dict(src='web')],ids);sh('am start -a android.settings.SETTINGS');time.sleep(8);both(v+' another app open')
page();sh('dumpsys battery unplug');sh('settings put global low_power 1')
for q in range(5): both(f'{v} ONE saver, window {q}',8)
shot(v+'-saver');sh('settings put global low_power 0');sh('dumpsys battery reset');time.sleep(8)
for k in ('m_pulse','nox','pulse_spider'): add(k)
put('',[dict(src=k) for k in SRC],ids);shot(v+'-four');both(v+' FOUR');both(v+' FOUR again')
log('crash',sh('logcat -d -b crash | grep -A8 pulsedeck')[:700])
