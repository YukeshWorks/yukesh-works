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
sh(f'am start -n {A}/.MainActivity');time.sleep(12);tap('Turn on')
sh(f'appops set {A} SYSTEM_ALERT_WINDOW allow');sh('input keyevent 4');time.sleep(3)
tap('Choose my creature');time.sleep(14);shot('4_menu');sh('input keyevent 3');time.sleep(3)
power(10);state('6_AOD');dbl();state('9_doubletap');pin();state('10_after_pin')
power(10);state('11_AOD');sh('input swipe 540 1900 540 600 120');time.sleep(4);state('12_swipe');pin();state('12b_after_pin')
sh('settings put system screen_off_timeout 15000');sh('input tap 540 300');time.sleep(30);state('13_AOD_by_timeout');time.sleep(30);state('13b_still_on')
sh('settings put system screen_off_timeout 600000');power(5);state('13c_lockscreen')
sh('dumpsys battery unplug; dumpsys battery set level 10');power(8);state('14_low_battery_dark');sh('dumpsys battery reset')
sh('appops write-settings');log('allowed before restart',sh(f'appops get {A} SYSTEM_ALERT_WINDOW'));log('ours',sh('logcat -d | grep PulseDeckAOD | tail'));log('crash',sh('logcat -d -b crash')[-2000:])
time.sleep(5);sh('!adb reboot');sh('!adb wait-for-device')
for i in range(60):
    if sh('getprop sys.boot_completed')=='1':break
    time.sleep(3)
time.sleep(50);sh('input keyevent 82');time.sleep(2);sh('input swipe 540 1900 540 600 120');time.sleep(2);pin();time.sleep(25);sh('svc power stayon false');sh('settings put system screen_off_timeout 600000')
log('allowed after restart',sh(f'appops get {A} SYSTEM_ALERT_WINDOW'));state('15_after_restart')
power(14);state('16_AOD_after_restart')
# one-minute limit: goes dark by itself and stays dark
sh('!adb root');time.sleep(4);sh('input keyevent 26');time.sleep(4);pin()
P=f'/data/data/{A}/shared_prefs/lock.xml';sh(f'am force-stop {A}');x=sh('cat '+P);x=re.sub(r'\s*<int name="mins"[^>]*/>','',x).replace('</map>','<int name="mins" value="1" />\n</map>')
open('/tmp/l.xml','w').write(x);sh('!adb push /tmp/l.xml /data/local/tmp/l.xml');sh(f'"cat /data/local/tmp/l.xml > {P}"');sh('settings put system screen_off_timeout 15000')
sh(f'am start -n {A}/.SetupActivity');time.sleep(3);sh('input keyevent 3');time.sleep(2);power(10);state('17_AOD_limit');time.sleep(100);state('18_dark_after_limit')
log('ours',sh('logcat -d | grep PulseDeckAOD | tail'));log('crash',sh('logcat -d -b crash')[-3000:])
