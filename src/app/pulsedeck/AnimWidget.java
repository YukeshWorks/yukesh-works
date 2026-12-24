package app.pulsedeck;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** Home-screen widget: a transparent animation straight on the wallpaper. */
public final class AnimWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { later(c, m, ids); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { later(c, m, new int[]{id}); }
    @Override public void onDeleted(Context c, int[] ids) { for (int i : ids) AnimConfig.delete(c, i); }

    private void later(Context c, AppWidgetManager m, int[] ids) {
        final PendingResult r = goAsync();
        final Context app = c.getApplicationContext();
        new Thread(() -> { try { for (int i : ids) update(app, m, i); } finally { if (r != null) r.finish(); } }).start();
    }

    static int[] size(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        return new int[]{w > 0 ? w : 180, h > 0 ? h : 180};
    }

    static void update(Context c, AppWidgetManager m, int id) {
        int[] s = size(m, id);
        try { m.updateAppWidget(id, AnimEngine.widget(c, AnimConfig.load(c, id), id, s[0], s[1])); }
        catch (RuntimeException | OutOfMemoryError e) { android.util.Log.e("PulseDeck", "widget " + id, e); }
    }
}
