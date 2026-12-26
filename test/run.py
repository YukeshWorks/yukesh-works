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
power(20);state('1_AOD');a,c0,t0=cpu(),ctx(),time.time();time.sleep(60);b,c1,t=cpu(),ctx(),time.time()-t0
log('CPU % of one core over',round(t),'s:',{k:round((b[k]-a.get(k,0))/t,1) for k in b});log('thread switches per s',round((c1-c0)/t));log('memory KB',mem());time.sleep(60);sh('!adb reverse tcp:4180 tcp:4180');log('memory KB 2 min later',mem());shot('1b_AOD')
log('refresh',re.findall(r'(?:mActiveRenderFrameRate|renderFrameRate)[ =]*([\d.]+)',sh('dumpsys display'))[:1],'modes',sorted(set(re.findall(r'fps=([\d.]+)',sh('dumpsys display'))))[:6]);log('wake locks',[l.strip()[:110] for l in sh('dumpsys power').splitlines() if 'pulsedeck' in l][:6])

sh('dumpsys battery set ac 1');sh('dumpsys battery set level 55');time.sleep(12);shot('2_charging55');sh('dumpsys battery set level 100');time.sleep(8);shot('2b_full')
def shade(): return 'mCurrentFocus=Window{' in sh('dumpsys window') and re.findall(r'mCurrentFocus=Window\{\S+ \S+ ([^}]+)',sh('dumpsys window'))[:1]
for k in range(3): sh('input swipe 540 2 540 1500 180');time.sleep(.25)
shot('3_pulled_now');time.sleep(2);state('3_after_pulls');log('focus',shade())
sh('input swipe 540 2 540 1800 700; input swipe 540 2 540 1800 700');time.sleep(1.5);state('3b_slow_pulls');log('focus',shade())
sh('input keyevent 4');time.sleep(3);pin()
sh(f'cmd notification allow_listener {A}/{A}.NoteService');time.sleep(2);sh(f'am start -n {A}/.SetupActivity');time.sleep(4);sh('input swipe 540 1900 540 900 400');time.sleep(2);shot('4_setup')
sh('uiautomator dump /sdcard/u.xml');tap('All on');time.sleep(2);shot('4b_on');log(sh('cat '+P))
def note(t,tag): sh(f"cmd notification post -S bigtext -t '{t}' {tag} 'hello'")
note('One','a');note('Two','b');note('Three','c');sh('input keyevent 3');time.sleep(2);power(12);state('5_notes');note('Four','d');time.sleep(1);shot('5b_new');time.sleep(3)
sh('input keyevent 4');time.sleep(3);pin();sh(f'am start -n {A}/.SetupActivity');time.sleep(4);sh('input swipe 540 1900 540 900 400');time.sleep(2);tap('All off');sh('input keyevent 3');time.sleep(2);power(12);state('6_notes_off')
log('ours',sh('logcat -d | grep PulseDeckAOD | tail -5'));log('crash',re.findall(r'.*(?:FATAL EXCEPTION|Process: |pulsedeckaod).*',sh('logcat -d -b crash'))[-8:])
