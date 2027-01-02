package com.yukeshworks.pulsedeckaod;

import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;

/** One screen: turn it on, give two permissions, choose how long. */
public class SetupActivity extends Activity {
  private static final int BG = 0xFF07090D, CARD = 0xFF0E131B, LINE = 0xFF232A37, INK = 0xFFEEF3F8, DIM = 0xFF9AA5B4, ACC = 0xFF2BE3C4;
  private LinearLayout body;
  private ScrollView scroll;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); Prefs.p(this).edit().putBoolean("seen", true).apply();
    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
    scroll = new ScrollView(this); scroll.setBackgroundColor(BG); scroll.setFitsSystemWindows(true);
    body = new LinearLayout(this); body.setOrientation(LinearLayout.VERTICAL); body.setPadding(dp(18), dp(18), dp(18), dp(28)); scroll.addView(body); setContentView(scroll);
  }
  @Override protected void onResume() { super.onResume(); draw(); LockService.sync(this); }

  private void draw() {
    body.removeAllViews(); final boolean on = Prefs.on(this), ok = Prefs.allowed(this);
    TextView h = text("Show when I lock my phone", 24, INK, true); body.addView(h);
    body.addView(gap(text("Lock your phone with the power button and your AOD appears by itself.", 15, DIM, false), 6));
    boolean ready = on && ok;
    TextView go = button(ready ? "On. Tap to turn off" : on ? "One step left: allow it below" : "Turn on", !ready);
    go.setOnClickListener(v -> { if (on && !ok) { overlay(); return; } Prefs.p(this).edit().putBoolean("on", !on).apply(); LockService.sync(this); if (!on && !ok) overlay(); draw(); });
    body.addView(gap(go, 18));

    if (ready) body.addView(gap(result(), 14));
    if (on) {
      body.addView(gap(text("Allow these", 17, INK, true), 26));
      body.addView(gap(step("Show over other apps", "Needed. Find PulseDeck AOD in the list and turn it on.", ok, this::overlay), 10));
      if (!ok && Build.VERSION.SDK_INT >= 33) body.addView(gap(text("If the switch is grey: open App info, tap ⋮ at the top, then \"Allow restricted settings\", and try again.", 13, DIM, false), 8));
      boolean free = Build.VERSION.SDK_INT < 23 || ((PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName());
      body.addView(gap(step("Don't let the phone close it", "Stops battery saving from switching it off.", free, () -> open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())))), 10));
      String mk = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(java.util.Locale.ROOT);
      if (mk.contains("infinix") || mk.contains("tecno") || mk.contains("itel") || mk.contains("xiaomi") || mk.contains("vivo") || mk.contains("oppo") || mk.contains("realme"))
        body.addView(gap(step("Autostart", "Your phone has its own list. Find Autostart and turn PulseDeck AOD on, so it works after a restart.", null, this::info), 10));

      body.addView(gap(text("Your choices", 17, INK, true), 26));
      chips("Show it", new String[]{"Always", "Only while charging"}, new int[]{0, 1}, Prefs.chargeOnly(this) ? 1 : 0, v -> Prefs.p(this).edit().putBoolean("charge", v == 1).apply());
      chips("Keep it on for", new String[]{"10 min", "30 min", "1 hour", "No limit"}, new int[]{10, 30, 60, 0}, Prefs.minutes(this), v -> Prefs.p(this).edit().putInt("mins", v).apply());
      final boolean nOn = NoteService.on(this), nOk = NoteService.allowed(this);
      chips("Notifications on the AOD", new String[]{"All on", "All off"}, new int[]{1, 0}, nOn ? 1 : 0, v -> { NoteService.set(this, v == 1); if (v == 1 && !NoteService.allowed(this)) askNotes(this); });
      if (nOn && !nOk) body.addView(gap(step("Allow notification access", "Needed to see which apps have something waiting. Only the app's icon and the number are used, never the message.", false, () -> askNotes(this)), 10));
      chips("Brightness", new String[]{"Dim", "Soft", "Phone's own"}, new int[]{8, 25, 0}, Prefs.light(this), v -> Prefs.p(this).edit().putInt("light", v).apply());
      if (Prefs.minutes(this) == 0) body.addView(gap(text("No limit uses the most battery, because the screen stays on.", 13, DIM, false), 8));

      body.addView(gap(text("Good to know", 17, INK, true), 26));
      body.addView(gap(text("• Double-tap, swipe up or press power to reach your lock screen.\n• It goes dark in your pocket, and stops at 15% battery.\n• It stays away during phone calls.", 14, DIM, false), 8));
    }
    TextView c = button("Choose my creature", false); c.setOnClickListener(v -> { startActivity(new Intent(this, MainActivity.class)); finish(); }); body.addView(gap(c, 26));
  }

  /** Says in plain words what happened at the last lock. */
  private View result() {
    String l = Prefs.p(this).getString("last", ""), a, d; int c = 0xFFFFC46B;
    long at = Prefs.p(this).getLong("lastAt", 0); String when = at == 0 ? "" : " (" + android.text.format.DateFormat.getTimeFormat(this).format(new java.util.Date(at)) + ")";
    switch (l) {
      case "ok": a = "Working ✓"; d = "It opened the last time you locked the phone" + when + "."; c = ACC; break;
      case "blocked": a = "Your phone blocked it" + when; d = "Tap here, then allow Autostart and anything about pop-ups or opening in the background."; break;
      case "battery": a = "Skipped last time" + when; d = Prefs.chargeOnly(this) ? "The phone wasn't charging, and you chose Only while charging." : "The battery was at 15% or less."; break;
      case "hot": a = "Your phone was very hot" + when; d = "The AOD went dark so the phone could cool down."; break;
      case "call": a = "Skipped last time" + when; d = "You were on a call."; break;
      case "awake": a = "Skipped last time" + when; d = "The screen came on again too quickly."; break;
      default: a = "Try it now"; d = "Press the power button to lock your phone. The AOD comes up about a second later.";
    }
    LinearLayout r = new LinearLayout(this); r.setOrientation(LinearLayout.VERTICAL); r.setPadding(dp(14), dp(13), dp(14), dp(13)); r.setBackground(box(CARD, (c & 0xFFFFFF) | 0x88000000));
    r.addView(text(a, 16, c, true)); r.addView(gap(text(d, 13, DIM, false), 3)); if (l.equals("blocked")) r.setOnClickListener(v -> info()); return r;
  }

  static void askNotes(Activity a) { try { a.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); Toast.makeText(a, "Find PulseDeck AOD and turn it on", Toast.LENGTH_LONG).show(); } catch (RuntimeException e) { a.startActivity(new Intent(Settings.ACTION_SETTINGS)); } }

  private void overlay() { open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()))); }
  private void info() {
    for (String[] a : new String[][]{{"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"}}) try { startActivity(new Intent().setComponent(new ComponentName(a[0], a[1]))); return; } catch (RuntimeException ignored) { }
    open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
  }
  private void open(Intent i) { try { startActivity(i); } catch (RuntimeException e) { try { startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (RuntimeException ignored) { } } }

  private interface Pick { void set(int v); }
  private void chips(String name, String[] n, int[] val, int now, Pick p) {
    body.addView(gap(text(name, 14, DIM, false), 14)); LinearLayout r = new LinearLayout(this);
    for (int i = 0; i < n.length; i++) { final int v = val[i]; boolean on = v == now; TextView t = text(n[i], 14, on ? 0xFF04120D : INK, true); t.setGravity(Gravity.CENTER); t.setMinHeight(dp(48)); t.setPadding(dp(6), dp(6), dp(6), dp(6)); t.setBackground(box(on ? ACC : CARD, on ? ACC : LINE)); t.setSelected(on);
      t.setOnClickListener(x -> { p.set(v); draw(); }); LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(0, -1, 1); if (i > 0) q.leftMargin = dp(6); r.addView(t, q); }
    body.addView(gap(r, 6));
  }
  private View step(String a, String d, Boolean done, Runnable go) {
    LinearLayout r = new LinearLayout(this); r.setGravity(Gravity.CENTER_VERTICAL); r.setPadding(dp(14), dp(13), dp(14), dp(13)); r.setBackground(box(CARD, done != null && done ? 0x662BE3C4 : LINE));
    LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.addView(text(a, 16, INK, true)); l.addView(gap(text(d, 13, DIM, false), 3)); r.addView(l, new LinearLayout.LayoutParams(0, -2, 1));
    boolean y = done != null && done; TextView t = text(y ? "✓ Done" : done == null ? "Open" : "Allow", 14, y ? ACC : 0xFF04120D, true); t.setPadding(dp(14), dp(12), dp(14), dp(12)); if (!y) t.setBackground(box(ACC, ACC));
    LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(-2, -2); q.leftMargin = dp(12); r.addView(t, q); if (!y) r.setOnClickListener(v -> go.run()); return r;
  }
  private TextView button(String s, boolean main) { TextView t = text(s, 17, main ? 0xFF04120D : INK, true); t.setGravity(Gravity.CENTER); t.setPadding(dp(16), dp(16), dp(16), dp(16)); t.setBackground(box(main ? ACC : CARD, main ? ACC : LINE)); return t; }
  private TextView text(String s, int sp, int c, boolean bold) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(c); t.setLineSpacing(0, 1.12f); if (bold) t.setTypeface(android.graphics.Typeface.create("sans-serif-medium", 0)); return t; }
  private GradientDrawable box(int fill, int line) { GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setStroke(dp(1), line); g.setCornerRadius(dp(14)); return g; }
  private View gap(View v, int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(top); v.setLayoutParams(p); return v; }
  private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
