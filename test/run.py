import subprocess as S,time,os,json,re
os.makedirs('shots',exist_ok=True);L=open('shots/log.txt','w')
def log(*a): print(*a,flush=True);print(*a,file=L,flush=True)
def adb(c,t=90):
    try:return S.run('adb '+c,shell=True,capture_output=True,text=True,timeout=t).stdout
    except Exception as e:return 'ERR '+str(e)
sh=lambda c:adb('shell '+c)
def shot(n): S.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
def rec(n,sec=8): sh(f'screenrecord --time-limit {sec} --bit-rate 12000000 /sdcard/{n}.mp4');adb(f'pull /sdcard/{n}.mp4 shots/{n}.mp4')
def draft(**k):
    j=json.dumps(k,separators=(',',':')).replace('"','&quot;')
    open('p.xml','w').write(f"<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n<string name=\"draft\">{j}</string>\n</map>\n")
    sh('am force-stop app.pulsedeck');d='/data/data/app.pulsedeck/shared_prefs';u=sh('stat -c %u /data/data/app.pulsedeck').strip()
    sh(f'mkdir -p {d}');adb(f'push p.xml {d}/anim_widgets.xml');sh(f'chown -R {u}:{u} {d}');sh(f'restorecon -R {d}')
def T(x,y,w=2): sh(f'input tap {x} {y}');time.sleep(w)
adb('root');time.sleep(4);adb('wait-for-device');log('install',adb('install test/pd.apk'));sh('settings put global hide_error_dialogs 1');time.sleep(30)
sh('logcat -c');sh('am start -n app.pulsedeck/.Dashboard');time.sleep(5)
def find(t):
    sh('uiautomator dump /sdcard/u.xml');x=sh('cat /sdcard/u.xml')
    m=re.search(r'<node [^>]*text="'+t+r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x)
    return m and ((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2)
cases=[('a',dict(src='kick_a',gl='#4cc9f0',stats=False)),('b',dict(src='kick_b',stats=True,size=100)),('swing',dict(src='kick_b',mo='swing',gl='#ff3fa8',stats=False)),('old',dict(src='boxer',gl='#4cc9f0',mo='bounce',stats=False))]
for n,c in cases:
    draft(**c);t=time.time();sh('am start -W -n app.pulsedeck/.WidgetStudio');time.sleep(6);shot('studio_'+n)
    if n in 'ab': rec('studio_'+n)
    if n in ('a','b'):
        T(888,218,5);p=find('Add to home screen') or find('Add automatically') or find('Add');log(n,'pin',p)
        if p: T(*p,6)
        sh('input keyevent HOME');time.sleep(8);shot('home_'+n);rec('home_'+n)
log('ids',sh('dumpsys appwidget | grep -iE "bitmap|views=" | head'))
log('mem',sh('dumpsys meminfo com.google.android.apps.nexuslauncher | grep -E "TOTAL PSS|Graphics|Native Heap"'))
sh('input keyevent SLEEP');time.sleep(3);sh('input keyevent WAKEUP');time.sleep(1);sh('wm dismiss-keyguard');time.sleep(6);sh('input keyevent HOME');time.sleep(2);rec('home_wake',5)
log('crash',sh('logcat -d -b crash')[-4000:]);log('pd',S.run('adb logcat -d | grep -E " PulseDeck|exceeds maximum bitmap|OutOfMemory|TransactionTooLarge" | tail -20',shell=True,capture_output=True,text=True).stdout)
