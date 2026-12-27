import subprocess as S,time,re,os,io
S.run('pip install -q --break-system-packages pillow numpy',shell=True)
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
    log('MISSING',t);return False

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
sh('settings put global hide_error_dialogs 1');sh('locksettings set-disabled true');sh('settings put system screen_off_timeout 1800000')
log('2.2',sh('!adb install test/pd22.apk')[-30:].strip());time.sleep(40);sh('input keyevent HOME');time.sleep(4)
pin();log('2.2 fresh moving',moving());shot('a_fresh22')
for s in(8,75):
    offon(s);log(f'2.2 after screen off {s}s:',moving());time.sleep(5);log('   later:',moving())
time.sleep(70);log('2.2 a minute later:',moving())
sh('logcat -c');log('2.3',sh('!adb install -r test/pd2.apk')[-30:].strip());time.sleep(12);sh('input keyevent HOME');time.sleep(6);log(sh('dumpsys package app.pulsedeck | grep versionName').strip());log('2.3 fresh moving',moving());shot('b_fresh23')
for s in(8,75,8):
    offon(s);log(f'2.3 after screen off {s}s:',moving());time.sleep(5);log('   later:',moving());pdlog()
# the app is thrown out of memory while the screen is off
sh('input keyevent SLEEP');time.sleep(3);sh('am kill app.pulsedeck');log('pid after kill',sh('pidof app.pulsedeck').strip());time.sleep(20);sh('input keyevent WAKEUP');time.sleep(2);log('2.3 app killed, just woke:',moving());time.sleep(75);log('   within 75 s:',moving());pdlog()
# long sleep, forced doze
sh('dumpsys battery unplug');sh('input keyevent SLEEP');time.sleep(2);sh('dumpsys deviceidle force-idle');time.sleep(100);sh('dumpsys deviceidle unforce');sh('input keyevent WAKEUP');time.sleep(4);log('2.3 after doze:',moving());time.sleep(60);log('   a minute later:',moving());pdlog();sh('dumpsys battery reset')
log('10 min of use');t=0
for i in range(5):time.sleep(110);log('  ',moving())
# the new creatures
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(9);shot('c_studio')
def T(x,y,w=2.5): sh(f'input tap {x} {y}');time.sleep(w)
T(530,1259,4);shot('c_pets');T(430,1475,4);shot('c_pet2')
for i in range(3): sh('input swipe 950 1259 200 1259 400');time.sleep(2);shot(f'c_tabs{i}')
x=dump();log(sorted(set(re.findall(r'text="([^"]{2,30})"',x))))
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'))
