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
    S.run('adb shell "for i in $(seq -w 1 %d); do screencap /sdcard/b_$i.raw; done; ls /sdcard/b_*"'%k,shell=True)
    for i in range(1,k+1):
        adb(f'pull /sdcard/b_{i:02d}.raw b.raw');d=open('b.raw','rb').read();w,h=int.from_bytes(d[:4],'little'),int.from_bytes(d[4:8],'little')
        from PIL import Image
        Image.frombytes('RGBA',(w,h),d[-w*h*4:]).convert('RGB').crop((0,300,w,900)).resize((540,300)).save(f'shots/{n}_{i:02d}.jpg',quality=88)
    sh('rm /sdcard/b_*')
S.run('pip install pillow -q --break-system-packages',shell=True)
sh('input keyevent HOME');time.sleep(3);measure('empty home')
for ver in ('old','pd'):
    log(ver,adb(f'install test/{ver}.apk').split());sh('am start -n app.pulsedeck/.Dashboard');time.sleep(6)
    for n in 'ab':
        draft(src='kick_'+n,stats=False,size=100);sh('am start -W -n app.pulsedeck/.WidgetStudio');time.sleep(5);T(888,218,5)
        p=find('Add to home screen') or find('Add automatically') or find('Add');log(n,'pin',p)
        if p: T(*p,6)
        sh('input keyevent HOME');time.sleep(8);measure(ver+' widgets '+n)
    burst(ver)
    if ver=='pd':
        for k in range(2):
            sh('input keyevent SLEEP');time.sleep(4);sh('input keyevent WAKEUP');time.sleep(1);sh('wm dismiss-keyguard');time.sleep(8);measure('after screen off %d'%k)
        time.sleep(60);measure('a minute later');burst('late',8)
        log('mem',sh('dumpsys meminfo '+H+' | grep "TOTAL PSS"'))
    log(ver,'crash',sh('logcat -d -b crash')[-2500:])
    log(sh('logcat -d | grep -iE "exceeds maximum bitmap|OutOfMemory|FAILED BINDER|ANR in" | tail -8'))
    if ver=='old': adb('uninstall app.pulsedeck');time.sleep(4)
