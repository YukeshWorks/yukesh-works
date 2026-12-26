package com.yukeshworks.pulsedeckaod;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.os.*;

/** Waits quietly for the screen to go off, then opens the AOD. */
public class LockService extends Service {
  private final Handler ui = new Handler(Looper.getMainLooper());
  private BroadcastReceiver rx;
  private PowerManager.WakeLock hold;

  static void sync(Context c) {
    Intent i = new Intent(c, LockService.class);
    try {
      if (!Prefs.on(c)) c.stopService(i);
      else if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    } catch (RuntimeException e) { android.util.Log.w("PulseDeckAOD", "service " + e); }
  }

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public void onCreate() {
    super.onCreate();
    rx = new BroadcastReceiver() {
      @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_SCREEN_OFF.equals(a)) screenOff();
        else if (Intent.ACTION_USER_PRESENT.equals(a) && AodActivity.live != null) {
          // a phone with no PIN says "unlocked" the moment the screen comes on, which is only the AOD opening
          boolean pin = ((KeyguardManager) getSystemService(KEYGUARD_SERVICE)).isDeviceSecure();
          if (pin || SystemClock.elapsedRealtime() - AodActivity.live.born > 3000) AodActivity.live.finish();
        }
      }
    };
    IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_USER_PRESENT);
    registerReceiver(rx, f);
  }

  @Override public int onStartCommand(Intent in, int flags, int id) {
    NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    Notification.Builder b;
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel("lock", "AOD when locked", NotificationManager.IMPORTANCE_MIN); ch.setShowBadge(false); m.createNotificationChannel(ch);
      b = new Notification.Builder(this, "lock");
    } else b = new Notification.Builder(this).setPriority(Notification.PRIORITY_MIN);
    Notification n = b.setSmallIcon(R.drawable.ic_moon).setContentTitle("AOD is ready").setContentText("It shows when you lock your phone").setOngoing(true)
      .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, SetupActivity.class), PendingIntent.FLAG_IMMUTABLE)).build();
    if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
    if (!Prefs.on(this)) { stopSelf(); return START_NOT_STICKY; }
    return START_STICKY;
  }

  private void screenOff() {
    final PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
    AodActivity a = AodActivity.live;
    if (a != null && a.shown) {                 // the screen went off while the AOD was on
      boolean dark = a.ended; a.finish();
      if (!dark) wake(pm);                      // power button: go to the lock screen
      return;                                   // time was up: stay dark
    }
    if (!Prefs.on(this)) return;
    if (!Prefs.allowed(this)) { Prefs.last(this, "permission"); return; }
    if (!Prefs.powerOk(this)) { Prefs.last(this, "battery"); return; }
    if (((AudioManager) getSystemService(AUDIO_SERVICE)).getMode() != AudioManager.MODE_NORMAL) { Prefs.last(this, "call"); return; }
    done(); hold = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pulsedeck:open"); hold.acquire(9000);
    ui.removeCallbacksAndMessages(null);
    ui.postDelayed(() -> open(pm, 1), 500);
  }

  /** Opens the AOD and makes sure it really came up: some phones ignore the first request, or block it. */
  private void open(PowerManager pm, int n) {
    if (AodActivity.live != null && AodActivity.live.up) { Prefs.last(this, "ok"); alert(false); done(); return; }
    if (pm.isInteractive()) { if (n == 1) Prefs.last(this, "awake"); alert(false); done(); return; }      // he woke the phone, a call came in, or the camera opened
    if (n > 4) { Prefs.last(this, "blocked"); alert(false); done(); return; }
    if (n < 4) try { startActivity(aod()); } catch (RuntimeException e) { android.util.Log.w("PulseDeckAOD", "open " + e); }
    else alert(true);                                                                              // last way in: the one alarm clocks use
    ui.postDelayed(() -> open(pm, n + 1), n == 1 ? 1300 : 1600);
  }

  /** Lets the processor sleep again as soon as the job is done. */
  private void done() { if (hold != null && hold.isHeld()) hold.release(); hold = null; }

  private Intent aod() { return new Intent(this, AodActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_CLEAR_TOP); }

  private void alert(boolean on) {
    NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    if (!on) { m.cancel(2); return; }
    try {
      Notification.Builder b;
      if (Build.VERSION.SDK_INT >= 26) {
        NotificationChannel ch = new NotificationChannel("open", "Open the AOD", NotificationManager.IMPORTANCE_HIGH); ch.setSound(null, null); ch.enableVibration(false); ch.setShowBadge(false); m.createNotificationChannel(ch);
        b = new Notification.Builder(this, "open");
      } else b = new Notification.Builder(this).setPriority(Notification.PRIORITY_HIGH);
      PendingIntent p = PendingIntent.getActivity(this, 5, aod(), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
      m.notify(2, b.setSmallIcon(R.drawable.ic_moon).setContentTitle("AOD").setCategory(Notification.CATEGORY_ALARM).setContentIntent(p).setFullScreenIntent(p, true).setAutoCancel(true).build());
    } catch (RuntimeException e) { android.util.Log.w("PulseDeckAOD", "alert " + e); }
  }

  @SuppressWarnings("deprecation")
  static void wake(PowerManager pm) { pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP, "pulsedeck:wake").acquire(1500); }

  @Override public void onDestroy() { ui.removeCallbacksAndMessages(null); if (rx != null) unregisterReceiver(rx); super.onDestroy(); }
}
