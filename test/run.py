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

import json
log(sh('getprop ro.build.version.release'),sh('wm size'),sh('wm density'))
log('2.0',sh('!adb install test/pd20.apk'));log('2.1 over 2.0',sh('!adb install -r test/pd2.apk'));log(sh('dumpsys package app.pulsedeck | grep -E "versionName|INTERNET"'))
log(sh('!adb root'));time.sleep(5);sh('!adb wait-for-device');sh('settings put global hide_error_dialogs 1');time.sleep(35);sh('input keyevent HOME');time.sleep(4)
def T(x,y,w=2): sh(f'input tap {x} {y}');time.sleep(w)
P='/data/data/app.pulsedeck/shared_prefs/'
def prefs(name,fn):
    sh('am force-stop app.pulsedeck');time.sleep(1);x=sh('cat '+P+name+'.xml')
    if '<map' not in x: x="<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n</map>\n"
    x=re.sub(r'<map ?/>','<map>\n</map>',x);open('/tmp/p.xml','w').write(fn(x));sh('!adb push /tmp/p.xml /data/local/tmp/p.xml')
    sh(f'"U=\$(stat -c %u /data/data/app.pulsedeck); mkdir -p {P}; cp /data/local/tmp/p.xml {P}{name}.xml; chown -R \$U:\$U {P}; chmod 771 {P}; chmod 660 {P}{name}.xml; restorecon -R {P}"')
def put(x,k,v,t='string'):
    x=re.sub(r'\s*<(string|int|long|boolean) name="%s"[^>]*(/>|>[^<]*</string>)'%k,'',x);n=f'<string name="{k}">{v}</string>' if t=='string' else f'<{t} name="{k}" value="{v}" />';return x.replace('</map>','    '+n+'\n</map>')
def draft(src): prefs('anim_widgets',lambda x:put(x,'draft',json.dumps(dict(src=src,pos=4,size=100,speed=100,op=100,rot=0,mo='none',gl='none',key='none',sh='none',cut=40,flip=False,stats=False,front=True)).replace('"','&quot;')))
def pin(n):
    T(888,218,5)
    for t in('Add to home screen','Add*automatically','Add'):
        p=find(t)
        if p: T(*p,5);log('pinned',n,t);return
    log('pin fallback',n);shot('pinfail_'+n);T(800,2200,6)
sh('logcat -c')
for s in ('px_fire','px_tank','px_sand','px_mine','px_run','px_tree','px_rocket','px_home','mech_spider','smith','nyx','ghost'):
    draft(s);sh('am start -n app.pulsedeck/.WidgetStudio');time.sleep(7);shot('st_'+s)
    if s=='px_fire':
        for nm,x in(('people',362),('creatures',578),('pulsedeck',823)): T(x,1259,4);shot('tab_'+nm)
        T(140,1259,2)
    if s=='px_home': T(400,1802,3);sh('input text Coimbatore');time.sleep(1);sh('input keyevent 4');time.sleep(2);shot('city_typed');T(927,1802,9);shot('city_set')
    pin(s)
def pages(n):
    sh('input keyevent HOME');time.sleep(2);sh('input keyevent HOME');time.sleep(4);shot(n+'_0')
    for i in(1,2,3): sh('input swipe 950 1100 120 1100 250');time.sleep(3);shot(f'{n}_{i}')
pages('home_a');log('bounds',re.findall(r'content-desc="([^"]*)"[^>]*bounds="([^"]*)"',dump())[:20])
B='am broadcast -n app.pulsedeck/.AnimWidget -a app.pulsedeck.'
sh('input keyevent HOME');time.sleep(2);sh('input keyevent HOME');time.sleep(2);sh('input swipe 950 1100 120 1100 250');time.sleep(3)
for i in range(3): T(791,520,3)
T(791,1200,4);log('after taps',sh('cat '+P+'pixel.xml'));log('alarms',sh('dumpsys alarm | grep -B1 -A2 "PX_TICK" | head -24'))
sh('dumpsys battery unplug');sh('dumpsys battery set level 34');sh(B+'PX_TICK');time.sleep(6);pages('home_b')
sh('!adb reboot');sh('!adb wait-for-device')
for i in range(60):
    if sh('getprop sys.boot_completed').strip()=='1':break
    time.sleep(3)
time.sleep(60);log(sh('!adb root'));time.sleep(4);sh('input keyevent 82');log('alarms after restart',sh('dumpsys alarm | grep "PX_TICK" | head -6'))
D=time.strftime
def day(n): return D('%Y-%m-%d',time.gmtime(time.time()+n*86400))
prefs('pixel',lambda x:put(put(put(put(put(x,'exam',day(12)),'from',day(-28)),'last',day(-1)),'streak',9,'int'),'end',int(time.time()*1000)-5000,'long'))
sh('dumpsys battery set ac 1');sh('dumpsys battery set level 80');sh('dumpsys battery set status 2');sh(B+'PX_TICK');time.sleep(9);sh(B+'PX_TAP --es src px_tree');time.sleep(3);pages('home_c');log(sh('cat '+P+'pixel.xml'))
log('alarms',sh('dumpsys alarm | grep -A3 "app.pulsedeck" | head -20'))
log('crash',sh('logcat -d -b crash')[-3000:]);log('pd',sh('logcat -d | grep -E " PulseDeck|exceeds maximum bitmap" | tail'))
