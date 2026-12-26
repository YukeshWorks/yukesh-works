package com.yukeshworks.pulsedeckaod;

import android.app.Activity;
import android.os.*;
import android.view.WindowManager;

/** Opens and closes at once. Opening any screen over the lock screen makes the phone fold the notification bar away. */
public class ShutActivity extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true); getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
    finish(); overridePendingTransition(0, 0);
  }
}
