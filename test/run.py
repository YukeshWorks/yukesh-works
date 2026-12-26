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
log(sh('!adb install test/aod11.apk'));log('1.2 over 1.1',sh('!adb install -r test/aod.apk'));sh('logcat -c')

sh('settings put secure immersive_mode_confirmations confirmed');sh('svc power stayon false');sh('settings put global stay_on_while_plugged_in 0')
sh('settings put system screen_off_timeout 600000');sh('locksettings set-pin 1234')
def pin(): sh('input text 1234');sh('input keyevent 66');time.sleep(4)
def dbl(): sh('input tap 500 700 & input tap 500 700; wait');time.sleep(4)

def lock_shown(): return 'isKeyguardShowing=true' in sh('dumpsys window policy') or 'mKeyguardShowing=true' in sh('dumpsys activity activities')
def unlock_all():
    for k in range(4):
        if sh('dumpsys power | grep -c mWakefulness=Awake')=='0': sh('input keyevent 224');time.sleep(2)
        if (top() or [''])[0].endswith('AodActivity'): sh('input keyevent 4');time.sleep(3)
        sh('wm dismiss-keyguard');time.sleep(2);pin()
        if (top() or [''])[0].find('Aod')<0 and 'showing=true' not in sh('dumpsys window policy | grep -A3 KeyguardServiceDelegate'): return
    log('could not unlock')
sh(f'am start -n {A}/.MainActivity');time.sleep(12);tap('Turn on')
sh(f'appops set {A} SYSTEM_ALERT_WINDOW allow');sh('input keyevent 4');time.sleep(3)
tap('Choose my creature')
for k in(4,8,8): time.sleep(k);shot(f'4_menu_{k}_{int(time.time())%1000}')
log('chromium',sh('logcat -d | grep -iE "chromium|cr_" | tail -8'))
sh('input keyevent 3');time.sleep(2);state('5_home')
power(14);state('6_AOD');sh('input tap 500 700;input tap 500 700');time.sleep(3);state('7_doubletap');pin();state('7b_unlocked');unlock_all()
power(14);state('8_AOD');sh('input swipe 540 1900 540 600 120');time.sleep(3);state('8b_swipe');pin();state('8c_unlocked');unlock_all()
power(14);state('9_AOD');sh('input swipe 500 700 500 700 1600');time.sleep(3);state('9b_hold');pin();unlock_all();state('9c_unlocked')
# limit of one minute
sh('!adb root');time.sleep(5);sh('!adb wait-for-device')
P=f'/data/data/{A}/shared_prefs/lock.xml';sh(f'am force-stop {A}');x=sh('cat '+P);x=re.sub(r'\s*<int name="mins"[^>]*/>','',x).replace('</map>','<int name="mins" value="1" />\n</map>')
open('/tmp/l.xml','w').write(x);sh('!adb push /tmp/l.xml /data/local/tmp/l.xml');sh(f'"cat /data/local/tmp/l.xml > {P}"');log(sh('cat '+P));sh('settings put system screen_off_timeout 15000')
sh(f'am start -n {A}/.SetupActivity');time.sleep(3);sh('input keyevent 3');time.sleep(2);power(12);state('10_AOD_limit');time.sleep(90);state('10b_dark_after_limit');power(4);state('10c_power_lockscreen')
sh('settings put system screen_off_timeout 600000');unlock_all();sh('locksettings clear --old 1234');sh('appops write-settings');time.sleep(8)
log('ours',sh('logcat -d | grep PulseDeckAOD | tail'));log('crash',sh('logcat -d -b crash')[-2000:])
sh('!adb reboot');sh('!adb wait-for-device')
for i in range(60):
    if sh('getprop sys.boot_completed')=='1':break
    time.sleep(3)
time.sleep(60);sh('input keyevent 224');sh('wm dismiss-keyguard');time.sleep(4);state('11_after_restart');log(sh(f'dumpsys activity services {A} | grep isForeground | cut -c1-40'))
power(20);state('12_AOD_after_restart')
log('ours',sh('logcat -d | grep PulseDeckAOD | tail'));log('crash',sh('logcat -d -b crash')[-3000:])
