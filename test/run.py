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
sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(8);shot('00')
for g in('Bugs','Spiders','Creatures','People','Moods','Pixel','More'):
    p=find(g)
    if not p: sh('input swipe 900 1259 300 1259 300');time.sleep(1);p=find(g)
    log(g,p)
    if p:
        sh(f'input tap {p[0]} {p[1]}');time.sleep(4);shot('g_'+g)
        log([m for m in re.findall(r'content-desc="([^"]+)"',dump())][:12])
for i in range(3): sh('input swipe 200 1259 950 1259 200');time.sleep(.5)
for g,n in(('Bugs','Lumen'),('Bugs','Volt'),('Spiders','Pulse'),('Spiders','Cyber Centipede')):
    if not find(g): sh('input swipe 200 1259 950 1259 200');time.sleep(1)
    tap(g);tap(n);time.sleep(2);shot('s_'+n.split()[0])
    if n=='Lumen':
        sh('input tap 888 218');time.sleep(5);shot('pin')
        for t in('Add to home screen','Add*automatically','Add'):
            p=find(t)
            if p: sh(f'input tap {p[0]} {p[1]}');time.sleep(6);log('pinned',t);break
        sh('input keyevent HOME');time.sleep(8);shot('home1');time.sleep(.5);shot('home2');sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(5)
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'))
