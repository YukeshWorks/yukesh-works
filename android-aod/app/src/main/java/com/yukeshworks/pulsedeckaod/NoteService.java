package com.yukeshworks.pulsedeckaod;

import android.app.Notification;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.provider.Settings;
import android.service.notification.*;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.util.*;
import org.json.*;

/** Which apps have something waiting: icon and count only. The text of a notification is never read, kept or sent. */
public class NoteService extends NotificationListenerService {
  private static volatile NoteService live;
  private static final Map<String, String> ICONS = new HashMap<>();

  static boolean on(Context c) { return Prefs.p(c).getBoolean("notes", false); }
  static boolean allowed(Context c) { String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners"); return s != null && s.contains(c.getPackageName() + "/"); }
  static void set(Context c, boolean on) {
    Prefs.p(c).edit().putBoolean("notes", on).apply();
    if (Build.VERSION.SDK_INT < 24) return;
    try { if (on) { if (allowed(c)) requestRebind(new ComponentName(c, NoteService.class)); } else if (live != null) live.requestUnbind(); } catch (RuntimeException ignored) { }      // off means really off
    tell("");
  }

  @Override public void onListenerConnected() { live = this; if (!on(this) && Build.VERSION.SDK_INT >= 24) { requestUnbind(); return; } tell(""); }
  @Override public void onListenerDisconnected() { live = null; }
  @Override public void onDestroy() { if (live == this) live = null; super.onDestroy(); }
  @Override public void onNotificationPosted(StatusBarNotification n) { if (AodActivity.live != null && counts(n)) tell(name(n.getPackageName())); }
  @Override public void onNotificationRemoved(StatusBarNotification n) { if (AodActivity.live != null) tell(""); }

  private static void tell(String app) { AodActivity a = AodActivity.live; if (a != null) a.notes(app); }

  private boolean counts(StatusBarNotification s) {
    Notification n = s.getNotification();
    if (s.getPackageName().equals(getPackageName()) || s.getPackageName().equals("android") || s.getPackageName().equals("com.android.systemui") || s.isOngoing() || !s.isClearable() || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return false;
    Ranking r = new Ranking(); RankingMap m = getCurrentRanking();
    return Build.VERSION.SDK_INT < 24 || m == null || !m.getRanking(s.getKey(), r) || r.getImportance() > 1;      // skips silent background notices
  }
  private String name(String p) { try { PackageManager m = getPackageManager(); return m.getApplicationLabel(m.getApplicationInfo(p, 0)).toString(); } catch (PackageManager.NameNotFoundException e) { return p.substring(p.lastIndexOf('.') + 1); } }
  private String icon(String p) {
    String s = ICONS.get(p); if (s != null) return s;
    try {
      Drawable d = getPackageManager().getApplicationIcon(p); Bitmap b = Bitmap.createBitmap(84, 84, Bitmap.Config.ARGB_8888); d.setBounds(0, 0, 84, 84); d.draw(new Canvas(b));
      ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.PNG, 100, o); s = "data:image/png;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
    } catch (PackageManager.NameNotFoundException | RuntimeException e) { s = ""; }
    ICONS.put(p, s); return s;
  }

  /** [{"a":"WhatsApp","n":3,"i":"data:..."}], newest first. */
  static String json(Context c) {
    NoteService s = live; JSONArray out = new JSONArray(); if (s == null || !on(c)) return "[]";
    try {
      StatusBarNotification[] all = s.getActiveNotifications(); if (all == null) return "[]";
      List<StatusBarNotification> l = new ArrayList<>(Arrays.asList(all)); l.sort((x, y) -> Long.compare(y.getPostTime(), x.getPostTime()));
      LinkedHashMap<String, Integer> n = new LinkedHashMap<>(); for (StatusBarNotification x : l) if (s.counts(x)) n.merge(x.getPackageName(), 1, Integer::sum);
      for (Map.Entry<String, Integer> e : n.entrySet()) out.put(new JSONObject().put("a", s.name(e.getKey())).put("n", e.getValue()).put("i", s.icon(e.getKey())));
      android.util.Log.i("PulseDeckAOD", "notes " + n.values());
    } catch (JSONException | RuntimeException e) { android.util.Log.w("PulseDeckAOD", "notes " + e); }
    return out.toString();
  }
}
