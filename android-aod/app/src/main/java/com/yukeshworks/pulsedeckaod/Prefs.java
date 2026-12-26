package com.yukeshworks.pulsedeckaod;

import android.content.*;
import android.os.*;
import android.provider.Settings;

/** The few settings of "show when I lock my phone". */
final class Prefs {
  private Prefs() { }
  static SharedPreferences p(Context c) { return c.getSharedPreferences("lock", 0); }
  static boolean on(Context c) { return p(c).getBoolean("on", false); }
  static boolean chargeOnly(Context c) { return p(c).getBoolean("charge", false); }
  /** Minutes the AOD stays; 0 = until the phone is picked up. */
  static int minutes(Context c) { return p(c).getInt("mins", 30); }
  /** Percent; 0 = the phone's own brightness. */
  static int light(Context c) { return p(c).getInt("light", 25); }
  static boolean allowed(Context c) { return Settings.canDrawOverlays(c); }

  /** What happened the last time the phone was locked, so a problem can be seen without tools. */
  static void last(Context c, String code) { p(c).edit().putString("last", code).putLong("lastAt", System.currentTimeMillis()).apply(); android.util.Log.i("PulseDeckAOD", "lock: " + code); }

  /** {level 0-100, plugged 0/1} */
  static int[] power(Context c) {
    Intent i = c.getApplicationContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
    if (i == null) return new int[]{50, 0};
    return new int[]{100 * i.getIntExtra(BatteryManager.EXTRA_LEVEL, 50) / Math.max(1, i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)), i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0 ? 1 : 0};
  }
  /** Not when the battery is nearly empty, and not off-charger if he asked for charging only. */
  static boolean powerOk(Context c) { int[] b = power(c); return b[1] == 1 || !chargeOnly(c) && b[0] > 15; }
}
