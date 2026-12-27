import subprocess as S,time,re,os,io
from PIL import Image,ImageChops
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

def grab():
    return Image.open(io.BytesIO(S.run('adb exec-out screencap -p',shell=True,capture_output=True).stdout)).convert('L')
def moving(n=6):
    """how many of n screenshots differ from the one before, below the clock"""
    a=grab();k=0
    for i in range(n):
        time.sleep(.45);b=grab();w,h=a.size;box=(0,int(h*.06),w,int(h*.93))
        d=ImageChops.difference(a.crop(box),b.crop(box)).point(lambda v:255 if v>24 else 0);k+=(sum(d.histogram()[200:])>150);a=b
    return f'{k}/{n}'
def offon(sec):
    sh('input keyevent SLEEP');time.sleep(sec);sh('input keyevent WAKEUP');time.sleep(2)
def pin(cat=None):
    sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(9)
    if cat: cat()
    sh(f'input tap 888 218');time.sleep(5);p=find('Add to home screen');log('pin',p)
    if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(6)
    sh('input keyevent HOME');time.sleep(8)
def pdlog(): log('  log:',sh('logcat -d | grep -E "PulseDeck *:" | tail -3').strip());

def widgetpage():
    sh('input keyevent HOME');time.sleep(3)
    for i in range(3):
        if 'RAM ' in dump(): return True
        sh('input swipe 950 1200 150 1200 250');time.sleep(3)
    return False
def timeout_wake(gap):
    """the screen goes off by itself and is woken again before the phone locks: no unlock happens"""
    sh('dumpsys battery unplug');sh('settings put global stay_on_while_plugged_in 0');sh('settings put system screen_off_timeout 5000');sh('input swipe 540 1300 540 1300 50')
    for i in range(60):
        if 'mWakefulness=Awake' not in sh('dumpsys power | grep mWakefulness='): break
        time.sleep(.5)
    log('   screen:',sh('dumpsys power | grep mWakefulness=').strip());time.sleep(gap);sh('settings put system screen_off_timeout 1800000');sh('input keyevent WAKEUP');time.sleep(1.5)
    log('   keyguard:',re.findall(r'mKeyguardShowing=\w+|isKeyguardShowing=\w+|showing=\w+',sh('dumpsys window policy') )[:2])
sh('settings put global hide_error_dialogs 1');sh('settings put system screen_off_timeout 1800000');sh('settings put secure lock_screen_lock_after_timeout 30000')
log('2.2',sh('!adb install test/pd22.apk')[-10:].strip());time.sleep(40);sh('wm dismiss-keyguard');sh('input keyevent HOME');time.sleep(4)
pin();log('2.2 page',widgetpage(),'moving',moving());shot('a_fresh22')
timeout_wake(2);log('2.2 screen timed out, woken:',moving());time.sleep(20);log('   20 s later:',moving());time.sleep(70);log('   90 s later:',moving());shot('a_after22')
sh('logcat -c');log('2.3',sh('!adb install -r test/pd2.apk')[-10:].strip());time.sleep(12);log('page',widgetpage());log(sh('dumpsys package app.pulsedeck | grep versionName').strip());time.sleep(3);log('2.3 fresh moving',moving());shot('b_fresh23')
for g in(2,8):
    timeout_wake(g);log('2.3 screen timed out, woken:',moving());time.sleep(4);log('   4 s later:',moving())
sh('input keyevent HOME');time.sleep(1);widgetpage();sh('am kill app.pulsedeck');log('pid after kill',sh('pidof app.pulsedeck').strip())
timeout_wake(2);log('2.3 app not running, woken:',moving());time.sleep(65);log('   65 s later:',moving())
sh('input keyevent SLEEP');time.sleep(75);sh('input keyevent WAKEUP');time.sleep(1);sh('wm dismiss-keyguard');time.sleep(3);log('2.3 long sleep and unlock:',moving());shot('b_after23')
for i in range(6):time.sleep(60);log('   minute',i+1,moving())
log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'));log('crash',sh('logcat -d -b crash')[-2000:])
