package app.pulsedeck;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.os.PowerManager;
import android.os.SystemClock;

/**
 * Keeps the widgets moving. The home screen's flip-book pauses when the screen turns off and only goes on after a real unlock,
 * so a quick off-and-on leaves it frozen. This notices the screen coming back and hands the home screen a new, running one.
 * It never wakes a sleeping phone.
 */
final class KeepAlive {
    static final String BEAT = "app.pulsedeck.BEAT";
    private static final long EVERY = 60_000;
    private static boolean listening, wasOff;
    private static long healed;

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
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT);
        c.registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context y, Intent i) {
                if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) { wasOff = true; next(c, EVERY); }
                else if (wasOff || Intent.ACTION_USER_PRESENT.equals(i.getAction())) ask(c);
            }
        }, f);
    }

    static void stop(Context c) { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(beat(c)); }

    private static void ask(Context c) { c.sendBroadcast(new Intent(c, AnimWidget.class).setAction(BEAT).putExtra("now", true)); }

    private static PendingIntent beat(Context c) {
        return PendingIntent.getBroadcast(c, 3, new Intent(c, AnimWidget.class).setAction(BEAT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** ELAPSED_REALTIME without WAKEUP: when the phone sleeps, this waits and comes the moment it is used again. */
    private static void next(Context c, long in) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); long at = SystemClock.elapsedRealtime() + in;
        c.getSharedPreferences("keep", 0).edit().putLong("due", at).apply();
        try { m.setExact(AlarmManager.ELAPSED_REALTIME, at, beat(c)); } catch (SecurityException e) { m.set(AlarmManager.ELAPSED_REALTIME, at, beat(c)); }
    }

    /** True when the widgets need a new flip-book now. */
    static synchronized boolean due(Context c, boolean now) {
        SharedPreferences p = c.getSharedPreferences("keep", 0); long t = SystemClock.elapsedRealtime(), late = t - p.getLong("due", t);
        boolean on = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive(), off = wasOff || p.getBoolean("off", false);
        if (!on) { p.edit().putBoolean("off", true).apply(); return false; }
        boolean old = healed == 0 || t - healed > 5 * EVERY;                          // and a fresh one every five minutes of use, whatever the launcher did
        if (!(now || off || old || late > 15_000 || late < -EVERY * 2) || healed != 0 && t - healed < 1500) return false;
        wasOff = false; healed = t; p.edit().putBoolean("off", false).apply(); return true;
    }
}
