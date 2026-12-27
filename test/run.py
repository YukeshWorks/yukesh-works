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


def last():
    sh('input keyevent HOME');time.sleep(2)
    for i in range(3): sh('input swipe 950 1200 150 1200 250');time.sleep(1.5)
    time.sleep(2)
def kick(name='Kickboxer'):
    tap('People');time.sleep(3);tap(name,3);time.sleep(4)
def ver(): return re.findall(r'version(?:Code|Name)=\S+',sh('dumpsys package app.pulsedeck'))
def widgets(): return len(set(re.findall(r'AppWidgetId\{?\D*(\d+)|\bid=(\d+)',sh('dumpsys appwidget | grep -A2 "app.pulsedeck/.AnimWidget"'))))
def info(): sh('!adb shell dumpsys appwidget > shots/aw_%d.txt'%int(time.time()))
sh('settings put global hide_error_dialogs 1');sh('locksettings set-disabled true');sh('settings put system screen_off_timeout 1800000')
log('install 2.3',sh('!adb install test/pd23.apk')[-10:].strip(),ver());time.sleep(30);sh('input keyevent HOME');time.sleep(3)
pin(kick);last();log('2.3 kickboxer widget moving',moving());shot('a_23_home');info()
sh('logcat -c');t=S.run('adb install -r test/pd2.apk',shell=True,capture_output=True,text=True);log('UPDATE to 2.4 over 2.3:',t.stdout.strip()[-60:],t.stderr.strip()[-200:],ver())
time.sleep(12);last();log('after update, same widget moving',moving());info()
for i in range(8): shot(f'b_24_home{i}');time.sleep(.8)
offon(8);log('after screen off/on',moving(10));shot('b_after_off')
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(9);shot('c_studio');kick('Kickboxer 2');shot('c_studio_kick2');log('studio preview moving',moving(4))
pin(lambda:kick('Kickboxer 2'));last();log('2.4 new Kickboxer 2 widget moving',moving(8))
for i in range(4): shot(f'd_two{i}');time.sleep(1.1)
pin(lambda:(tap('Creatures'),time.sleep(2),tap('Ember Bat',2),time.sleep(3)));last();shot('e_ember');log('Ember widget moving',moving())
time.sleep(330);log('after 5.5 min',moving(8));shot('e_later')
sh('am start -n app.pulsedeck/.MainActivity');time.sleep(5);shot('f_main')
log('alive',sh('pidof app.pulsedeck').strip());log('warn',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap|TransactionTooLarge|Error inflating RemoteViews" | tail -12'));log('crash',sh('logcat -d -b crash')[-3000:])
