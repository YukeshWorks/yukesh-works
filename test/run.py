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

log(sh('getprop ro.build.version.release'));log('2.1',sh('!adb install test/pd21.apk')[-60:]);log('2.2 over 2.1',sh('!adb install -r test/pd2.apk')[-60:])
log(sh('dumpsys package app.pulsedeck | grep versionName'))
sh('settings put global hide_error_dialogs 1');time.sleep(45);sh('input keyevent HOME');time.sleep(4);sh('logcat -c')
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(9)
def T(x,y,w=2.5): sh(f'input tap {x} {y}');time.sleep(w)
T(122,1259,4);shot('bugs');T(308,1259,4);shot('spiders');T(308,1475);sh('input swipe 950 1475 350 1475 500');time.sleep(2);shot('spiders2')
T(530,1259,4);T(430,1475,4);shot('jelly');T(694,1475);sh('input swipe 800 1475 440 1475 600');time.sleep(2);T(860,1475,3);shot('mecha1');time.sleep(3);shot('mecha2')
sh('input swipe 950 1475 150 1475 500');time.sleep(2);shot('creatures2')
T(530,1259,4);sh('input swipe 700 1475 440 1475 600');time.sleep(2);shot('cr3');T(950,1475,3);shot('yumi1');time.sleep(2);shot('yumi2')
T(888,218,5);p=find('Add to home screen');log('pin',p)
if p: T(*p,6)
sh('input keyevent HOME');time.sleep(8)
for i in range(4): shot(f'home{i}');time.sleep(1.2)
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'))
