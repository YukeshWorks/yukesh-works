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
def run(v,apk):
    log('=====',v,adb('install '+apk,200).split()[-1:]);sh('am start -n app.pulsedeck/.Dashboard');time.sleep(5)
    for n in ['m_pulse','pulse_spider','web','nox']:
        draft(src=n,stats=False,size=100);sh('am start -W -n app.pulsedeck/.WidgetStudio');time.sleep(5);T(888,218,4)
        p=find('Add to home screen') or find('Add automatically') or find('Add')
        if p: T(*p,5)
        sh('input keyevent HOME');time.sleep(2)
    page()
    for k in range(6): shot(f'{v}-p{k}');time.sleep(.5)
    log('hosted',len(re.findall('provider=.*AnimWidget',sh('dumpsys appwidget'))));cpu(v+' four widgets');measure(v)
    # the phone in use while Android closes the app now and then, as it does on a real phone
    sh('logcat -c');n=0
    for q in range(9): time.sleep(20);sh('am kill app.pulsedeck')
    log(v,'full rebuilds in 3 minutes of use:',sh('logcat -d').count('widgets restarted'))
    # what one rebuild costs
    sh('am broadcast -n app.pulsedeck/.AnimWidget -a app.pulsedeck.BEAT --ez now true');time.sleep(12);p=sh('pidof app.pulsedeck').split()
    if p: log(v,'app cpu seconds for one rebuild, cold',jif(p[0])/100)
    if p:
        a=jif(p[0]);sh('am broadcast -n app.pulsedeck/.AnimWidget -a app.pulsedeck.BEAT --ez now true');time.sleep(8);log(v,'and the next one, app still open',(jif(p[0])-a)/100)
    sh('logcat -c')
    for q in range(3): sh('input keyevent 26');time.sleep(4);sh('input keyevent 224');time.sleep(1);sh('wm dismiss-keyguard');time.sleep(5)
    log(v,'rebuilds in 3 unlocks:',sh('logcat -d').count('widgets restarted'));page();measure(v+' after unlock')
    sh('locksettings set-disabled true');sh('input keyevent 26');time.sleep(3);sh('input keyevent 224');time.sleep(8);page();measure(v+' off and on without lock');shot(v+'-nolock');sh('locksettings set-disabled false')
    sh('dumpsys battery unplug');sh('settings put global low_power 1');time.sleep(10);page();log(v,'saver on',sh('settings get global low_power').strip());cpu(v+' battery saver',10);measure(v+' battery saver');shot(v+'-saver')
    sh('settings put global low_power 0');sh('dumpsys battery reset');time.sleep(10);page();measure(v+' saver off again')
    log('crash',sh('logcat -d -b crash | grep -A8 pulsedeck')[:700])
sh('input keyevent HOME');time.sleep(4);cpu('no widget',10)
run('2.6','test/pd.apk')
adb('uninstall app.pulsedeck');time.sleep(5)
run('2.7','test/pd27.apk')
