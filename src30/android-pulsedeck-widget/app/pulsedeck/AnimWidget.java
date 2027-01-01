package app.pulsedeck;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.os.Bundle;

/** Home-screen widget: a transparent animation straight on the wallpaper. */
public final class AnimWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { later(c, m, ids, null); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { later(c, m, new int[]{id}, null); }
    @Override public void onDeleted(Context c, int[] ids) { for (int i : ids) { AnimConfig.delete(c, i); c.getSharedPreferences("keep", 0).edit().remove("n" + i).apply(); } }
    @Override public void onDisabled(Context c) { PxArt.refresh(c, false); if (!KeepAlive.any(c)) KeepAlive.stop(c); }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (KeepAlive.FREE.equals(a) && KeepAlive.saver(c)) { KeepAlive.free(c, 60_000); return; }                     // it rang too early
        if (KeepAlive.BEAT.equals(a) || KeepAlive.FREE.equals(a)) {
            final boolean go = KeepAlive.due(c, i.getBooleanExtra("now", false)); KeepAlive.start(c); if (!go && !KeepAlive.old(c)) return;
            final AppWidgetManager w = AppWidgetManager.getInstance(c); final PendingResult r = goAsync(); final Context app = c.getApplicationContext();
            new Thread(() -> { try { for (int id : w.getAppWidgetIds(new ComponentName(app, AnimWidget.class))) if (go || numbers(app, w, id)) update(app, w, id);
                    KeepAlive.main(app); KeepAlive.shown(app); android.util.Log.i("PulseDeck", go ? "widgets restarted, saver " + KeepAlive.saver(app) : "numbers"); } finally { r.finish(); } }).start(); return;
        }
        KeepAlive.start(c);
        if (PxArt.TAP.equals(a) || PxArt.TICK.equals(a)) {
            final String src = i.getStringExtra("src");
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            later(c, m, m.getAppWidgetIds(new ComponentName(c, AnimWidget.class)), () -> { if (src != null) PxArt.tap(c.getApplicationContext(), src); });
        } else super.onReceive(c, i);
    }

    /** With "first" set, only the widgets that show live values are redrawn. */
    private void later(Context c, AppWidgetManager m, int[] ids, Runnable first) {
        final PendingResult r = goAsync();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try {
                if (first != null) first.run();
                boolean live = false, home = false;
                for (int i : m.getAppWidgetIds(new ComponentName(app, AnimWidget.class))) { String s = AnimConfig.load(app, i).src; live |= PxArt.is(s); home |= s.equals("px_home"); }
                if (first == null) { PxArt.refresh(app, live); PxArt.alarm(app); }      // alarms are lost on a restart; this puts them back
                for (int i : ids) if (first == null || PxArt.is(AnimConfig.load(app, i).src)) update(app, m, i);
                if (first == null && ids.length > 0 && ids.length == m.getAppWidgetIds(new ComponentName(app, AnimWidget.class)).length) KeepAlive.shown(app);
                if (home) { long w = PxArt.p(app).getLong("wAt", 0); PxArt.weather(app); if (PxArt.p(app).getLong("wAt", 0) != w) for (int i : ids) if (AnimConfig.load(app, i).src.equals("px_home")) update(app, m, i); }
            } finally { if (r != null) r.finish(); }
        }).start();
    }

    /** Only a widget whose numbers changed is sent again: sending one makes the home screen build it anew. */
    private static boolean numbers(Context c, AppWidgetManager m, int id) {
        AnimConfig a = AnimConfig.load(c, id); if (!a.stats) return false;
        return !AnimEngine.stats(c, size(m, id)[0] < 215).equals(c.getSharedPreferences("keep", 0).getString("n" + id, ""));
    }

    static int[] size(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        return new int[]{w > 0 ? w : 180, h > 0 ? h : 180};
    }

    static void update(Context c, AppWidgetManager m, int id) {
        int[] s = size(m, id);
        AnimConfig a = AnimConfig.load(c, id);
        if (a.stats) c.getSharedPreferences("keep", 0).edit().putString("n" + id, AnimEngine.stats(c, s[0] < 215)).apply();
        try { m.updateAppWidget(id, AnimEngine.widget(c, a, id, s[0], s[1])); }
        catch (RuntimeException | OutOfMemoryError e) { android.util.Log.e("PulseDeck", "widget " + id, e); }
    }
}
