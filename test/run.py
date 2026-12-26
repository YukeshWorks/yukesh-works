import subprocess as _s
_s.Popen(['python3','-m','http.server','4180'],cwd='test/site',stdout=_s.DEVNULL,stderr=_s.DEVNULL)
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
log(sh('!adb install test/aod11.apk'));log('1.3 over old',sh('!adb install -r test/aod.apk'));sh('logcat -c')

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
sh('!adb reverse tcp:4180 tcp:4180');sh(f'am start -n {A}/.MainActivity');time.sleep(15);shot('0_menu');sh('input keyevent 3');time.sleep(2);sh('dumpsys battery unplug');sh('dumpsys battery set level 80')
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

def focus(): return re.findall(r'mCurrentFocus=Window\{\S+ \S+ ([^}]+)',sh('dumpsys window'))[:1]
def ours(n=14): log(sh(f'logcat -d -v time | grep -E "PulseDeckAOD" | tail -{n}'))
power(15);state('1_AOD')
sh('input swipe 540 2 540 1500 200');time.sleep(2);log('one pull',focus());shot('3_one')
for k in range(3): sh('input swipe 540 2 540 1500 180');time.sleep(.25)
time.sleep(.6);shot('3_fast_now');time.sleep(2);log('three fast',focus());shot('3_fast')
sh('input swipe 540 2 540 1800 700; input swipe 540 2 540 1800 700');time.sleep(2);log('two slow',focus());shot('3_slow');state('3_end');ours()
log('--- leave it alone 150 s');t0=time.time()
while time.time()-t0<150:
    x=(top() or [''])[0]
    if 'Aod' not in x: log('GONE after',round(time.time()-t0),x);log(sh('dumpsys power | grep -iE "mLastSleepReason|mLastWakeReason|mWakefulness=|mLastGlobal"'));log(sh('logcat -d -v time | grep -iE "PowerManagerService|goToSleep|Waking|Going to sleep|Sleeping" | tail -8'));break
    time.sleep(4)
state('4_after');ours(6)
if 'Aod' not in (top() or [''])[0]: power(12)
sh('logcat -c');sh('dumpsys battery set ac 1');time.sleep(1);state('5_plug1');time.sleep(8);state('5_plug9');ours(6);log(sh('logcat -d -v time | grep -iE "PowerManagerService|PowerGroup" | tail -8'))
sh('input keyevent 4');time.sleep(3);pin();unlock_all()
sh(f'cmd notification allow_listener {A}/{A}.NoteService');time.sleep(2);sh(f'am start -n {A}/.SetupActivity');time.sleep(4);sh('input swipe 540 1900 540 900 400');time.sleep(2);tap('All on')
for t in('One','Two','Three'): log(sh(f"cmd notification post -S bigtext -t '{t}' tag{t} 'hello'"))
sh('input keyevent 3');time.sleep(2);power(12);state('6_notes');ours(4);log(sh('dumpsys notification --noredact | grep -E "NotificationRecord\\(" | cut -c1-200 | head'))
log('crash',re.findall(r'.*(?:FATAL EXCEPTION|Process: |pulsedeckaod).*',sh('logcat -d -b crash'))[-8:])
