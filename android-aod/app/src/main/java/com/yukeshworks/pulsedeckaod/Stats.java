package com.yukeshworks.pulsedeckaod;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.*;
import android.view.*;

/** Numbers for the developer dashboard, and the screen refresh choice. Does nothing until the dashboard asks. */
final class Stats {
  private static volatile double gpu = -1;
  private static Activity watched;
  private Stats() { }

  static synchronized String json(Activity a) {
    if (Build.VERSION.SDK_INT >= 31 && watched != a) { watched = a; a.runOnUiThread(() -> { try {
      a.getWindow().addOnFrameMetricsAvailableListener((w, m, d) -> { long g = m.getMetric(FrameMetrics.GPU_DURATION); if (g > 0) gpu = gpu < 0 ? g / 1e6 : gpu * .9 + g / 1e7; }, new Handler(Looper.getMainLooper())); } catch (RuntimeException ignored) { } }); }
    StringBuilder b = new StringBuilder("{\"cpu\":").append(android.os.Process.getElapsedCpuTime()).append(",\"mem\":").append(Debug.getPss() / 1024).append(",\"hz\":").append(Math.round(a.getWindowManager().getDefaultDisplay().getRefreshRate())).append(",\"bat\":").append(Prefs.power(a)[0]);
    if (gpu >= 0) b.append(",\"gpu\":").append(Math.round(gpu * 10) / 10.0);
    long i = Math.abs(((BatteryManager) a.getSystemService(Context.BATTERY_SERVICE)).getLongProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW));
    Intent s = a.getApplicationContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); int v = s == null ? 0 : s.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0);
    if (i > 0 && i < 20000000L && v > 0) b.append(",\"mw\":").append(Math.round((i < 10000 ? i * 1000.0 : i) / 1e6 * v));      // some phones report mA instead of uA
    return b.append('}').toString();
  }

  /** The AOD draws 30 frames a second, so 60 Hz shows every one of them; 120 or 144 Hz only repeats them. Picks from the modes the phone itself lists. */
  static void calmScreen(Activity a) {
    try {
      Display d = a.getWindowManager().getDefaultDisplay(); Display.Mode now = d.getMode(), best = null;
      for (Display.Mode m : d.getSupportedModes()) if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() > 59 && (best == null || m.getRefreshRate() < best.getRefreshRate())) best = m;
      if (best == null || best.getRefreshRate() >= now.getRefreshRate() - 1) return;
      WindowManager.LayoutParams p = a.getWindow().getAttributes(); p.preferredDisplayModeId = best.getModeId(); a.getWindow().setAttributes(p);
    } catch (RuntimeException ignored) { }
  }
}
