// JARVIS Speaker: every phone that scans the code plays whatever this PC is playing, all together.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');
const QRCode = require('qrcode'), { WebSocketServer } = require('ws');
const PORT = Number(process.env.PORT) || 8090, DELAY = 1000; // ms every phone waits: room for slow phones and weak signal, so all start each sound together
const PUB = path.join(__dirname, 'public'), DATA = process.env.JSPK_DATA || __dirname, CFG = path.join(DATA, 'config.json');
fs.mkdirSync(DATA, { recursive: true });
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(CFG, 'utf8')); } catch {}
if (!cfg.key) { cfg.key = crypto.randomBytes(5).toString('hex'); fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2)); }
const now = () => Number(process.hrtime.bigint()) / 1e6;
const log = (...a) => { const l = new Date().toLocaleTimeString() + '  ' + a.join(' '); console.log(l); fs.appendFile(path.join(DATA, 'log.txt'), l + '\n', () => {}); };
try { if (fs.statSync(path.join(DATA, 'log.txt')).size > 1e6) fs.unlinkSync(path.join(DATA, 'log.txt')); } catch {}

// Phones notice a new version by themselves and refresh; pages too old to do that are turned away.
const VER = crypto.createHash('md5').update(fs.readFileSync(path.join(PUB, 'phone.html'))).update(fs.readFileSync(path.join(PUB, 'sync.js'))).digest('hex').slice(0, 8);
const info = { tap: false, lastSound: 0, peak: 0, opened: 0, self: 0, wifi: '', hotspot: '', hotspotOn: null };
const phones = new Set();
const status = () => ({ phones: phones.size, sound: now() - info.lastSound < 1500, tap: info.tap, opened: info.opened, matching: match.busy, match: match.text, v: VER });

// --- the PC's sound ---
let tap = null, buf = Buffer.alloc(0), t = null;
function startTap() {
  const exe = process.env.TAP || path.join(__dirname, 'SoundTap.exe');
  tap = exe.endsWith('.js') ? spawn(process.execPath, [exe]) : spawn(exe, [], { windowsHide: true });
  tap.stdin.on('error', () => {}); tap.on('error', e => log('Sound reader could not start:', e.message));
  tap.stderr.on('data', d => { info.tap = /Listening/.test(d) || info.tap; log(String(d).trim()); });
  tap.stdout.on('data', d => {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 16) { const len = buf.readInt32LE(0); if (buf.length < 16 + len) break; chunk(Number(buf.readBigInt64LE(4)) / 1e4, buf.readInt32LE(12), buf.subarray(16, 16 + len)); buf = buf.subarray(16 + len); }
  });
  tap.on('close', () => { info.tap = false; buf = Buffer.alloc(0); if (!closing) setTimeout(startTap, 1500); });
  setMute();
}
function chunk(at, rate, pcm) {
  const len = pcm.length / 4 / rate * 1000; let seen = at; if (Math.abs(seen - now()) > 2000) seen = now() - len;
  t = t === null || Math.abs(seen - t) > 80 ? seen : t + (seen - t) * .02;
  let peak = 0; for (let i = 0; i + 1 < pcm.length; i += 32) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  info.peak = peak; if (peak > 60) info.lastSound = now();
  if (!match.busy && phones.size) { const mono = new Int16Array(pcm.length / 4); for (let i = 0; i < mono.length; i++) mono[i] = (pcm.readInt16LE(i * 4) + pcm.readInt16LE(i * 4 + 2)) >> 1; emit(phones, t, rate, mono); }
  t += len;
}
function emit(list, at, rate, mono) { // one phone is one speaker, so mono: half the data, better at a distance
  const o = Buffer.allocUnsafe(16 + mono.length * 2); o.writeDoubleLE(at, 0); o.writeUInt32LE(rate, 8); o.writeUInt32LE(DELAY, 12);
  for (let i = 0; i < mono.length; i++) o.writeInt16LE(mono[i], 16 + i * 2);
  for (const c of list) if (c.readyState === 1 && c.bufferedAmount < 70000) c.send(o); // a weak phone skips instead of holding others back
}

// --- Match: each phone beeps in turn, this PC's microphone hears the real delay, and every phone is moved into line ---
const match = { busy: false, text: '' }, { sweep, findSweep } = require('./match.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const note = x => { match.text = x; log('Match:', x); tellAll(); };
function openMic() {
  const exe = process.env.MIC || path.join(__dirname, 'SoundTap.exe');
  const p = exe.endsWith('.js') ? spawn(process.execPath, [exe]) : spawn(exe, ['mic'], { windowsHide: true });
  const got = []; let b = Buffer.alloc(0); p.on('error', () => {}); p.stdin.on('error', () => {}); p.stderr.on('data', d => log(String(d).trim()));
  p.stdout.on('data', d => { b = Buffer.concat([b, d]); while (b.length >= 16) { const len = b.readInt32LE(0); if (b.length < 16 + len) break; const rate = b.readInt32LE(12), x = new Float32Array(len / 4); for (let i = 0; i < x.length; i++) x[i] = (b.readInt16LE(16 + i * 4) + b.readInt16LE(18 + i * 4)) / 65536; let at = Number(b.readBigInt64LE(4)) / 1e4; if (Math.abs(at - now()) > 5000) at = now() - x.length / rate * 1000; got.push({ at, rate, x }); b = b.subarray(16 + len); } });
  return { got, stop() { try { p.stdin.end(); } catch {} setTimeout(() => p.kill(), 500); } };
}
// A phone with the app can do the listening: its microphone is often better than a laptop's.
let earFrames = null;
function phoneEar(ws, ms) { const got = earFrames = { ws, got: [] }; ws.send(JSON.stringify({ listen: ms })); return { got: got.got, phone: true, stop() { earFrames = null; } }; }
async function matchPhones(ear) {
  if (match.busy) return;
  const list = [...phones]; if (list.length < 2) return note('Connect at least two phones first.');
  match.busy = true; note(ear ? 'Matching. Each phone beeps three times. Keep them close together.' : 'Matching. Each phone beeps three times. Keep them near the laptop.');
  const mic = ear ? phoneEar(ear, 1600 + list.length * 3600 + DELAY + 900) : openMic();
  try {
    for (const c of list) c.send(JSON.stringify({ trim: 0 }));
    const R = 48000, N = 2400, GAP = 1200, ROUNDS = 3, beep = sweep(R), slots = list.length * ROUNDS, T0 = now() + 100, lead = 1500, end = lead + slots * GAP;
    for (let k = 0; k * 50 < end; k++) {
      const at = T0 + k * 50, slot = Math.floor((k * 50 - lead) / GAP), from = ((k * 50 - lead) - slot * GAP) / 50 * N; while (now() < at + 50) await wait(5);
      const quiet = new Int16Array(N);
      list.forEach((c, i) => { let x = quiet; if (slot >= 0 && slot % list.length === i && from < beep.length) { x = new Int16Array(N); for (let j = 0; j < N && from + j < beep.length; j++) x[j] = beep[from + j] * 26000; } emit([c], at, R, x); });
    }
    await wait(DELAY + 900);
    const loud = mic.got.reduce((m, g) => g.x.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0); log(`Microphone pieces: ${mic.got.length}, loudest: ${loud.toFixed(5)}`);
    if (mic.phone && loud < 2e-4) return note('That phone’s microphone gave no sound. Allow the microphone, then try again.');
    if (!mic.got.length) return note('The laptop’s microphone did not start. Close other apps that use it, then try again.');
    if (loud < 2e-4) return note('The laptop’s microphone is switched off. Press the key with the microphone picture on the laptop, then try again.');
    const late = list.map((c, i) => { const v = []; for (let r = 0; r < ROUNDS; r++) { const due = T0 + lead + (r * list.length + i) * GAP + DELAY, f = findSweep(mic.got, due - 560, due + 560); if (f) v.push(f.at - due); } v.sort((a, b) => a - b); const m = v[v.length >> 1]; const near = v.filter(x => Math.abs(x - m) < 15); return near.length >= 2 ? near.reduce((a, b) => a + b) / near.length : null; });
    log('Match delays (ms):', list.map((c, i) => `${c.ip} ${late[i] === null ? 'not heard' : late[i].toFixed(1)}`).join(', '));
    const ok = late.filter(x => x !== null).sort((a, b) => a - b); if (ok.length < 2) return note('I could not hear the phones. Turn their volume up, put them near the laptop, and try again.');
    const mid = (ok[0] + ok[ok.length - 1]) / 2;
    list.forEach((c, i) => { if (late[i] !== null && c.readyState === 1) c.send(JSON.stringify({ trim: Math.round((mid - late[i]) * 10) / 10 })); });
    note(ok.length === list.length ? `All ${ok.length} phones are matched.` : `${ok.length} of ${list.length} phones matched. Turn up the quiet one and try again.`);
  } catch (e) { note('Matching stopped. Try again.'); log(e.message); } finally { mic.stop(); match.busy = false; t = null; tellAll(); }
}
const say = c => { try { tap?.stdin.write(c + '\n'); } catch {} };
const setMute = () => say(phones.size ? 'mute' : 'unmute');

// --- web pages ---
// The PC can be on a Wi-Fi and run its own hotspot at once. Each network needs its own address, so each gets its own code.
const HOTSPOT = '192.168.137.1';
function networks() {
  const all = Object.entries(os.networkInterfaces()).flatMap(([name, a]) => a.map(x => ({ name, ...x }))).filter(x => x.family === 'IPv4' && !x.internal && !/^(169\.254|192\.168\.56)\./.test(x.address) && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(x.name));
  const list = all.filter(x => x.address !== HOTSPOT || info.hotspotOn !== false).map(x => ({ ip: x.address, own: x.address === HOTSPOT, name: x.address === HOTSPOT ? info.hotspot || 'this PC’s hotspot' : /^(wi-?fi|wlan)/i.test(x.name) ? info.wifi || 'this PC’s Wi-Fi' : x.name }));
  return list.sort((p, q) => q.own - p.own).slice(0, 3).map(n => ({ ...n, link: `http://${n.ip}:${PORT}/?k=${cfg.key}` }));
}
const isLocal = r => /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(r.socket.remoteAddress || '') && /^(localhost|127\.0\.0\.1):/.test(r.headers.host || '');
// The PC must never be one of its own speakers: it would replay its own sound late.
const isSelf = r => { if (process.env.ALLOW_SELF) return false; const a = (r.socket.remoteAddress || '').replace('::ffff:', ''); return a === '::1' || a.startsWith('127.') || Object.values(os.networkInterfaces()).flat().some(x => x.address === a); };
const okKey = u => { const a = Buffer.from(u.searchParams.get('k') || ''), b = Buffer.from(cfg.key); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const file = (res, f) => { res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] + '; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(fs.readFileSync(path.join(PUB, f))); };
const json = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const server = http.createServer(async (req, res) => {
  try {
    const p = new URL(req.url, 'http://x').pathname, local = isLocal(req);
    if (req.method === 'POST' && p === '/api/match' && local && /^http:\/\/(localhost|127\.0\.0\.1):/.test(req.headers.origin || '')) { matchPhones(); return json(res, 200, {}); }
    if (req.method === 'POST' && p === '/api/quit' && local && /^http:\/\/(localhost|127\.0\.0\.1):/.test(req.headers.origin || '')) { json(res, 200, {}); return bye(); }
    if (req.method !== 'GET') return json(res, 404, {});
    if (p === '/') { if (isSelf(req)) { res.writeHead(302, { Location: `http://localhost:${PORT}/player` }); return res.end(); } info.opened++; log('Phone opened the page:', req.socket.remoteAddress, (String(req.headers['user-agent']).match(/\(([^)]*)\)/) || [])[1] || ''); return file(res, 'phone.html'); }
    if (p === '/sync.js') return file(res, 'sync.js');
    if (p === '/player' && local) return file(res, 'pc.html');
    if (p === '/api/pc' && local) return json(res, 200, { ...status(), peak: info.peak, networks: await Promise.all(networks().map(async n => ({ ...n, qr: await QRCode.toDataURL(n.link, { margin: 2, width: 640 }) }))) });
    json(res, 404, {});
  } catch { if (!res.headersSent) json(res, 400, {}); }
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 65536, perMessageDeflate: false });
server.on('upgrade', (req, sock, head) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname !== '/ws' || req.headers.origin !== `http://${req.headers.host}` || !okKey(u) || !u.searchParams.has('v') || isSelf(req)) return sock.destroy();
  sock.setNoDelay(true);
  wss.handleUpgrade(req, sock, head, ws => {
    phones.add(ws); ws.alive = true; ws.ip = req.socket.remoteAddress; if (!match.busy) match.text = ''; log('Speaker joined:', req.socket.remoteAddress, `(${phones.size} on)`); setMute(); tellAll();
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('close', (code, why) => { phones.delete(ws); log('Speaker left:', req.socket.remoteAddress, `code ${code} ${why}`, `(${phones.size} on)`); setMute(); tellAll(); });
    ws.on('message', (d, bin) => { if (bin) { if (earFrames && earFrames.ws === ws && d.length > 16 && earFrames.got.length < 2000) { const x = new Float32Array((d.length - 16) >> 1); for (let i = 0; i < x.length; i++) x[i] = d.readInt16LE(16 + i * 2) / 32768; earFrames.got.push({ at: d.readDoubleLE(0), rate: d.readUInt32LE(8), x }); } return; } let m; try { m = JSON.parse(d); } catch { return; }
      if (typeof m.p === 'number') ws.send(JSON.stringify({ p: m.p, s: now() }));
      if (m.do === 'match') matchPhones(m.ear === true ? ws : null);
      if (m.do === 'play' || m.do === 'next') say(m.do);
      if (m.stats) log('Speaker report:', req.socket.remoteAddress, JSON.stringify(m.stats).slice(0, 400)); });
  });
});
const tellAll = () => { const s = JSON.stringify({ st: status() }); for (const c of phones) if (c.readyState === 1) c.send(s); };
setInterval(tellAll, 1500);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 8000);

function readWifi() { // network names, shown above each code
  if (process.platform !== 'win32') return;
  const script = `$w=(Get-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -EA SilentlyContinue).Name; $s='';$on=$null
try{$null=[Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager,Windows.Networking.NetworkOperators,ContentType=WindowsRuntime];$null=[Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]
$m=[Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile([Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile());$on=([string]$m.TetheringOperationalState -eq 'On');$s=$m.GetCurrentAccessPointConfiguration().Ssid}catch{}
@{w=[string]$w;s=[string]$s;on=$on}|ConvertTo-Json -Compress`;
  let out = ''; const p = spawn('powershell.exe', ['-NoProfile', '-Command', script], { windowsHide: true });
  p.on('error', () => {}); p.stdout.on('data', d => out += d);
  p.on('close', () => { try { const j = JSON.parse(out); info.wifi = j.w.slice(0, 60); info.hotspot = j.s.slice(0, 60); info.hotspotOn = j.on; } catch {} });
}
readWifi(); setInterval(readWifi, 30000);
function openPc() {
  if (process.env.NO_PLAYER || process.env.JSPK_LAUNCHER) return;
  const exe = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(f => fs.existsSync(f));
  if (exe) spawn(exe, [`--app=http://localhost:${PORT}/player`, `--user-data-dir=${path.join(DATA, 'player-profile')}`, '--no-first-run', '--no-default-browser-check', '--window-size=900,760'], { detached: true, stdio: 'ignore' }).unref();
}
let closing = false;
const bye = () => { closing = true; try { tap?.stdin.end(); } catch {} setTimeout(() => process.exit(0), 300); }; // gives the PC its own sound back
process.on('SIGINT', bye); process.on('SIGHUP', bye); process.on('SIGTERM', bye);
server.on('error', e => { if (e.code === 'EADDRINUSE') { if (process.env.JSPK_LAUNCHER) process.exit(3); console.log('Already running. Opening the window.'); openPc(); setTimeout(() => process.exit(0), 1500); } else throw e; });
server.listen(PORT, '0.0.0.0', () => { log('JARVIS Speaker is on:', networks().map(n => n.link).join('  ')); startTap(); openPc(); announce(); });
if (process.env.JSPK_LAUNCHER) { process.stdin.resume(); process.stdin.on('end', bye); process.stdin.on('error', bye); }

// Tells phones with the app where this PC is, so nobody types or scans anything.
function announce() {
  const s = require('dgram').createSocket({ type: 'udp4', reuseAddr: true }); s.on('error', e => log('Announce:', e.message)); if (!cfg.id) { cfg.id = crypto.randomBytes(4).toString('hex'); fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2)); }
  const m = Buffer.from('JSPK1' + JSON.stringify({ name: os.hostname(), port: PORT, k: cfg.key, id: cfg.id }));
  s.bind(0, () => { s.setBroadcast(true); const go = () => { const to = new Set(['255.255.255.255']); for (const x of Object.values(os.networkInterfaces()).flat()) if (x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.')) { const a = x.address.split('.'), n = x.netmask.split('.'); to.add(a.map((v, i) => (v & n[i]) | (~n[i] & 255)).join('.')); } for (const a of to) s.send(m, 8091, a, () => {}); }; go(); setInterval(go, 1000); });
}
