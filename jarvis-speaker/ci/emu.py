# Real app on a virtual phone: joins the Windows server as a speaker, then shares its own sound.
import subprocess as sp, time, re, os, json
O='jarvis-speaker/ci/out'; os.makedirs(O,exist_ok=True); P='app.yukeshworks.jarvisspeaker'
def a(*c,**k): return sp.run(['adb',*c],capture_output=True,text=True,timeout=90,**k).stdout
def sh(c): return a('shell',c)
def shot(n): open(f'{O}/{n}.png','wb').write(sp.run(['adb','exec-out','screencap','-p'],capture_output=True).stdout)
def ui():
    sh('uiautomator dump /sdcard/u.xml'); return sh('cat /sdcard/u.xml')
def tap(rx,tries=8):
    for _ in range(tries):
        x=ui()
        for n in re.findall(r'<node [^>]*>',x):
            t=re.search(r' text="([^"]*)"',n).group(1)+'|'+re.search(r'content-desc="([^"]*)"',n).group(1)
            if re.search(rx,t):
                b=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n).group(1)))); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); print('tapped',t); return True
        time.sleep(1)
    print('NOT FOUND',rx,re.findall(r' text="([^"]+)"',ui())); return False
print(a('install','-g','-t','jarvis-speaker/ci/out/app.apk'),a('install','-t','jarvis-speaker/ci/out/tone.apk'))
sh('logcat -c'); K=json.load(open('jarvis-speaker/ci/data/config.json'))['key']
sh(f'am start -n {P}/.Main'); time.sleep(5); shot('1-start')
sh(f"am start -a android.intent.action.VIEW -d 'jspk://10.0.2.2:8090/?k={K}'"); time.sleep(2); tap('Tap to play'); time.sleep(8); shot('2-speaker'); sh('input keyevent 26'); time.sleep(12)
def last(): return open('jarvis-speaker/ci/out/server.txt').read().strip().splitlines()[-1]
print('BEFORE',last())
for i in range(3): sh(f"cmd notification post -S bigtext -t Ping tag{i} 'message {i}'"); time.sleep(3)
time.sleep(9); print('AFTER 3 NOTIFICATIONS',last())
print('call',a('emu','gsm','call','5551234')); time.sleep(5); print(a('emu','gsm','accept','5551234')); sh('input keyevent 5'); time.sleep(7); print('mode',re.findall(r'mMode[^\n]*|Audio mode[^\n]*|- mode[^\n]*',sh('dumpsys audio'))[:3]); print('DURING CALL',last()); a('emu','gsm','cancel','5551234'); time.sleep(14); print('AFTER CALL',last()); sh('input keyevent 3'); sh('input keyevent 224'); sh('wm dismiss-keyguard'); sh(f'am start -n {P}/.Main'); time.sleep(2); shot('3-after-screen-off'); tap('^\\|?Stop|Stop$'); time.sleep(2)
print('--- HOST'); sh('am start -n app.yukeshworks.tone/.T'); time.sleep(2); sh(f'am start -n {P}/.Main'); time.sleep(2)
print('music before',re.findall(r'volume is \S+',sh('cmd media_session volume --stream 3 --get'))); tap('Share this phone'); time.sleep(3); shot('4-consent')
if not tap('^(Start now|Start recording|Start|Share screen)\\|',5): shot('4b')
time.sleep(6); shot('5-sharing'); [sh('input keyevent 3'), sh('input keyevent 24'), time.sleep(2)]; print('after volume key outside the app:',re.findall(r'volume is \S+',sh('cmd media_session volume --stream 3 --get'))); sh(f'am start -n {P}/.Main'); time.sleep(2); print('music while sharing',re.findall(r'volume is \S+',sh('cmd media_session volume --stream 3 --get')))
key=re.search(r'name="key">(\w+)',sh(f'run-as {P} cat shared_prefs/s.xml')); print('key',bool(key)); a('forward','tcp:9092','tcp:8092')
if key: x=sp.Popen(['node','jarvis-speaker/ci/listen.cjs',key.group(1)],stdout=sp.PIPE,stderr=sp.STDOUT,text=True); time.sleep(5); shot('6-joined'); print(x.communicate()[0])
tap('Match all'); time.sleep(16); shot('7-match'); tap('Stop'); time.sleep(2); print('music after',re.findall(r'volume is \S+',sh('cmd media_session volume --stream 3 --get'))); shot('8-end')
print(sh('logcat -d -b crash | tail -40')); print('\n'.join(l for l in sh('logcat -d').splitlines() if 'yukeshworks' in l and (' E ' in l or ' W ' in l))[-4000:])
