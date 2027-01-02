package com.yukeshworks.pulsedeckaod;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;

// PulseDeck AOD — full-screen, always-on black screen that runs the PulseDeck AOD web app.
public class MainActivity extends Activity {
  static final String URL = "https://your-profile-showcase.vercel.app/aod/";
  private WebView web;
  private android.widget.TextView bar;
  private boolean asked, loaded;          // asked: the page was requested; loaded: it finished

  static boolean ours(Uri u) { return "https".equals(u.getScheme()) && "your-profile-showcase.vercel.app".equals(u.getHost()); }
  private ValueCallback<Uri[]> pick;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if (Build.VERSION.SDK_INT >= 28) getWindow().getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    Stats.calmScreen(this);      // the menu and its preview do not need 144 Hz either
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);      // gives its memory up when hidden
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (ours(r.getUrl())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (RuntimeException ignored) { } return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { recreate(); return true; }
      @Override public void onPageFinished(WebView v, String u) { loaded = true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (pick != null) pick.onReceiveValue(null);
        pick = cb;
        try { startActivityForResult(p.createIntent(), 7); } catch (Exception e) { pick = null; return false; }
        return true;
      }
    });
    web.addJavascriptInterface(new Object() {
      @android.webkit.JavascriptInterface public String cam() { return Camera.find(MainActivity.this); }
      @android.webkit.JavascriptInterface public String notes() { return NoteService.json(MainActivity.this); }
      @android.webkit.JavascriptInterface public int notesState() { return !NoteService.on(MainActivity.this) ? 0 : NoteService.allowed(MainActivity.this) ? 2 : 1; }
      @android.webkit.JavascriptInterface public void notesSet(boolean on) { runOnUiThread(() -> { NoteService.set(MainActivity.this, on); if (on && !NoteService.allowed(MainActivity.this)) SetupActivity.askNotes(MainActivity.this); }); }
      @android.webkit.JavascriptInterface public String stats() { return Stats.json(MainActivity.this); }
      @android.webkit.JavascriptInterface public void menu(boolean on) { runOnUiThread(() -> {      // the page says when the AOD starts and stops
        bar.setVisibility(on ? View.VISIBLE : View.GONE);
        if (on) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      }); } }, "PD");
    float d = getResources().getDisplayMetrics().density;
    bar = new android.widget.TextView(this); bar.setTextSize(15); bar.setGravity(android.view.Gravity.CENTER); bar.setTypeface(android.graphics.Typeface.create("sans-serif-medium", 0));
    bar.setPadding((int) (12 * d), (int) (40 * d), (int) (12 * d), (int) (13 * d)); bar.setOnClickListener(v -> startActivity(new Intent(this, SetupActivity.class)));
    android.widget.LinearLayout root = new android.widget.LinearLayout(this); root.setOrientation(android.widget.LinearLayout.VERTICAL); root.setBackgroundColor(Color.BLACK);
    root.addView(bar, new android.widget.LinearLayout.LayoutParams(-1, -2)); root.addView(web, new android.widget.LinearLayout.LayoutParams(-1, 0, 1)); setContentView(root);
    if (b == null && !(Prefs.on(this) && Prefs.allowed(this)) && Prefs.p(this).getInt("asked", 0) < 5) {      // the whole point of the app, so ask until it is on
      Prefs.p(this).edit().putInt("asked", Prefs.p(this).getInt("asked", 0) + 1).apply(); startActivity(new Intent(this, SetupActivity.class)); }
    immersive();
    if (b != null && web.restoreState(b) != null) asked = true;      // otherwise it loads once this screen is really visible
  }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    if (req == 7 && pick != null) { pick.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); pick = null; }
    super.onActivityResult(req, res, data);
  }

  private void immersive() {
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
  @Override protected void onResume() {
    super.onResume(); web.onResume(); if (!asked || !loaded) { asked = true; web.loadUrl(URL); } LockService.sync(this);
    boolean on = Prefs.on(this) && Prefs.allowed(this);
    bar.setText(on ? "Shows when you lock the phone  ✓   Change ›" : "Show when I lock my phone: turn on ›");
    bar.setTextColor(on ? 0xFF2BE3C4 : 0xFF04120D); bar.setBackgroundColor(on ? 0xFF0B1916 : 0xFF2BE3C4);
  }
  @Override protected void onPause() { if (loaded) web.onPause(); super.onPause(); }
}
