import subprocess,time,re,os
os.makedirs('shots',exist_ok=True);L=open('shots/log.txt','w')
def log(*a): print(*a,flush=True);print(*a,file=L,flush=True)
def sh(c): 
    r=subprocess.run(c[1:] if c[0]=='!' else ['adb','shell',c],shell=c[0]=='!',capture_output=True,text=True,timeout=180);return (r.stdout+r.stderr).strip()
def shot(n): subprocess.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
A='com.yukeshworks.pulsedeckaod'
def top(): return re.findall(r'(?:topResumedActivity|ResumedActivity).*?u0 (\S+)',sh('dumpsys activity activities'))[:1]
def state(n):
    log(n,'| screen',re.findall(r'mWakefulness=(\w+)',sh('dumpsys power'))[:1],'| top',top(),'| locked',re.findall(r'(?:isKeyguardShowing|mKeyguardShowing|showing)=(\w+)',sh('dumpsys window policy; dumpsys activity activities | grep -i keyguardshowing'))[:2]);shot(n)
def power(w): sh('input keyevent 26');time.sleep(w)
def tap(t):
    sh('uiautomator dump /sdcard/u.xml');x=sh('cat /sdcard/u.xml');m=re.search(r'text="[^"]*%s[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'%re.escape(t),x)
    if not m: log('NOT FOUND',t);return
    a=list(map(int,m.groups()));sh(f'input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}');time.sleep(3)
time.sleep(30);sh('settings put global hide_error_dialogs 1')
log(sh('!adb install test/aod11.apk'));log('1.5 over 1.4',sh('!adb install -r test/aod.apk'));sh('logcat -c')

sh('settings put secure immersive_mode_confirmations confirmed');sh('svc power stayon false');sh('settings put global stay_on_while_plugged_in 0')
sh('settings put system screen_off_timeout 600000');sh('locksettings set-pin 1234')
def pin(): sh('input text 1234');sh('input keyevent 66');time.sleep(4)
def dbl(): sh('input tap 500 700 & input tap 500 700; wait');time.sleep(4)

def lock_shown(): return 'isKeyguardShowing=true' in sh('dumpsys window policy') or 'mKeyguardShowing=true' in sh('dumpsys activity activities')
def unlock_all():
    for k in range(3):
        if 'mWakefulness=Awake' not in sh('dumpsys power'): sh('input keyevent 224');time.sleep(2)
        if (top() or [''])[0].endswith('AodActivity'): sh('input keyevent 4');time.sleep(3)
        if 'mKeyguardShowing=true' not in sh('dumpsys activity activities'): return
        sh('wm dismiss-keyguard');time.sleep(2);pin()
time.sleep(25)
P=f'/data/data/{A}/shared_prefs/lock.xml';log(sh('!adb root'));time.sleep(5);sh('!adb wait-for-device')
sh(f'am start -n {A}/.MainActivity');time.sleep(12)
for k in range(6):
    tap('Wait') if 'responding' in sh('uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml') else None
    if 'name="on" value="true"' in sh('cat '+P): break
    if not (top() or [''])[0].endswith('SetupActivity'): sh(f'am start -n {A}/.SetupActivity');time.sleep(4)
    tap('Turn on')
log(sh('cat '+P))
sh(f'appops set {A} SYSTEM_ALERT_WINDOW allow');sh('input keyevent 4');time.sleep(3)


sh('cmd overlay enable com.android.internal.display.cutout.emulation.hole');time.sleep(5)
sh(f'am start -n {A}/.MainActivity');time.sleep(15);shot('0_menu');sh('input keyevent 3');time.sleep(2);sh('dumpsys battery unplug');sh('dumpsys battery set level 80')
def procs(): return [l.split() for l in sh('ps -A -o PID,NAME').splitlines() if 'pulsedeckaod' in l or 'webview' in l.lower() and 'sandboxed' in l or 'surfaceflinger' in l]
def cpu():
    o={}
    for p,n in procs():
        f=sh(f'cat /proc/{p}/stat').rsplit(')',1)[-1].split()
        if len(f)>13:o[n.split(':')[0][-28:]]=o.get(n.split(':')[0][-28:],0)+int(f[11])+int(f[12])
    return o
def mem(): return {n.split(':')[0][-28:]:(re.findall(r'TOTAL PSS:\s+(\d+)',sh(f'dumpsys meminfo {p}')) or ['?'])[0] for p,n in procs() if 'surface' not in n}
def ctx():
    t=0
    for p,n in procs():
        if 'surface' in n: continue
        for l in sh(f'grep -h ctxt /proc/{p}/task/*/status').splitlines(): t+=int(l.split()[-1])
    return t

def heat(t): sh(f'dumpsys battery set temp {t}');time.sleep(6);return [l.split(': ',1)[1] for l in sh('logcat -d -s PulseDeckAOD').splitlines() if 'heat' in l or 'lock:' in l][-2:]
log(re.findall(r'versionName=\S+',sh(f'dumpsys package {A}'))[:1])
def measure(n,w=30):
    a,t0=cpu(),time.time();time.sleep(w);b=cpu();t=time.time()-t0;log(n,{k:round((b[k]-a.get(k,0))/t,1) for k in b})

def threads(n,w=20):
    def g():
        o={}
        for p,nm in procs():
            for l in sh(f'for t in /proc/{p}/task/*; do cat $t/stat; done').splitlines():
                try:
                    k=l[l.index('(')+1:l.rindex(')')];f=l.rsplit(')',1)[1].split();o[(l.split()[0],nm[-12:]+':'+k)]=int(f[11])+int(f[12])
                except Exception: pass
        return o
    def fr(): return int((re.findall(r'Total frames rendered: (\d+)',sh(f'dumpsys gfxinfo {A}')) or [0])[0])
    a,f0,t0=g(),fr(),time.time();time.sleep(w);b,f1=g(),fr();t=time.time()-t0;r={}
    for k,v in b.items(): r[k[1]]=r.get(k[1],0)+v-a.get(k,v)
    log(n,'view frames/s',round((f1-f0)/t,1),sorted(((k,round(v/t,1)) for k,v in r.items() if v/t>.4),key=lambda x:-x[1])[:12])
def heat(t): sh(f'dumpsys battery set temp {t}');time.sleep(6)
sh('dumpsys battery set temp 300');power(14);threads('30 fps');heat(410);threads('15 fps');heat(440);threads('10 fps');shot('1_AOD')
heat(480);threads('dark')
log('crash',sh('logcat -d -b crash')[-500:])
