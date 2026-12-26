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

sh('cmd overlay enable com.android.internal.display.cutout.emulation.hole');time.sleep(6);log(sh('cmd overlay list | grep -i cutout'))
sh(f'am start -n {A}/.SetupActivity');time.sleep(3);shot('1_try_now');sh('input keyevent 3');time.sleep(2)
sz=list(map(int,re.findall(r'(\d+)x(\d+)',sh('wm size'))[0]));dn=int(re.findall(r'(\d+)',sh('wm density'))[0])/160
def css(x,y,w=2): sh(f'input tap {int(x*dn)} {int(y*dn)}');time.sleep(w)
sh(f'am start -n {A}/.MainActivity');time.sleep(20);shot('1_menu')
def web(t):
    sh('uiautomator dump /sdcard/u.xml');x=sh('cat /sdcard/u.xml');m=re.search(r'text="%s"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"'%re.escape(t),x)
    if not m: log('no',t);return False
    a=list(map(int,m.groups()));sh(f'input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}');time.sleep(3);return True
# tab positions measured from the screenshots: Light tab at 33% across, 56% down
sh(f'input tap {int(sz[0]*.33)} {int(sz[1]*.562)}');time.sleep(3);shot('2_light')
Y=sz[1]/889
def at(x,y,w=3): sh(f'input tap {int(x*sz[0]/400)} {int(y*Y)}');time.sleep(w)
at(1068-1000+0,554) if False else at(269,554)
at(200,418,4);shot('3_real')
at(125,715,1);at(125,715,1);shot('3b_moved');at(110,790,3);shot('3c_found');at(290,790,3);shot('4_done')
log(re.findall(r'cutoutSpec=[^\n]{0,300}',sh('dumpsys display'))[:1])
log('cutout',re.findall(r'boundingRect[^\n]*|DisplayCutout\{[^\n]{0,200}',sh('dumpsys display'))[:1])
log('ours',sh('logcat -d | grep PulseDeckAOD | tail'));log('crash',sh('logcat -d -b crash')[-2000:])
sh('input keyevent 3');time.sleep(2);power(9);state('5_AOD')
