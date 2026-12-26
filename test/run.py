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
sh('settings put system screen_off_timeout 600000');sh('locksettings set-pin 1234')
sh(f'am start -n {A}/.MainActivity');time.sleep(14);shot('1_setup');tap('Turn on');time.sleep(2);shot('2_overlay')
sh(f'appops set {A} SYSTEM_ALERT_WINDOW allow');sh('input keyevent 4');time.sleep(3);shot('3_on');sh('input swipe 500 1800 500 500 300');time.sleep(2);shot('3b_on')
tap('Choose my creature');time.sleep(14);shot('4_menu')
sh('input keyevent 3');time.sleep(3);state('5_home')
power(12);state('6_locked_AOD');time.sleep(5);shot('6b_AOD')
power(4);state('7_power_to_lockscreen')
power(10);state('8_AOD_again')
sh('input tap 500 700; input tap 500 700');time.sleep(4);state('9_doubletap_unlock')
sh('input text 1234');sh('input keyevent 66');time.sleep(4);state('10_after_pin')
power(10);state('11_AOD');sh('input swipe 540 1900 540 600 120');time.sleep(4);state('12_swipe_unlock');sh('input text 1234');sh('input keyevent 66');time.sleep(3)
sh('settings put system screen_off_timeout 15000');time.sleep(32);state('13_by_timeout');time.sleep(25);state('13b_stays_on')
sh('settings put system screen_off_timeout 600000');power(3)
sh('dumpsys battery unplug; dumpsys battery set level 10');power(8);state('14_low_battery_stays_dark')
sh('dumpsys battery reset');power(3);state('14b_wake')
log('service',sh(f'dumpsys activity services {A} | grep -E "isForeground|types=" | head -3'));log('crash',sh('logcat -d -b crash')[-3000:])
sh('!adb reboot');sh('!adb wait-for-device')
for i in range(60):
    if sh('getprop sys.boot_completed')=='1':break
    time.sleep(3)
time.sleep(50);sh('input keyevent 82');time.sleep(2);sh('input swipe 540 1900 540 600 120');time.sleep(2);sh('input text 1234');sh('input keyevent 66');time.sleep(25);state('15_after_restart');log('service',sh(f'dumpsys activity services {A} | grep -E "isForeground" | head -3'))
power(14);state('16_AOD_after_restart')
log('crash',sh('logcat -d -b crash')[-3000:]);log('ours',sh('logcat -d | grep PulseDeckAOD | tail'))
