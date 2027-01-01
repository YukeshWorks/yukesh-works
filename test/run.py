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
def beat(): sh('am broadcast -f 32 -n app.pulsedeck/.AnimWidget -a app.pulsedeck.BEAT');time.sleep(8)
TAB={'Spiders':310,'Creatures':530,'People':745,'Pixel':880}
def show(tab,k,swipes=0):
    sh('am start -S -n app.pulsedeck/.WidgetStudio');time.sleep(7);T(TAB[tab],1259,4)
    for i in range(swipes): sh('input swipe 900 1475 230 1475 900');time.sleep(2)
    T((170,432,694,950)[k],1475,6);sh('input tap 888 218');time.sleep(5);p=find('Add to home screen')
    if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(7)
    last();log(tab,swipes,k,'pin',bool(p),'moving',moving(8));shot(f'h_{tab[:2]}{swipes}{k}')

def page(n,w=3): time.sleep(w);shot(n)
log('install 2.8',sh('!adb install test/pd28.apk')[-10:].strip());time.sleep(35);sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(20);log(sh('dumpsys activity top | grep ACTIVITY | tail -1').strip())
pin(kick);last();log('2.8 widget',moving(8));shot('a_old_widget')
sh('logcat -c');t=S.run('adb install -r test/pd2.apk',shell=True,capture_output=True,text=True);log('UPDATE:',t.stdout.strip()[-10:],t.stderr[-200:],ver());time.sleep(12);last();log('old widget still moving',moving(8));shot('a_after')
sh('am start -n app.pulsedeck/.Dashboard');page('b_home',9);log('home moving',moving(6));log('resolve',sh('cmd package resolve-activity --brief -c android.intent.category.LAUNCHER app.pulsedeck').split())

def saver(on):
    if on: sh('dumpsys battery unplug');sh('settings put global low_power 1')
    else: sh('settings put global low_power 0');sh('dumpsys battery reset')
    time.sleep(3)
saver(1);sh('am start -S -n app.pulsedeck/.Dashboard');time.sleep(8)
sh('input swipe 540 1900 540 700 400');page('b_home2',2)
tap('Apps');page('c_apps',6);tap('Last used');page('c_ask');tap('Cancel') or tap('CANCEL')
sh('input tap 540 400');sh('input text set');page('c_find');sh('input keyevent BACK');time.sleep(1);p=find('Settings');log('found',p)
if p: sh(f'input tap {p[0]} {p[1]}');page('c_open');sh('input keyevent BACK');time.sleep(1)
sh('appops set app.pulsedeck GET_USAGE_STATS allow');tap('Last used');page('c_recent')
tap('Back');page('b_back')
for t,n in(('Free up memory','d_ram'),('Duplicate files','d_dup'),('Internet speed','d_net'),('Bluetooth and side panel','d_side'),('Phone status widget','d_status')):
    ok=tap(t,2);page(n,4);log(n,ok);sh('input keyevent BACK');time.sleep(2)
sh('appops set app.pulsedeck SYSTEM_ALERT_WINDOW allow');sh('pm grant app.pulsedeck android.permission.BLUETOOTH_CONNECT');sh('am start -n app.pulsedeck/.SideHub')
time.sleep(3);log('panel on',tap('Turn on side panel',2));time.sleep(4);page('g_panel',3);sh('input keyevent HOME');time.sleep(3)
for y in(1100,900,1300,700): sh(f'input swipe 1076 {y} 600 {y} 250');time.sleep(2);shot(f'g_edge{y}')
sh('am start -n app.pulsedeck/.Dashboard');time.sleep(4);tap('Bluetooth and side panel',2);time.sleep(3);tap('Turn off side panel',2);tap('Preview Stickman',2);page('g_prev',3);sh('am stopservice app.pulsedeck/.EdgePanelService')
sh('am start -S -n app.pulsedeck/.Dashboard');time.sleep(6);tap('Change animation');page('e_choose',8)
tap('Creatures');page('e_creatures',9);tap('Storm Bat');page('e_storm',5);tap('Adjust');page('e_adjust',3);tap('Show memory, battery and storage');page('e_info',5)
tap('More options');sh('input swipe 540 1900 540 900 400');page('e_more',3);sh('input swipe 540 1900 540 500 400');page('e_more2',3)
tap('Add to home screen');page('e_pin',4);p=find('Add to home screen');log('pin',p)
if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(7)
saver(0);beat();last();log('new widget moving',moving(8));shot('f_widget')
saver(1);sh('am start -S -n app.pulsedeck/.WidgetStudio');time.sleep(8);tap('Spiders');page('e_spiders',9);tap('Pixel');page('e_pixel',9);tap('Water tank');tap('Adjust');page('e_tank',4);tap('Choose');sh('input swipe 950 1020 150 1020 300');time.sleep(1);tap('Mine');page('e_mine',4);tap('Add your own*');page('e_pick',3);sh('input keyevent BACK')
sh('am start -S -n app.pulsedeck/.Dashboard');time.sleep(6);tap('Phone status widget',2);tap('Add to home screen');time.sleep(3);p=find('Add to home screen');log('pin status',p)
if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(7)
last();shot('f_status');saver(0);tap('Apps');page('f_open_apps',4);last()
beat();last();log('after the timer',moving(8));offon(20);last();log('after screen off',moving(8))
log('warn',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap|TransactionTooLarge|Error inflating RemoteViews" | grep -v Chimera | tail -14'));log('crash',sh('logcat -d -b crash')[-3000:])
