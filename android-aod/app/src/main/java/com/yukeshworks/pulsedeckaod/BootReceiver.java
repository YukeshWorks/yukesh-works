package com.yukeshworks.pulsedeckaod;

import android.content.*;

/** Puts the waiting service back after a restart or an update. */
public class BootReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) { if (Prefs.on(c)) LockService.sync(c); }
}
