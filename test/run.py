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
sh('logcat -c');sh('am start -n app.pulsedeck/.Dashboard');time.sleep(6);shot('01_dashboard')
tap('Widget animation',3);time.sleep(6);shot('02_studio')
tap('Hex rises');time.sleep(2);tap('Swing',4);tap('Purple',4);time.sleep(2);shot('03_style')
sh('input swipe 540 1200 540 2300 200');sh('input swipe 540 1200 540 2300 200')
tap('Add to home');time.sleep(4);shot('04_pin')
tap('Add*home*') or tap('Add automatically') or tap('Add');time.sleep(5)
sh('input keyevent HOME');time.sleep(5);shot('05_home');time.sleep(.5);shot('05_home_b')
log('widget ids',sh('dumpsys appwidget | grep -A12 "^Widgets" | head -40'))
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(5)
tap('+ Add your own');time.sleep(5);shot('06_picker')
if not tap('mygreen.gif'):
    tap('Show roots');time.sleep(2);tap('Downloads');time.sleep(3);shot('06b');tap('mygreen.gif')
time.sleep(6);shot('07_custom');tap('Green',5);time.sleep(3);shot('08_keyed')
sh('input swipe 540 1200 540 2300 200');tap('Add to home');time.sleep(3);tap('Add*home*') or tap('Add automatically') or tap('Add');time.sleep(5)
sh('input keyevent HOME');time.sleep(5);shot('09_home2')
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd log',sh('logcat -d | grep -iE "PulseDeck|RemoteViews|AppWidget" | tail -30'))
sh('logcat -c');sh('am start -n com.yukeshworks.pulsedeckaod/.MainActivity');time.sleep(20);shot('10_aod');tap('Start Always-On');time.sleep(8);shot('11_aod_run')
log('aod crash',sh('logcat -d -b crash')[-2000:]);log(sh('logcat -d | grep -i chromium | tail -10'))
