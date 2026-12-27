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
adb('install old.apk');log('old',sh(f'dumpsys package {P} | grep versionName'))
u=media('scan.pdf','file');log(view(u,'application/pdf')[-80:]);shot('old-pdf');log('old shows',dump()[:300]);launch();a=dump();shot('old-home');log('old home',a[:500])
r=adb('install -r new.apk');ok('1.3.0 installs over 1.2.0','Success' in r,r[-60:]);v=sh(f'dumpsys package {P} | grep versionName');ok('version','1.3.0' in v,v)
launch();b=dump();shot('new-home');log('new home',b[:500]);ok('opened file is still listed',('scan' in a)==('scan' in b) and len(b)>40)
u=media('photo.jpg','images/media')
r=sh(f'cmd package query-activities --brief -a android.intent.action.VIEW -d {u} -t image/jpeg');ok('listed as an app that opens pictures',P in r)
view(u,'image/jpeg');b=dump();shot('picture');ok('opened picture shows','photo' in b.lower(),b[:300])
c=sh('logcat -d | grep -A12 -E "FATAL EXCEPTION|ANR in"');ok('no crash','docuflow' not in c,c[:800])
adb('uninstall '+P);r=adb('install unlocked.apk');log('unlocked copy',r[-60:])
p=start()
ok('phone text reader present',p.js("typeof window.PaperBridge?.ocr")=='function');shot('unlocked-home')
for f,w in dict([('mixed.pdf','zebrafish'),('scan.pdf','marigold'),('photo.jpg','marigold'),('report.docx','zebrafish'),('talk.pptx','penguin'),('book.xlsx','penguin')]).items():
    b=base64.b64encode(open('test/fx/'+f,'rb').read()).decode()
    t=p.js(f"(async()=>{{const B=await __app.mods.B();return (await B.readBlocks({{name:'{f}',data:Uint8Array.from(atob('{b}'),c=>c.charCodeAt(0))}},async()=>{{}})).blocks.map(x=>x.t).join(' | ')}})()")
    ok('words in '+f,w in str(t).lower(),str(t)[:300])
p.w.close()
c=sh('logcat -d | grep -A12 -E "FATAL EXCEPTION|ANR in"');ok('no crash','docuflow' not in c,c[:800])
log('RESULT','ALL PASSED' if not bad else bad)
