package com.yukeshworks.pulsedeckaod;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;

/** The AOD over the lock screen. It never shows the menu, only the chosen creature. */
public class AodActivity extends Activity {
  static AodActivity live;
  boolean shown, ended, up;
  final long born = SystemClock.elapsedRealtime();
  private final Handler ui = new Handler(Looper.getMainLooper());
  private FrameLayout root;
  private WebView web;
  private TextView clock;
  private PowerManager.WakeLock pocket;
  private GestureDetector taps;
  private BroadcastReceiver level;

  private static final String START = "(function(){if(window.__pd)return;window.__pd=1;var n=0,t=setInterval(function(){n++;try{if(typeof startAOD!=='function'||typeof scene==='undefined'||!scene[S.scene]){if(n>80)clearInterval(t);return}"
    + "clearInterval(t);stopAOD=function(){PD.exit()};var T=toast;toast=function(m){T(/^Hold the/.test(m)?'Double-tap or swipe up to unlock':m)};if(!running)startAOD();setTimeout(function(){PD.ready()},60)}catch(e){if(n>80)clearInterval(t)}},100)})()";

  @SuppressLint("SetJavaScriptEnabled")
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (live != null && live != this) live.finish();
    live = this;
    Window w = getWindow();
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
    w.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) w.getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    light(Prefs.light(this) == 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Prefs.light(this) / 100f);

    Stats.calmScreen(this);

    root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK);
    clock = new TextClock(this); clock.setTextColor(0xFF8A94A3); clock.setTextSize(54); clock.setVisibility(View.GONE);
    root.addView(clock, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
    web = new WebView(this); web.setBackgroundColor(Color.BLACK); web.setAlpha(0f);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    web.addJavascriptInterface(new Object() {
      @JavascriptInterface public String notes() { return NoteService.json(AodActivity.this); }
      @JavascriptInterface public String stats() { return Stats.json(AodActivity.this); }
      @JavascriptInterface public String cam() { return Camera.find(AodActivity.this); }
      @JavascriptInterface public void exit() { ui.post(() -> unlock()); }
      @JavascriptInterface public void ready() { ui.post(() -> { if (web != null) { clock.setVisibility(View.GONE); web.setAlpha(1f); ready = true; tellHeat(); } }); }
    }, "PD");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !MainActivity.ours(r.getUrl()); }
      @Override public void onPageFinished(WebView v, String u) { v.evaluateJavascript(START, null); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { finish(); return true; }
    });
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    setContentView(root); immersive(); shutBar();
    web.loadUrl(MainActivity.URL);
    ui.postDelayed(() -> { if (web != null && web.getAlpha() == 0f) clock.setVisibility(View.VISIBLE); }, 5000);   // no internet and nothing saved: at least a clock

    taps = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
      @Override public boolean onDoubleTap(MotionEvent e) { unlock(); return true; }
    });
    PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
    if (pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) pocket = pm.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "pulsedeck:pocket");
    int m = Prefs.minutes(this); if (m > 0) ui.postDelayed(this::rest, m * 60000L);
    level = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (!isInitialStickyBroadcast() && !Prefs.powerOk(AodActivity.this)) { rest(); return; } warmth(i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10f); } };
    if (Build.VERSION.SDK_INT >= 29) { PowerManager.OnThermalStatusChangedListener l = s2 -> { if (!ended) { status = s2; warmth(degrees); } }; thermal = l; pm.addThermalStatusListener(getMainExecutor(), l); }
    registerReceiver(level, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));      // told by the phone, instead of asking every minute
  }

  private boolean ready;
  private int heat, status;      // 0 normal, 1 warm, 2 hot
  private float degrees;
  private Object thermal;

  /** Warm from 40 degrees, hot from 43. It has to cool by 1.5 degrees before it counts as better, so it does not flicker between the two. */
  private void warmth(float d) {
    degrees = d; int h = d >= 43f || heat == 2 && d >= 41.5f ? 2 : d >= 40f || heat >= 1 && d >= 38.5f ? 1 : 0;
    h = Math.max(h, status >= 2 ? 2 : status); if (d >= 47f || status >= 4) { Prefs.last(this, "hot"); rest(); return; }      // too hot for anything: let the phone sleep
    if (h != heat) { heat = h; android.util.Log.i("PulseDeckAOD", "heat " + h + " at " + d); tellHeat(); }
  }
  private void tellHeat() { if (ready && web != null) web.evaluateJavascript("window.phoneHeat&&phoneHeat(" + heat + ")", null); }

  private void light(float v) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = v; getWindow().setAttributes(p); }

  /** A notification came or went: the creature reacts and the icons are refreshed. */
  void notes(String app) { ui.post(() -> { if (web != null) web.evaluateJavascript("window.notesChanged&&notesChanged(" + org.json.JSONObject.quote(app) + ")", null); }); }

  /** Time is up or the battery is low: go black and let the phone sleep. */
  private void rest() {
    if (ended) return; ended = true;
    if (web != null) { root.removeView(web); web.destroy(); web = null; }
    clock.setVisibility(View.GONE); light(0.01f);
    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  }

  private void unlock() {
    if (isFinishing()) return;
    KeyguardManager k = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
    if (Build.VERSION.SDK_INT >= 26 && k.isKeyguardLocked()) k.requestDismissKeyguard(this, null);
    finish(); overridePendingTransition(0, 0);
  }

  @Override public boolean dispatchTouchEvent(MotionEvent e) { if (ended) { if (e.getAction() == MotionEvent.ACTION_UP) unlock(); return true; } taps.onTouchEvent(e); ways(e); return super.dispatchTouchEvent(e); }

  private float x0, y0;
  private final Runnable held = this::unlock;
  /** Swipe up, or hold still for a second. */
  private void ways(MotionEvent e) {
    float d = getResources().getDisplayMetrics().density, dx = e.getX() - x0, dy = e.getY() - y0;
    switch (e.getActionMasked()) {
      case MotionEvent.ACTION_DOWN: x0 = e.getX(); y0 = e.getY(); ui.removeCallbacks(held); ui.postDelayed(held, 1000); break;
      case MotionEvent.ACTION_MOVE: if (Math.hypot(dx, dy) > 20 * d) ui.removeCallbacks(held); break;
      case MotionEvent.ACTION_UP: ui.removeCallbacks(held); if (e.getEventTime() - e.getDownTime() < 600 && -dy > root.getHeight() * .2f && -dy > Math.abs(dx) * 1.5f) unlock(); break;
      default: ui.removeCallbacks(held);
    }
  }
  @Override public void onBackPressed() { unlock(); }

  private void immersive() {
    if (Build.VERSION.SDK_INT >= 30) { WindowInsetsController c = getWindow().getInsetsController(); if (c != null) c.hide(WindowInsets.Type.systemBars()); return; }
    root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
  }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) { pulls = 0; immersive(); for (int t : new int[]{400, 1200, 2500}) ui.postDelayed(() -> { if (!isFinishing()) immersive(); }, t); } else ui.postDelayed(this::closeBar, 30); }

  private int pulls;
  /** Something slid over the AOD while it is still the open screen: that is the notification bar. Put it away. */
  private void closeBar() {
    if (!up || isFinishing() || hasWindowFocus() || pulls > 6) return;
    pulls++;
    startActivity(new Intent(this, ShutActivity.class).addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION));
    ui.postDelayed(this::closeBar, 500);
  }

  /** The notification bar stays shut: the first pull only brings the bar out, and it is put away again before a second pull can open it. */
  private void shutBar() {
    if (Build.VERSION.SDK_INT < 30) return;
    getWindow().setDecorFitsSystemWindows(false);
    final WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return;
    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_DEFAULT); c.hide(WindowInsets.Type.systemBars());
    root.setOnApplyWindowInsetsListener((v, in) -> { if (in.isVisible(WindowInsets.Type.statusBars()) || in.isVisible(WindowInsets.Type.navigationBars())) v.post(() -> c.hide(WindowInsets.Type.systemBars())); return in; });
  }

  @Override protected void onResume() {
    super.onResume(); up = true; if (web != null) web.onResume();
    if (pocket != null && !pocket.isHeld()) pocket.acquire();
    final PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
    ui.postDelayed(() -> { if (isFinishing()) return; if (!pm.isInteractive()) LockService.wake(pm); shown = true; }, 500);       // some phones ignore "turn screen on"
  }
  @Override protected void onPause() { up = false; if (web != null) web.onPause(); if (pocket != null && pocket.isHeld()) pocket.release(); super.onPause(); }
  @Override protected void onDestroy() {
    ui.removeCallbacksAndMessages(null); if (level != null) { unregisterReceiver(level); level = null; } if (live == this) live = null;
    if (Build.VERSION.SDK_INT >= 29 && thermal != null) { ((PowerManager) getSystemService(POWER_SERVICE)).removeThermalStatusListener((PowerManager.OnThermalStatusChangedListener) thermal); thermal = null; }
    if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy();
  }
}
