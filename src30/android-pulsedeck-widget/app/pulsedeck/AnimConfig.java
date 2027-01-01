package app.pulsedeck;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

/** Everything the user can choose for one animated widget. */
final class AnimConfig {
    String src = "m_pulse";      // built-in key, or "c:<folder>" for the user's own media
    int pos = 4;               // 0..8, 3x3 grid
    int size = 80;             // % of the widget
    int speed = 100;           // %
    int opacity = 100, rotate = 0;
    String motion = "none", glow = "none", key = "none", shape = "none";
    int cut = 40;
    boolean flip = false, stats = false, front = true;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("anim_widgets", 0); }

    static AnimConfig load(Context c, int id) {
        SharedPreferences p = prefs(c);
        String s = p.getString("w_" + id, null);
        AnimConfig a = parse(s != null ? s : p.getString("draft", null));
        if (s == null && id != 0) a.save(c, id);     // a new widget starts as whatever is set up in the studio
        return a;
    }

    void save(Context c, int id) { prefs(c).edit().putString(id == 0 ? "draft" : "w_" + id, json()).apply(); }

    static void delete(Context c, int id) { prefs(c).edit().remove("w_" + id).apply(); }

    private String json() {
        try {
            return new JSONObject().put("src", src).put("pos", pos).put("size", size).put("speed", speed).put("op", opacity)
                .put("rot", rotate).put("mo", motion).put("gl", glow).put("key", key).put("sh", shape).put("cut", cut)
                .put("flip", flip).put("stats", stats).put("front", front).toString();
        } catch (Exception e) { return "{}"; }
    }

    static AnimConfig parse(String s) {
        AnimConfig a = new AnimConfig();
        if (s == null) return a;
        try {
            JSONObject o = new JSONObject(s);
            a.src = o.optString("src", a.src); a.src = a.src.equals("rift") ? "ember" : a.src.equals("bat") ? "storm" : a.src; a.src = a.src.matches("pulse|pulse(happy|tired|back|crawl)|fight") ? "m_pulse" : a.src.matches("hex(idle|taunt|angry|wake|return|crawl)") ? "m_hex" : a.src.equals("ink") ? "jelly" : a.src.equals("nyx") ? "yumi" : a.src.equals("guardian") ? "ghost" : a.src;   // joined or removed in 2.2
            a.pos = o.optInt("pos", a.pos); a.size = o.optInt("size", a.size);
            a.speed = o.optInt("speed", a.speed); a.opacity = o.optInt("op", a.opacity); a.rotate = o.optInt("rot", a.rotate);
            a.motion = o.optString("mo", a.motion); a.glow = o.optString("gl", a.glow); a.key = o.optString("key", a.key);
            a.shape = o.optString("sh", a.shape); a.cut = o.optInt("cut", a.cut); a.flip = o.optBoolean("flip", a.flip);
            a.stats = o.optBoolean("stats", a.stats); a.front = o.optBoolean("front", a.front);
        } catch (Exception ignored) { }
        return a;
    }

    /** Same text, same pictures. */
    String key() { return json(); }
    AnimConfig copy() { return parse(json()); }
    boolean custom() { return src.startsWith("c:"); }
}
