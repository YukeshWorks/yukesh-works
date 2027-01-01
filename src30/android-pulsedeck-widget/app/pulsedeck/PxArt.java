package app.pulsedeck;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.*;

/** Pixel characters whose picture is the information: battery, time, water, focus, streak, exam, weather. */
final class PxArt {
    static final String TAP = "app.pulsedeck.PX_TAP", TICK = "app.pulsedeck.PX_TICK";
    private static final int[][] DIGIT = {{14,17,17,17,17,17,14},{4,12,4,4,4,4,14},{14,17,1,2,4,8,31},{31,2,4,2,1,17,14},{2,6,10,18,31,2,2},{31,16,30,1,1,17,14},{6,8,16,30,17,17,14},{31,1,2,4,8,8,8},{14,17,17,14,17,17,14},{14,17,17,15,1,2,12}};
    private static final String LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/%";
    private static final String[] SMALL = {"25755","65656","34443","65556","74647","74644","34553","55755","72227","11152","55655","44447","57755","65555","25552","65644","25563","65655","34216","72222","55557","55552","55775","55255","55222","71247","75557","26227","71747","71717","55711","74717","74757","71122","75757","75717","11244","51245"};

    private PxArt() { }
    static SharedPreferences p(Context c) { return c.getSharedPreferences("pixel", 0); }
    static boolean is(String src) { return src.startsWith("px_"); }
    static boolean tappable(String src) { return src.equals("px_tank") || src.equals("px_tree") || src.equals("px_mine"); }

    static String day(long t) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(t)); }
    static String today() { return day(System.currentTimeMillis()); }
    private static long dayN(String s) { try { return java.time.LocalDate.parse(s).toEpochDay(); } catch (RuntimeException e) { return 0; } }

    static int glass(Context c) { return today().equals(p(c).getString("gDay", "")) ? p(c).getInt("glass", 0) : 0; }
    static void glass(Context c, int n) { p(c).edit().putString("gDay", today()).putInt("glass", Math.max(0, Math.min(12, n))).apply(); }
    static int streak(Context c) { String l = p(c).getString("last", ""); return !l.isEmpty() && dayN(today()) - dayN(l) <= 1 ? p(c).getInt("streak", 0) : 0; }
    static boolean doneToday(Context c) { return today().equals(p(c).getString("last", "")); }
    static void markDone(Context c) { if (!doneToday(c)) p(c).edit().putInt("streak", streak(c) + 1).putString("last", today()).apply(); }
    static int minutes(Context c) { return p(c).getInt("mins", 25); }
    static long focusEnd(Context c) { return p(c).getLong("end", 0); }
    static String exam(Context c) { return p(c).getString("exam", ""); }
    static long daysLeft(Context c) { return exam(c).isEmpty() ? -1 : Math.max(0, dayN(exam(c)) - dayN(today())); }
    static void exam(Context c, String d) { p(c).edit().putString("exam", d).putString("from", today()).apply(); }

    /** What a tap on the home screen does. */
    static void tap(Context c, String src) {
        if (src.equals("px_tank")) glass(c, glass(c) + 1);
        else if (src.equals("px_tree")) markDone(c);
        else if (src.equals("px_mine")) {
            long now = System.currentTimeMillis(), end = focusEnd(c);
            if (end > 0) p(c).edit().putLong("end", 0).apply();                         // stop, or clear the treasure
            else { p(c).edit().putLong("end", now + minutes(c) * 60000L).apply(); }
            alarm(c);
        }
    }

    /** One wake-up when the focus time ends, and a gentle refresh every 15 minutes only while the phone is awake. */
    static void alarm(Context c) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long end = focusEnd(c);
        PendingIntent e = tick(c, 2);
        if (end <= System.currentTimeMillis()) { m.cancel(e); return; }
        try { m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end + 300, e); }
        catch (SecurityException x) { m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end + 300, e); }
    }
    static void refresh(Context c, boolean on) {
        AlarmManager m = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (on) m.setInexactRepeating(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + 900000, 900000, tick(c, 1)); else m.cancel(tick(c, 1));
    }
    private static PendingIntent tick(Context c, int n) { return PendingIntent.getBroadcast(c, n, new Intent(c, AnimWidget.class).setAction(TICK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    // ---------------------------------------------------------------- picture for the value right now
    private static int near(int v, int... of) { int b = of[0]; for (int o : of) if (o <= v) b = o; return b; }

    static String state(Context c, String key) {
        switch (key) {
            case "fire": { int l = battery(c); return (charging(c) ? "c" : "b") + String.format(Locale.US, "%03d", Math.max(10, Math.min(100, Math.round(l / 10f) * 10))); }
            case "tank": return "" + Math.min(8, glass(c));
            case "tree": return String.format(Locale.US, "%02d", near(streak(c), 0, 1, 3, 5, 7, 10, 14, 20, 30));
            case "rocket": {
                long left = daysLeft(c); if (left < 0) return "35"; if (left == 0) return "99";
                long span = Math.max(1, dayN(exam(c)) - dayN(p(c).getString("from", today())));
                return String.format(Locale.US, "%02d", near(Math.round(100 - 100f * left / span), 6, 20, 35, 50, 65, 80, 97));
            }
            case "home": { String w = p(c).getString("wx", "clear"); int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY); return w.equals("clear") && (h < 6 || h >= 19) ? "night" : w; }
            case "run": { int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY); return h < 5 || h >= 20 ? "night" : h < 7 ? "dawn" : h >= 18 ? "dusk" : "day"; }
            case "mine": { long e = focusEnd(c); return e == 0 ? "idle" : e > System.currentTimeMillis() ? "dig" : "done"; }
            default: return "a";
        }
    }

    static AnimEngine.Clip load(Context c, String src, int side) throws IOException {
        boolean thumb = src.endsWith("#"); if (thumb) src = src.substring(0, src.length() - 1);
        String key = src.substring(3), want = state(c, key) + "_", dir = "px/" + key, file = null;
        AnimEngine.Clip k = new AnimEngine.Clip();
        String[] all = c.getAssets().list(dir);
        if (all == null || all.length == 0) return k;
        for (String f : all) if (f.startsWith(want)) file = f;
        if (file == null) file = all[0];
        String[] q = file.replace(".png", "").split("_");
        int n = Integer.parseInt(q[1]); k.interval = Math.max(33, Integer.parseInt(q[2]));
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inScaled = false;
        Bitmap strip; try (InputStream in = c.getAssets().open(dir + "/" + file)) { strip = BitmapFactory.decodeStream(in, null, o); }
        if (strip == null) return k;
        int w = strip.getWidth(), h = strip.getHeight() / n, vw = key.equals("sand") ? 60 : w, z = Math.max(1, side / vw);
        for (int i = 0; i < n; i++) {
            Bitmap f = Bitmap.createBitmap(strip, 0, i * h, w, h).copy(Bitmap.Config.ARGB_8888, true);
            numbers(c, key, f);
            if (key.equals("sand")) { f = Bitmap.createBitmap(f, 34, 0, 60, 60); if (thumb) { Calendar t = Calendar.getInstance(); clock(f, t.get(Calendar.HOUR), t.get(Calendar.MINUTE)); } }
            k.frames.add(z > 1 ? Bitmap.createScaledBitmap(f, vw * z, h * z, false) : f);        // whole pixels stay sharp
        }
        return k;
    }

    private static void numbers(Context c, String key, Bitmap b) {
        final int INK = 0xFF14121C, W = 0xFFFFFFFF, Y = 0xFFFFD54A;
        switch (key) {
            case "fire": { String s = "" + battery(c); big(b, s, 30 - (s.length() * 12 - 2) / 2, 24, 2, W, INK); break; }
            case "tank": { int n = glass(c); String s = n + "/8"; small(b, s, 30 - s.length() * 2, 5, n >= 8 ? Y : W, INK); break; }
            case "tree": { int n = streak(c); String s = "" + n; big(b, s, 4, 4, 2, W, 0xFF1F2B4A); small(b, n == 1 ? "DAY" : "DAYS", 6 + s.length() * 12, 13, W, INK); if (!doneToday(c)) small(b, "TAP TODAY", 12, 52, W, INK); break; }
            case "rocket": {
                long d = daysLeft(c);
                if (d < 0) { small(b, "SET YOUR", 7, 20, W, INK); small(b, "EXAM DATE", 7, 29, Y, INK); }
                else if (d == 0) { small(b, "TODAY", 7, 16, Y, INK); small(b, "YOU ARE READY", 7, 25, W, INK); }
                else { String s = "" + d; int z = s.length() > 2 ? 3 : 4; big(b, s, 6, 8, z, W, 0xFF0B1026); small(b, d == 1 ? "DAY LEFT" : "DAYS LEFT", 7, 41, Y, INK); }
                break; }
            case "home": {
                if (!p(c).contains("temp")) { small(b, "SET CITY", 92, 8, Y, INK); break; }
                int t = p(c).getInt("temp", 0); String s = "" + Math.abs(t); int x = 121 - s.length() * 12;
                if (t < 0) { rect(b, x - 7, 11, 6, 4, INK); rect(b, x - 6, 12, 4, 2, W); }
                big(b, s, x, 6, 2, W, INK); rect(b, 122, 5, 1, 1, W); rect(b, 121, 6, 1, 1, W); rect(b, 123, 6, 1, 1, W); rect(b, 122, 7, 1, 1, W);
                String n = p(c).getString("wx", "clear"); n = n.equals("cloud") ? "CLOUDY" : n.toUpperCase(Locale.US); small(b, n, 125 - n.length() * 4, 24, W, INK); break; }
            case "run": {
                Calendar n = Calendar.getInstance(); float k = (n.get(Calendar.HOUR_OF_DAY) * 60 + n.get(Calendar.MINUTE)) / 1440f;
                rect(b, 6, 54, 116, 3, 0xFF1B1622); int m = Math.round(k * 114);
                for (int i = 0; i < m; i++) rect(b, 7 + i, 55, 1, 1, Color.rgb(255, 122 + 91 * i / 114, 89 - 15 * i / 114));
                rect(b, 6 + m, 53, 2, 5, W); small(b, Math.round(k * 100) + "%", 6, 4, W, INK); break; }
            case "mine": if (focusEnd(c) > 0 && focusEnd(c) <= System.currentTimeMillis()) small(b, "DONE", 22, 6, Y, INK); else if (focusEnd(c) == 0) small(b, "TAP " + minutes(c), 18, 8, Y, INK); break;
            default: break;
        }
    }

    private static void clock(Bitmap b, int h, int m) {
        String a = "" + (h == 0 ? 12 : h), q = String.format(Locale.US, "%02d", m); int x = 30 - (a.length() * 12 + 2 + 24) / 2, col = 0xFFFFB347, o = 0xFF14121C;
        big(b, a, x, 14, 2, col, o); x += a.length() * 12; rect(b, x, 18, 2, 2, col); rect(b, x, 24, 2, 2, col); big(b, q, x + 4, 14, 2, col, o);
    }
    private static void rect(Bitmap b, int x, int y, int w, int h, int c) { for (int j = Math.max(0, y); j < Math.min(b.getHeight(), y + h); j++) for (int i = Math.max(0, x); i < Math.min(b.getWidth(), x + w); i++) b.setPixel(i, j, c); }
    private static void big(Bitmap b, String s, int x, int y, int k, int c, int o) {
        for (int pass = 1; pass >= 0; pass--) for (int n = 0; n < s.length(); n++) { int[] g = DIGIT[s.charAt(n) - '0'];
            for (int j = 0; j < 7; j++) for (int i = 0; i < 5; i++) if ((g[j] >> (4 - i) & 1) == 1) rect(b, x + n * 6 * k + i * k - pass, y + j * k - pass, k + 2 * pass, k + 2 * pass, pass == 1 ? o : c); }
    }
    private static void small(Bitmap b, String s, int x, int y, int c, int o) {
        int w = -1; for (char q : s.toCharArray()) w += q == ' ' ? 2 : 4;
        rect(b, x - 1, y - 2, w + 2, 9, o); rect(b, x - 2, y - 1, w + 4, 7, o);
        for (char q : s.toCharArray()) { int g = LETTERS.indexOf(q);
            if (g >= 0) for (int j = 0; j < 5; j++) for (int i = 0; i < 3; i++) if (((SMALL[g].charAt(j) - '0') >> (2 - i) & 1) == 1) rect(b, x + i, y + j, 1, 1, c);
            x += q == ' ' ? 2 : 4; }
    }

    // ---------------------------------------------------------------- real values
    private static Intent power(Context c) { try { return c.getApplicationContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); } catch (RuntimeException e) { return null; } }
    static int battery(Context c) { Intent i = power(c); return i == null ? 50 : Math.max(0, Math.min(100, Math.round(100f * i.getIntExtra(BatteryManager.EXTRA_LEVEL, 50) / Math.max(1, i.getIntExtra(BatteryManager.EXTRA_SCALE, 100))))); }
    static boolean charging(Context c) { Intent i = power(c); return i != null && i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0; }

    private static JSONObject get(String u) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection(); h.setConnectTimeout(8000); h.setReadTimeout(8000);
        try (InputStream in = h.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream()) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); return new JSONObject(o.toString("UTF-8")); }
        finally { h.disconnect(); }
    }
    /** Off the main thread. Returns the city found, or null. */
    static String setCity(Context c, String name) throws Exception {
        JSONArray r = get("https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + URLEncoder.encode(name, "UTF-8")).optJSONArray("results");
        if (r == null || r.length() == 0) return null;
        JSONObject o = r.getJSONObject(0);
        p(c).edit().putString("city", o.getString("name")).putString("lat", "" + o.getDouble("latitude")).putString("lon", "" + o.getDouble("longitude")).remove("temp").putLong("wAt", 0).apply();
        weather(c); return o.getString("name");
    }
    static void weather(Context c) {
        SharedPreferences s = p(c); if (!s.contains("lat") || System.currentTimeMillis() - s.getLong("wAt", 0) < 1700000) return;
        try {
            JSONObject o = get("https://api.open-meteo.com/v1/forecast?latitude=" + s.getString("lat", "0") + "&longitude=" + s.getString("lon", "0") + "&current=temperature_2m,weather_code").getJSONObject("current");
            int w = o.getInt("weather_code"); String k = w >= 95 ? "storm" : w >= 71 && w <= 77 || w == 85 || w == 86 ? "snow" : w >= 51 ? "rain" : w >= 2 ? "cloud" : "clear";
            s.edit().putInt("temp", (int) Math.round(o.getDouble("temperature_2m"))).putString("wx", k).putLong("wAt", System.currentTimeMillis()).apply();
        } catch (Exception e) { android.util.Log.w("PulseDeck", "weather " + e); }
    }
}
