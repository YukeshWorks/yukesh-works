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
        raise SystemExit('no web page: '+str(getattr(s,'e','not running')))
    def js(s,e):
        s.i+=1;s.w.send(json.dumps({'id':s.i,'method':'Runtime.evaluate','params':{'expression':e,'awaitPromise':True,'returnByValue':True}}))
        while True:
            r=json.loads(s.w.recv())
            if r.get('id')==s.i: r=r['result'];return r['result'].get('value') if 'exceptionDetails' not in r else 'ERR '+json.dumps(r['exceptionDetails'])[:600]
def start():
    sh(f'monkey -p {P} -c android.intent.category.LAUNCHER 1');time.sleep(5);p=Page()
    for _ in range(40):
        if p.js('!!window.__ready') is True: break
        time.sleep(1)
    return p
def shot(n): S.run(f'adb exec-out screencap -p > shots/{n}.png',shell=True)
adb('root');time.sleep(3);adb('wait-for-device');time.sleep(5);sh('logcat -c')
r=adb('install old.apk');ok('1.2.0 installs','Success' in r,r[-80:])
p=start();b=base64.b64encode(open('test/fx/scan.pdf','rb').read()).decode()
log('save',p.js(f"__app.store.write('kept file.pdf',Uint8Array.from(atob('{b}'),c=>c.charCodeAt(0))).then(()=>'saved')"));p.w.close()
r=adb('install -r new.apk');ok('1.3.0 installs over 1.2.0','Success' in r,r[-80:])
v=sh(f'dumpsys package {P} | grep -E versionName');ok('version','1.3.0' in v,v)
p=start();ok('file saved in 1.2.0 is still there',p.js("__app.store.read('kept file.pdf').then(u=>u.length)")==os.path.getsize('test/fx/scan.pdf'))
ok('phone text reader present',p.js("typeof window.PaperBridge?.ocr")=='function');shot('home')
for f,w in dict([('mixed.pdf','zebrafish'),('scan.pdf','marigold'),('photo.jpg','marigold'),('report.docx','zebrafish'),('talk.pptx','penguin'),('book.xlsx','penguin')]).items():
    b=base64.b64encode(open('test/fx/'+f,'rb').read()).decode()
    t=p.js(f"(async()=>{{const B=await __app.mods.B();return (await B.readBlocks({{name:'{f}',data:Uint8Array.from(atob('{b}'),c=>c.charCodeAt(0))}},async()=>{{}})).blocks.map(x=>x.t).join(' | ')}})()")
    ok('words in '+f,w in str(t).lower(),str(t)[:300])
p.w.close()
adb('push test/fx/photo.jpg /sdcard/Pictures/photo.jpg');sh('content call --uri content://media --method scan_file --arg /sdcard/Pictures/photo.jpg');time.sleep(2)
q=sh('content query --uri content://media/external/images/media --projection _id:_display_name');m=re.search(r'_id=(\d+), _display_name=photo',q);log(q[:200])
if m:
    u='content://media/external/images/media/'+m[1];log(sh(f'cmd package query-activities --brief -a android.intent.action.VIEW -d {u} -t image/jpeg')[:600])
    r=sh(f'am start -W -a android.intent.action.VIEW -d {u} -t image/jpeg --grant-read-uri-permission -n {P}/app.docuflow.MainActivity');log(r[-200:]);time.sleep(6);shot('picture')
    p=Page();t=p.js('document.body.innerText');ok('opened picture shows','photo' in str(t).lower(),str(t)[:200].replace('\n',' / '))
c=sh('logcat -d | grep -A12 -E "FATAL EXCEPTION|ANR in"');ok('no crash','docuflow' not in c,c[:800])
log('RESULT','ALL PASSED' if not bad else bad)
