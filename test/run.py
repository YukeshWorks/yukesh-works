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
def T(x,y,w=3): sh(f'input tap {x} {y}');time.sleep(w)
def kick(n=1):
    T(745,1259,5);T(694 if n==1 else 950,1475,6);shot(f'k_pick{n}_{int(time.time())%1000}')
def ver(): return re.findall(r'version(?:Code|Name)=\S+',sh('dumpsys package app.pulsedeck'))
def widgets(): return len(set(re.findall(r'AppWidgetId\{?\D*(\d+)|\bid=(\d+)',sh('dumpsys appwidget | grep -A2 "app.pulsedeck/.AnimWidget"'))))
def info(): sh('!adb shell dumpsys appwidget > shots/aw_%d.txt'%int(time.time()))
sh('settings put global hide_error_dialogs 1');sh('locksettings set-disabled true');sh('settings put system screen_off_timeout 1800000')

sh('!adb root');time.sleep(4);sh('!adb wait-for-device')
def alarms(): return sh('dumpsys alarm | grep -B1 -A4 -E "app.pulsedeck|APPWIDGET" | grep -E "type=|tag=|repeatInterval|RTC|ELAPSED" | head -16').strip()
def beat(): sh('am broadcast -n app.pulsedeck/.AnimWidget -a app.pulsedeck.BEAT');time.sleep(8)
TAB={'Spiders':310,'Creatures':530,'People':745,'Pixel':880}
def show(tab,k,swipes=0):
    sh('am start -S -n app.pulsedeck/.WidgetStudio');time.sleep(7);T(TAB[tab],1259,4)
    for i in range(swipes): sh('input swipe 900 1475 230 1475 900');time.sleep(2)
    T((170,432,694,950)[k],1475,6);sh('input tap 888 218');time.sleep(5);p=find('Add to home screen')
    if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(7)
    last();log(tab,swipes,k,'pin',bool(p),'moving',moving(8));shot(f'h_{tab[:2]}{swipes}{k}')
log('install 2.7',sh('!adb install test/pd27.apk')[-10:].strip());time.sleep(30)
pin(kick);last();log('2.7 widget',moving(8));log('2.7 alarms\n',alarms())
sh('logcat -c');t=S.run('adb install -r test/pd2.apk',shell=True,capture_output=True,text=True);log('UPDATE to 2.8:',t.stdout.strip()[-10:],t.stderr[-200:],ver());time.sleep(15);last();log('still moving',moving(8));shot('q_kick');log('2.8 alarms\n',alarms())
offon(6);log('screen off/on',moving(8))
sh('logcat -c')
def saver(on):
    if on: sh('dumpsys battery unplug');sh('settings put global low_power 1')
    else: sh('settings put global low_power 0');sh('dumpsys battery reset')
def watch(name,want,sec,every=8):
    t0=time.time();n=0
    while time.time()-t0<sec:
        m=int(moving(6)[0]);n+=1
        log('   ',name,int(time.time()-t0),'s moving',m,sh('dumpsys power | grep -E "mWakefulness=|mBatterySaverEnabled|mIsPowered"').split());
        if (m>3)==want: break
        time.sleep(every)
    shot('w_'+name);pdlog()
saver(1);watch('on_alone',False,640,25);log('held',sh('dumpsys alarm | grep -A3 FREE | head -5'));saver(0);watch('off_alone',True,150);
sh('input keyevent HOME');log('after HOME',moving(6));sh('input swipe 540 1500 540 1450 100');log('after touch',moving(6));last();log('after swipes',moving(6))
log('service',sh('dumpsys appwidget | grep -A6 "hostId" | head -8'))
F='/data/data/app.pulsedeck/shared_prefs/keep.xml'
last();shot('n_before');sh('am kill app.pulsedeck');time.sleep(3);log(sh('cat '+F))
open('/tmp/n.sh','w').write("sed -i 's/name=\"numbers\" value=\"[0-9]*\"/name=\"numbers\" value=\"99999999999\"/; s/BAT [0-9]*/BAT 1/' "+F+"\n");sh('!adb push /tmp/n.sh /data/local/tmp/n.sh');sh('sh /data/local/tmp/n.sh');log(sh('cat '+F));shot('n_mid')
sh('logcat -c');beat();pdlog();log(sh('cat '+F));log('after numbers',moving(8));shot('n_after')
sh('input keyevent SLEEP');time.sleep(2);sh('am kill app.pulsedeck');time.sleep(75);sh('input keyevent WAKEUP');time.sleep(6);last();log('app killed while asleep, woken',moving(8))
log('alarms at the end\n',alarms());log('warn',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap|TransactionTooLarge|Error inflating RemoteViews" | grep -v Chimera | tail -14'));log('crash',sh('logcat -d -b crash')[-3000:])
