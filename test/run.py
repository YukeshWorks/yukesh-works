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
log('install 2.4',sh('!adb install test/pd24.apk')[-10:].strip());time.sleep(30)
pin(kick);last();log('2.4 widget',moving())
t=S.run('adb install -r test/pd2.apk',shell=True,capture_output=True,text=True);log('UPDATE to 2.5:',t.stdout.strip()[-10:],t.stderr[-200:],ver());time.sleep(12);last();log('widget still moving',moving())
sh('mkdir -p /sdcard/Documents');sh('!adb push test/doc_scan.dat /sdcard/Documents/doc_photo.dat');sh('!adb push test/mygreen.gif /sdcard/Documents/doc_anim.gif')
S.run('adb shell mkdir -p /sdcard/Documents; adb push test/doc_scan.dat /sdcard/Documents/doc_photo.dat; adb push test/mygreen.gif /sdcard/Documents/doc_anim.gif',shell=True);log(S.run('adb shell ls -la /sdcard/Documents',shell=True,capture_output=True,text=True));time.sleep(3)
def add(row,file):
    sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(9);T(540,1014,4);shot('p_dialog_'+file[:6]);p=find(row)
    log('dialog row',p)
    if p: T(p[0],p[1],5)
    else:
        for k in range(2): sh('input keyevent DPAD_DOWN')
        sh('input keyevent ENTER');time.sleep(5)
    shot('p_files_'+file[4:8]);x=dump();log('screen:',sorted(set(re.findall(r'text="([^"]{2,40})"',x)))[:25]);p=find(file,x);log(file,p)
    if p: T(p[0],p[1],8)
    shot('p_done_'+file[4:8])
add('Files (Documents, Downloads, any folder)','doc_photo.dat')
add('Files (Documents, Downloads, any folder)','doc_anim.gif')
pin();last();shot('p_home');log('own GIF widget moving',moving())
log('crash',sh('logcat -d -b crash')[-3000:])
