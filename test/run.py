import subprocess as S,time,json,base64,re,urllib.request,websocket
import os;os.makedirs('shots',exist_ok=True);L=open('shots/log.txt','w');bad=[]
def log(*a): print(*a,flush=True);print(*a,file=L,flush=True)
def adb(c,t=120): 
    r=S.run('adb '+c,shell=True,capture_output=True,text=True,timeout=t);return (r.stdout+r.stderr).strip()
def sh(c): return adb(f"shell '{c}'")
def ok(n,v,x=''):
    log('ok  ' if v else 'FAIL',n,x)
    if not v: bad.append(n)
P='app.docuflow.suite'
class Page:
    def __init__(s):
        for _ in range(30):
            pid=sh('pidof '+P)
            if pid:
                adb(f'forward tcp:9333 localabstract:webview_devtools_remote_{pid.split()[0]}')
                try:
                    t=json.load(urllib.request.urlopen('http://localhost:9333/json',timeout=5));t=[x for x in t if x['type']=='page']
                    if t: s.w=websocket.create_connection(t[0]['webSocketDebuggerUrl'],suppress_origin=True,timeout=90);s.i=0;return
                except Exception as e: s.e=e
            time.sleep(1)
        log('no web page',getattr(s,'e','not running'),'pid',sh('pidof '+P),sh('cat /proc/net/unix | grep -i devtools')[:500],sh(f'dumpsys package {P} | grep -i flags')[:300],adb('forward --list'));raise SystemExit(1)
    def js(s,e):
        s.i+=1;s.w.send(json.dumps({'id':s.i,'method':'Runtime.evaluate','params':{'expression':e,'awaitPromise':True,'returnByValue':True}}))
        while True:
            r=json.loads(s.w.recv())
            if r.get('id')==s.i: r=r['result'];return r['result'].get('value') if 'exceptionDetails' not in r else 'ERR '+json.dumps(r['exceptionDetails'])[:600]
def start():
    log(sh(f'am start -W -n {P}/app.docuflow.engine.WorkspaceActivity')[-120:]);time.sleep(6);p=Page()
    for _ in range(40):
        if p.js('!!window.__ready') is True: break
        time.sleep(1)
    return p
def shot(n): S.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
adb('root');time.sleep(3);adb('wait-for-device');sh('settings put global hide_error_dialogs 1');sh('settings put secure anr_show_background 0');time.sleep(35)
for t in ('Wait','Close app'):
    x=(sh('uiautomator dump /sdcard/u.xml'),sh('cat /sdcard/u.xml'))[1];m=re.search('text="'+t+'"[^>]*bounds="\\[(\\d+),(\\d+)\\]',x)
    if m: sh(f'input tap {int(m[1])+20} {int(m[2])+20}');time.sleep(3)
sh('logcat -c')

def dump():
    for _ in range(4):
        sh('uiautomator dump /sdcard/u.xml');x=sh('cat /sdcard/u.xml')
        if '<node' in x: break
        time.sleep(2)
    return ' / '.join(t for t in re.findall(r'(?:text|content-desc)="([^"]+)"',x))
def media(f,kind):
    d='/sdcard/Pictures/' if kind=='images' else '/sdcard/Download/'
    adb(f'push test/fx/{f} {d}{f}');log(sh(f'content call --uri content://media --method scan_volume --arg external_primary')[:120]);time.sleep(3)
    q=sh(f'content query --uri content://media/external/{kind} --projection _id:_display_name | grep {f}');m=re.search(r'_id=(\d+), _display_name='+re.escape(f),q);return f'content://media/external/{kind}/'+m[1] if m else log('no media',q[:300])
def view(u,t): r=sh(f'am start -W -a android.intent.action.VIEW -d {u} -t {t} --grant-read-uri-permission -n {P}/app.docuflow.MainActivity');time.sleep(9);return r
def launch(): sh(f'am force-stop {P}');sh(f'monkey -p {P} -c android.intent.category.LAUNCHER 1');time.sleep(14)
def user(on): adb('unroot' if on else 'root');time.sleep(4);adb('wait-for-device');time.sleep(2)
def errs(): log('  log:',sh('logcat -d | grep -iE "docuflow|UriGrants|Permission Denial" | grep -viE "ActivityTaskManager: (START|Displayed)|PackageManager" | tail -6')[:900])
adb('install old.apk')
u=media('scan.pdf','file');w=media('photo.jpg','images/media')
p=start();b=base64.b64encode(open('test/fx/report.docx','rb').read()).decode()
log('save in 1.2.0',p.js(f"__app.store.write('kept.docx',Uint8Array.from(atob('{b}'),c=>c.charCodeAt(0))).then(()=>'saved')"));p.w.close()
user(True);log(view(u,'application/pdf')[-60:]);a=dump();shot('old-pdf');ok('1.2.0 opens a PDF from another app','scan' in a.lower(),a[:200]);errs();launch();a=dump();log('old home',a[:300])
r=adb('install -r new.apk');ok('1.3.0 installs over 1.2.0','Success' in r,r[-60:])
launch();b=dump();shot('new-home');log('new home',b[:300]);ok('files saved in 1.2.0 are still listed','kept' in b and 'Start with a file' not in b)
view(w,'image/jpeg');b=dump();shot('picture');ok('opened picture shows','photo' in b.lower(),b[:300]);errs()
user(False)
p=start();ok('saved file unchanged',p.js("__app.store.read('kept.docx').then(u=>u.length)")==os.path.getsize('test/fx/report.docx'));p.w.close()
c=sh('logcat -d | grep -A12 -E "FATAL EXCEPTION|ANR in"');ok('no crash','docuflow' not in c,c[:800])
log('RESULT','ALL PASSED' if not bad else bad)
