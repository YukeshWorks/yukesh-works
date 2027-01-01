package app.yukeshworks.jarvisspeaker;
import android.annotation.SuppressLint; import android.app.*; import android.bluetooth.*; import android.content.*; import android.content.pm.*; import android.media.*; import android.media.projection.*; import android.net.wifi.WifiManager; import android.os.*; import android.view.KeyEvent;
import java.io.*; import java.util.*; import jspk.*;
/** Keeps playing and sharing with the screen off. */
@SuppressLint("MissingPermission")
public final class Play extends Service {
  static final UUID BT = UUID.fromString("7d1f6c1e-4b1a-4c55-9f0e-6a5b5c4a5350");
  static volatile Play me; static volatile Runnable ui; static volatile String problem = "";
  enum Mode { OFF, SPEAK, HOST } volatile Mode mode = Mode.OFF;
  Speaker sp; Out out; Host host; Find find; volatile String who = "", note = ""; volatile boolean linked, sound, matching; volatile int phones; volatile int turn;
  PowerManager.WakeLock wl; final List<WifiManager.WifiLock> wf = new ArrayList<>(); MediaProjection mp; BluetoothServerSocket bs; AudioManager am; SharedPreferences pr; Link own;
  static void changed() { Runnable r = ui; if (r != null) new Handler(Looper.getMainLooper()).post(r); }
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onCreate() { me = this; am = (AudioManager) getSystemService(AUDIO_SERVICE); pr = getSharedPreferences("s", 0);
    NotificationChannel c = new NotificationChannel("play", "Playing", NotificationManager.IMPORTANCE_LOW); ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c); }
  Notification note(String t) { PendingIntent o = PendingIntent.getActivity(this, 1, new Intent(this, Main.class), PendingIntent.FLAG_IMMUTABLE), s = PendingIntent.getService(this, 2, new Intent(this, Play.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
    return new Notification.Builder(this, "play").setSmallIcon(R.drawable.ic_note).setContentTitle(t).setContentText("JARVIS Speaker").setContentIntent(o).setOngoing(true).addAction(new Notification.Action.Builder(null, "Stop", s).build()).build(); }
  void front(String t, int type) { if (Build.VERSION.SDK_INT >= 29) startForeground(1, note(t), type); else startForeground(1, note(t)); }
  @Override public int onStartCommand(Intent i, int f, int id) { String a = i == null ? "stop" : String.valueOf(i.getAction()); problem = "";
    try {
      if (a.equals("join")) { String n = i.getStringExtra("name"); front("Playing with " + n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); clear(); mode = Mode.SPEAK; who = n; locks(); speak(i); }
      else if (a.equals("host")) { front("Sharing this phone’s sound", ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION | ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); clear(); mode = Mode.HOST; locks(); share(i.getIntExtra("code", 0), i.<Intent>getParcelableExtra("data")); }
      else { clear(); stopForeground(true); stopSelf(); }
    } catch (Exception e) { problem = "Could not start: " + e.getMessage(); clear(); stopForeground(true); stopSelf(); }
    changed(); return START_NOT_STICKY; }
  void locks() { wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "jspk:play"); wl.acquire(12 * 3600 * 1000L); WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
    int[] kinds = Build.VERSION.SDK_INT >= 29 ? new int[]{ WifiManager.WIFI_MODE_FULL_HIGH_PERF, WifiManager.WIFI_MODE_FULL_LOW_LATENCY } : new int[]{ WifiManager.WIFI_MODE_FULL_HIGH_PERF }; for (int k : kinds) { WifiManager.WifiLock l = w.createWifiLock(k, "jspk" + k); l.acquire(); wf.add(l); } }
  String tag() { return pr.getString("id", ""); }
  volatile String trimKey = "trim";
  /** Each output (phone speaker, earbuds, Bluetooth speaker) keeps its own matching. */
  Out.Moved route(final Speaker s) { final String base = trimKey; return type -> { trimKey = base + (type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER ? "" : ":" + type); s.trim = pr.getFloat(trimKey, 0); }; }
  final BroadcastReceiver volume = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { hush(); } };
  /** While sharing, this phone's early original must stay silent, or it echoes. A volume key then moves the in-time copy instead. */
  void hush() { if (mode != Mode.HOST || !quiet) return; int v = am.getStreamVolume(AudioManager.STREAM_MUSIC); if (v == 0) return; try { am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0); am.adjustStreamVolume(AudioManager.STREAM_ALARM, AudioManager.ADJUST_RAISE, 0); } catch (SecurityException e) { } }
  volatile boolean quiet;
  Speaker make(final String key) { trimKey = key; Speaker s = new Speaker(new Speaker.Watch() {
      public void status(String j) { phones = J.num(j, "phones") == null ? 0 : J.num(j, "phones").intValue(); sound = J.yes(j, "sound"); matching = J.yes(j, "matching"); String m = J.str(j, "match"); note = m == null ? "" : m; linked = true; changed(); }
      public void trim(double ms) { pr.edit().putFloat(trimKey, (float) ms).apply(); }
      public void closed(String why) { linked = false; changed(); }
      public void listen(final int ms) { new Thread(() -> { Speaker q = sp; Link l = cur; if (q == null || l == null) return; try { Mic.listen(am, J.now() + ms, p -> { Double t = q.serverTime(p.at); if (t != null) l.sound(new Frame(t, p.rate, 0, p.x).pack()); }); } catch (Exception e) { } }, "jspk-ear").start(); } });
    s.trim = pr.getFloat(key, 0); return s; }
  volatile Link cur;
  void speak(final Intent i) { sp = make(i.hasExtra("bt") ? "trimBt" : "trim"); out = new Out(sp, AudioAttributes.USAGE_MEDIA, am, route(sp)); out.start(); final int my = ++turn; final Speaker s = sp;
    new Thread(() -> { while (my == turn) { try {
        StreamLink l; if (i.hasExtra("bt")) { BluetoothDevice d = BluetoothAdapter.getDefaultAdapter().getRemoteDevice(i.getStringExtra("bt")); BluetoothSocket k = d.createRfcommSocketToServiceRecord(BT); k.connect(); l = new BtLink(k.getInputStream(), k.getOutputStream(), k, who, s); }
        else l = WsLink.connect(i.getStringExtra("host"), i.getIntExtra("port", 8090), i.getStringExtra("key"), s);
        if (my != turn) { l.close(); return; } final boolean[] up = { true }; cur = l; s.attach(l); l.begin(); linked = true; changed(); int k = 0;
        while (my == turn && linked) { Thread.sleep(200); if (++k % 50 == 0) l.text("{\"stats\":{\"app\":\"1.1\",\"missed\":" + s.missed + ",\"jumps\":" + s.jumps + ",\"err\":" + r1(s.err) + ",\"rtt\":" + r1(s.rtt) + ",\"trim\":" + r1(s.trim) + ",\"lag\":" + r1(out == null ? 0 : out.lag) + ",\"clock\":\"" + (out == null ? "" : out.how) + "\",\"hiccups\":" + (out == null ? 0 : out.hiccups) + ",\"shifts\":" + (out == null || out.clock == null ? 0 : out.clock.shifts) + ",\"level\":" + r1(s.level) + "}}"); }
      } catch (Exception e) { linked = false; } changed(); try { Thread.sleep(900); } catch (InterruptedException e) { } } }, "jspk-join").start(); }
  static double r1(double d) { return Double.isNaN(d) || Double.isInfinite(d) ? 0 : Math.round(d * 10) / 10.0; }
  void share(int code, Intent data) throws Exception {
    if (Build.VERSION.SDK_INT < 29) throw new Exception("sharing needs Android 10 or newer"); mp = ((MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE)).getMediaProjection(code, data); if (mp == null) throw new Exception("permission was not given");
    mp.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { if (mode == Mode.HOST) startService(new Intent(Play.this, Play.class).setAction("stop")); } }, new Handler(Looper.getMainLooper()));
    String key = pr.getString("key", null); if (key == null) { byte[] b = new byte[6]; new java.security.SecureRandom().nextBytes(b); StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); key = s.toString(); pr.edit().putString("key", key).apply(); }
    host = new Host(key, n -> { try (InputStream in = getAssets().open(n)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); return o.toByteArray(); } catch (IOException e) { return null; } });
    try { host.listen(8092); } catch (IOException e) { host.listen(0); } final Host h = host; h.changed = () -> { phones = h.count(); matching = h.matching(); note = h.note; changed(); };
    h.keys = w -> { int k = w.equals("next") ? KeyEvent.KEYCODE_MEDIA_NEXT : KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE; am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, k)); am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, k)); };
    if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) h.ear = until -> { List<Frame> l = new ArrayList<>(); Mic.listen(am, until, l::add); return l; };
    find = new Find(); find.announce(Build.MODEL, h.port, key, tag()); blue(h); linked = true;
    // Silence the early original and play this phone's own copy in time with the others.
    int v = am.getStreamVolume(AudioManager.STREAM_MUSIC), vm = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC), a = am.getStreamVolume(AudioManager.STREAM_ALARM), x = am.getStreamMaxVolume(AudioManager.STREAM_ALARM);
    pr.edit().putInt("music", v).putInt("alarm", a).putBoolean("moved", true).commit(); try { am.setStreamVolume(AudioManager.STREAM_ALARM, Math.max(1, Math.round((float) v / vm * x)), 0); } catch (SecurityException e) { } am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0); quiet = true; IntentFilter vf = new IntentFilter("android.media.VOLUME_CHANGED_ACTION"); if (Build.VERSION.SDK_INT >= 33) registerReceiver(volume, vf, RECEIVER_EXPORTED); else registerReceiver(volume, vf);
    sp = make("trimOwn"); own(h, sp); out = new Out(sp, AudioAttributes.USAGE_ALARM, am, route(sp)); out.start(); final int my = ++turn; final MediaProjection m = mp; new Thread(() -> capture(m, h, my), "jspk-capture").start(); }
  void own(final Host h, final Speaker s) { final Link[] hs = new Link[1]; final Link mine = new Link() { public void text(String t) { h.onText(hs[0], t); } public void sound(byte[] f) { } public void close() { } public String name() { return "this phone"; } };
    hs[0] = new Link() { public void text(String t) { s.onText(mine, t); } public void sound(byte[] f) { s.onSound(mine, f); } public void close() { } public String name() { return "this phone"; } }; own = mine; h.join(hs[0]); s.attach(mine); }
  @android.annotation.TargetApi(29) void capture(MediaProjection m, Host h, int my) { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO); int R = 48000, n = 2400; AudioRecord r = null;
    try { AudioPlaybackCaptureConfiguration c = new AudioPlaybackCaptureConfiguration.Builder(m).addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).excludeUid(getApplicationInfo().uid).build();
      r = new AudioRecord.Builder().setAudioPlaybackCaptureConfig(c).setAudioFormat(new AudioFormat.Builder().setSampleRate(R).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build()).setBufferSizeInBytes(R).build(); r.startRecording(); long f = 0; AudioTimestamp ts = new AudioTimestamp(); short[] b = new short[n * 2];
      while (my == turn) { int g = 0; while (g < b.length) { int k = r.read(b, g, b.length - g); if (k <= 0) throw new IOException("read " + k); g += k; } double now = J.now(), at = now - 50; if (r.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC) == AudioRecord.SUCCESS) { double x = ts.nanoTime / 1e6 + (f - ts.framePosition) * 1000.0 / R; if (Math.abs(x - at) < 300) at = x; } short[] q = new short[n]; for (int i = 0; i < n; i++) q[i] = (short) ((b[2 * i] + b[2 * i + 1]) >> 1); h.feed(at, R, q); f += n; }
    } catch (Exception e) { if (my == turn) { problem = "This phone’s sound could not be captured: " + e.getMessage(); changed(); } } finally { if (r != null) r.release(); } }
  void blue(final Host h) { if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(android.Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) return; final BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter(); if (a == null || !a.isEnabled()) return;
    try { bs = a.listenUsingRfcommWithServiceRecord("JARVIS Speaker", BT); } catch (Exception e) { return; } final BluetoothServerSocket q = bs; new Thread(() -> { while (host == h) try { BluetoothSocket k = q.accept(); BtLink l = new BtLink(k.getInputStream(), k.getOutputStream(), k, String.valueOf(k.getRemoteDevice().getName()), h); h.join(l); l.begin(); } catch (IOException e) { return; } }, "jspk-bt").start(); }
  void match() { if (mode == Mode.HOST && host != null) host.match(); else { Link l = cur; if (l != null) l.text("{\"do\":\"match\",\"ear\":" + (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) + "}"); } }
  void key(String k) { Host h = host; if (h != null) h.keys.press(k); else { Link l = cur; if (l != null) l.text("{\"do\":\"" + k + "\"}"); } }
  static void restore(Context c) { SharedPreferences p = c.getSharedPreferences("s", 0); if (!p.getBoolean("moved", false)) return; AudioManager a = (AudioManager) c.getSystemService(AUDIO_SERVICE); try { a.setStreamVolume(AudioManager.STREAM_MUSIC, p.getInt("music", 5), 0); a.setStreamVolume(AudioManager.STREAM_ALARM, Math.max(1, p.getInt("alarm", 5)), 0); } catch (SecurityException e) { } p.edit().putBoolean("moved", false).commit(); }
  void clear() { boolean was = mode == Mode.HOST; if (quiet) { quiet = false; try { unregisterReceiver(volume); } catch (Exception e) { } } mode = Mode.OFF; turn++; linked = sound = matching = false; phones = 0; note = ""; if (sp != null) sp.detach(); sp = null; cur = null; if (out != null) out.run = false; out = null; if (find != null) find.stop(); find = null; Host h = host; host = null; if (h != null) h.stop(); try { if (bs != null) bs.close(); } catch (IOException e) { } bs = null; if (mp != null) { MediaProjection m = mp; mp = null; m.stop(); } if (was) restore(this); if (wl != null && wl.isHeld()) wl.release(); wl = null; for (WifiManager.WifiLock l : wf) if (l.isHeld()) l.release(); wf.clear(); }
  @Override public void onDestroy() { clear(); me = null; changed(); }
}
