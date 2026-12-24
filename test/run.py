import subprocess as S,time,re,os
os.makedirs('shots',exist_ok=True);L=open('shots/log.txt','w')
def log(*a): print(*a,flush=True);print(*a,file=L,flush=True)
def sh(c,t=90):
    try:return S.run('adb shell '+c if not c.startswith('!') else c[1:],shell=True,capture_output=True,text=True,timeout=t).stdout
    except Exception as e:return 'ERR '+str(e)
def shot(n): S.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
def dump():
    sh('uiautomator dump /sdcard/u.xml');return sh('cat /sdcard/u.xml')
def find(t,x=None):
    x=x or dump()
    for m in re.finditer(r'<node [^>]*>',x):
        n=m.group(0)
        for k in('text','content-desc'):
            q=re.search(k+'="([^"]*)"',n)
            if q and (q.group(1)==t or (t.endswith('*') and q.group(1).lower().startswith(t[:-1].lower()))):
                b=[int(v) for v in re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n).group(1))];return (b[0]+b[2])//2,(b[1]+b[3])//2
def tap(t,scroll=0):
    for i in range(scroll+1):
        p=find(t)
        if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(2);log('tap',t,p);return True
        if i<scroll: sh('input swipe 540 1900 540 1300 400');time.sleep(1)
    log('MISSING',t);return False
log(sh('getprop ro.build.version.release'),sh('wm size'),sh('wm density'))
log('1.9',sh('!adb install test/pd1.apk'));log('2.0 over 1.9',sh('!adb install -r test/pd2.apk'));log('aod',sh('!adb install test/aod.apk'))
log(sh('dumpsys package app.pulsedeck | grep versionName'))
sh('!adb push test/mygreen.gif /sdcard/Download/mygreen.gif');sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/mygreen.gif')
sh('settings put global hide_error_dialogs 1');time.sleep(45);sh('input keyevent HOME');time.sleep(5)
def T(x,y,w=2): sh(f'input tap {x} {y}');time.sleep(w)
def up(): sh('input swipe 1060 2200 1060 1200 1600');time.sleep(1.2)
def top():
    for i in range(3): sh('input swipe 1060 1300 1060 2250 200');time.sleep(.6)
    time.sleep(1)
def pin(n):
    T(888,218,5);shot(n+'_pin')
    for t in('Add to home screen','Add*automatically','Add'):
        p=find(t)
        if p: T(*p,6);log('pinned via',t,p);return
    log('pin fallback');T(800,2200,6)
sh('logcat -c');sh('am start -n app.pulsedeck/.Dashboard');time.sleep(8);T(540,656,8);shot('02_studio')
T(694,1340,3);up();T(940,1646);T(664,1903,4);shot('03_style');top();shot('03_top')
pin('04');sh('input keyevent HOME');time.sleep(8);shot('05_home');time.sleep(.4);shot('05_home_b')
log('widgets',sh('dumpsys appwidget | grep -B1 -A14 "provider=ProviderId{user:0, app:[0-9]*, cmp:ComponentInfo{app.pulsedeck" | grep -iE "id=|bounds|appWidget|views" | head -20'))
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(8);T(540,1012,7);shot('06_picker')
T(177,815,3);shot('06b');q=find('Add*');log('picker add',q);T(*(q or (900,2250)),9)
shot('07_custom');up();up();shot('07b');T(667,1695,5);shot('07c');top();shot('08_keyed')
pin('09');sh('input keyevent HOME');time.sleep(8);shot('09_home2')
T(815,530,8);shot('09b_edit');up();T(99*2+40,1646-257,3);shot('09c');T(930,218,6);sh('input keyevent HOME');time.sleep(5);shot('09d_done')
sh('!adb reboot');sh('!adb wait-for-device');
for i in range(60):
    if sh('getprop sys.boot_completed').strip()=='1':break
    time.sleep(3)
time.sleep(60);sh('input keyevent 82');sh('input keyevent HOME');time.sleep(4);sh('input swipe 900 1200 150 1200 250');time.sleep(5);shot('12_after_reboot')
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'))
sh('settings put secure immersive_mode_confirmations confirmed');sh('logcat -c');sh('am start -n com.yukeshworks.pulsedeckaod/.MainActivity');time.sleep(25);shot('10_aod');T(540,2294,12);shot('11_aod_run')
log('aod crash',sh('logcat -d -b crash')[-2000:]);log(sh('logcat -d | grep "chromium.*CONSOLE" | cut -c1-200 | tail -4'))
