package app.pulsedeck;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.os.PowerManager;
import android.os.SystemClock;

/**
 * Keeps the widgets moving. The home screen's flip-book pauses when the screen turns off and goes on by itself after an unlock, but not
 * after a quick off-and-on without the lock screen. Only then does it get a new one from here: a new one costs battery.
 * It never wakes a sleeping phone.
 */
final class KeepAlive {
    static final String BEAT = "app.pulsedeck.BEAT", FREE = "app.pulsedeck.FREE";
    private static final long EVERY = 10 * 60_000, NUMBERS = 30 * 60_000;
    private static boolean listening, wasOff;

    private KeepAlive() { }

    static boolean any(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        return m.getAppWidgetIds(new ComponentName(c, AnimWidget.class)).length > 0 || m.getAppWidgetIds(new ComponentName(c, "app.pulsedeck.Widget")).length > 0;
    }

    /** The big status widget has moving scenes too. */
    static void main(Context c) {
        try { java.lang.reflect.Method f = Class.forName("app.pulsedeck.Widget").getDeclaredMethod("refresh", Context.class); f.setAccessible(true); f.invoke(null, c); }
        catch (ReflectiveOperationException | RuntimeException e) { android.util.Log.w("PulseDeck", "status widget", e); }
    }

    /** Called whenever the app is alive for any reason. */
    static synchronized void start(Context x) {
        final Context c = x.getApplicationContext();
        if (!any(c)) { stop(c); return; }
        next(c, EVERY);
        if (listening) return;
        listening = true;
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT); f.addAction(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
        c.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context y, Intent i) {
                if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) { wasOff = true; next(c, EVERY); }
                else if (PowerManager.ACTION_POWER_SAVE_MODE_CHANGED.equals(i.getAction())) ask(c, false);      // still pictures on battery saver
                else if (Intent.ACTION_USER_PRESENT.equals(i.getAction())) { wasOff = false; c.getSharedPreferences("keep", 0).edit().putBoolean("off", false).apply(); }      // the flip-book heard this too
                else if (wasOff && !locked(c)) ask(c, true);
            }
        }, f);
    }

    private static boolean locked(Context c) { return ((android.app.KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE)).isKeyguardLocked(); }

    static void stop(Context c) { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(beat(c)); }

    private static void ask(Context c, boolean now) { c.sendBroadcast(new Intent(c, AnimWidget.class).setAction(BEAT).putExtra("now", now)); }

    private static PendingIntent beat(Context c) {
        return PendingIntent.getBroadcast(c, 3, new Intent(c, AnimWidget.class).setAction(BEAT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** ELAPSED_REALTIME without WAKEUP: when the phone sleeps, this waits and comes the moment it is used again. "AllowWhileIdle" does not wake it either: without it, battery saver holds the alarm back for good. */
    private static void next(Context c, long in) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); long at = SystemClock.elapsedRealtime() + in;
        c.getSharedPreferences("keep", 0).edit().putLong("due", at).apply();
        try { m.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME, at, beat(c)); } catch (SecurityException e) { m.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME, at, beat(c)); }
        // Battery saver holds back an ordinary alarm. So this one rings the moment battery saver ends, and the widgets move again at once.
        if (saver(c)) free(c, 30_000);
    }

    /** Right after a beat Android lets this app do more than usual, and the alarm could slip through while battery saver is still on. Then it is set once more. */
    static void free(Context c, long in) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try { m.setExact(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + in, PendingIntent.getBroadcast(c, 4, new Intent(c, AnimWidget.class).setAction(FREE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); } catch (SecurityException ignored) { }
    }

    static boolean saver(Context c) { return ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isPowerSaveMode(); }

    /** Remembers what the widgets show now. */
    static void shown(Context c) { c.getSharedPreferences("keep", 0).edit().putBoolean("rest", saver(c)).putLong("numbers", SystemClock.elapsedRealtime()).apply(); }

    /** True when the memory and battery numbers are half an hour old and somebody can see them. Android's own timer did this before, and woke a sleeping phone every 30 minutes for it. */
    static boolean old(Context c) {
        SharedPreferences p = c.getSharedPreferences("keep", 0); long t = SystemClock.elapsedRealtime(), at = p.getLong("numbers", 0);
        return ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive() && !locked(c) && (at > t || t - at >= NUMBERS);
    }

    /** True when the widgets need a new flip-book now. */
    static synchronized boolean due(Context c, boolean now) {
        SharedPreferences p = c.getSharedPreferences("keep", 0); long t = SystemClock.elapsedRealtime(), late = t - p.getLong("due", t);
        boolean on = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive(), off = wasOff || p.getBoolean("off", false);
        if (!on) { p.edit().putBoolean("off", true).apply(); return false; }
        long healed = p.getLong("healed", 0); if (healed > t) healed = 0;                   // the clock starts again when the phone does
        if (healed != 0 && saver(c) != p.getBoolean("rest", false)) now = true;                // battery saver was switched while this app was asleep
        boolean slept = late > 60_000 && !locked(c);                                      // the app was closed and missed the screen going off
        if (!(now || off && !locked(c) || slept || healed == 0) || healed != 0 && t - healed < 1500) return false;
        wasOff = false; p.edit().putLong("healed", t).putBoolean("off", false).apply(); return true;
    }
}
