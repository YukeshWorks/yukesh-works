package app.pulsedeck;

import android.app.ActivityManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.*;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.provider.OpenableColumns;
import android.util.DisplayMetrics;
import android.view.View;
import android.view.WindowManager;
import android.widget.RemoteViews;
import java.io.*;
import java.util.*;

/** Loads frames, bakes the chosen style into transparent bitmaps, and builds the widget. */
final class AnimEngine {
    /** The same creatures, names and groups as the Windows, Chrome and AOD versions. */
    static final String[][] BUGS = {{"lumen", "Lumen"}, {"volt", "Volt"}, {"beetle", "Tank"}};
    static final String[][] SPIDERS = {{"pulse_spider", "Pulse"}, {"hex_spider", "Hex"}, {"m_pulse", "Pulse moods"}, {"m_hex", "Hex moods"}, {"mech_spider", "Mech spider"}, {"glitch", "Glitch Phantom"}, {"nox", "Nox"}, {"centi", "Cyber Centipede"}, {"mech_wire", "Mech wire"}, {"web", "Spider web"}};
    static final String[][] PETS = {{"ember", "Ember Bat"}, {"ember_hang", "Ember asleep"}, {"storm", "Storm Bat"}, {"storm_hang", "Storm asleep"}, {"ghost", "Ghost"}, {"jelly", "Jellyfish"}, {"heart", "Dragon heart"}, {"mecha", "Mecha core"}, {"yumi", "Yumi"}, {"paws", "Paw trail"}};
    static final String[][] PEOPLE = {{"ronin", "Ronin-0"}, {"valka", "Valka"}, {"kick_a", "Kickboxer"}, {"kick_b", "Kickboxer 2"}, {"boxer", "Boxer"}, {"smoke_a", "Last light"}, {"smoke_b", "Last light 2"}, {"campfire", "Campfire"}, {"ramen", "Night ramen"}, {"guitar", "Rooftop"}, {"smith", "Swordsmith"}};
    static final String[][] PIXEL = {{"px_run", "Day runner"}, {"px_sand", "Sand clock"}, {"px_fire", "Battery fire"}, {"px_tank", "Water tank"}, {"px_mine", "Focus miner"}, {"px_tree", "Streak tree"}, {"px_rocket", "Exam rocket"}, {"px_home", "Weather house"}};
    static final String[][] MORE = {{"spider", "Thread spider"}, {"signal", "Signal spirit"}, {"sweeper", "Sweeper"}, {"battery_eye", "Eye left"}, {"motion_eye", "Eye right"}, {"motion_rack", "RAM rack"}, {"motion_relay", "Relay"}, {"motion_archive", "Archive"}, {"motion_buds", "Buds"}};
    static final String[] GROUPS = {"Bugs", "Spiders", "Creatures", "People", "Pixel", "More"};
    static final String[][][] SETS = {BUGS, SPIDERS, PETS, PEOPLE, PIXEL, MORE};
    /** The name shown to people. */
    static String name(Context c, String src) { for (String[][] g : SETS) for (String[] a : g) if (a[0].equals(src)) return a[1]; return "Your picture"; }
    static String[][] set(String g) { for (int i = 0; i < GROUPS.length; i++) if (GROUPS[i].equals(g)) return SETS[i]; return BUGS; }
    static final int MAX_FRAMES = 30, IMPORT_SIDE = 420;

    private AnimEngine() { }

    static final class Clip { final List<Bitmap> frames = new ArrayList<>(); int interval = 83, w, h; List<Reel.Cell[]> cells; }   // cells: only for layered animations

    static File customDir(Context c) { File d = new File(c.getFilesDir(), "anim"); d.mkdirs(); return d; }

    static List<String> customs(Context c) {
        String[] n = customDir(c).list();
        List<String> out = new ArrayList<>();
        if (n != null) { Arrays.sort(n, Collections.reverseOrder()); for (String s : n) if (!s.startsWith("tmp")) out.add(s); }
        return out;
    }

    static void deleteDir(File d) { File[] f = d.listFiles(); if (f != null) for (File x : f) x.delete(); d.delete(); }

    // ---------------------------------------------------------------- loading
    static Clip load(Context c, String src, int side) {
        Clip k = new Clip();
        try {
            if (PxArt.is(src)) return PxArt.load(c, src, side);
            Reel reel = Reel.open(c, src); if (reel != null) return reel.flat(side);
            if (src.startsWith("c:")) {
                File d = new File(customDir(c), src.substring(2));
                File[] fs = d.listFiles((x, n) -> n.endsWith(".png"));
                if (fs != null) { Arrays.sort(fs); for (File f : fs) { Bitmap b = BitmapFactory.decodeFile(f.getPath()); if (b != null) k.frames.add(fit(b, side)); } }
                File t = new File(d, "interval");
                if (t.exists()) try (Scanner s = new Scanner(t)) { k.interval = Math.max(33, s.nextInt()); }
            } else {
                String[] n = c.getAssets().list("anim/" + src);
                if (n != null) { Arrays.sort(n); for (String f : n) if (f.equals("ms")) { try (Scanner t = new Scanner(c.getAssets().open("anim/" + src + "/ms"))) { k.interval = Math.max(33, t.nextInt()); } } else try (InputStream in = c.getAssets().open("anim/" + src + "/" + f)) { Bitmap b = BitmapFactory.decodeStream(in); if (b != null) k.frames.add(fit(b, side)); } }
            }
        } catch (IOException | RuntimeException ignored) { }
        return k;
    }

    private static Bitmap fit(Bitmap b, int side) {
        int m = Math.max(b.getWidth(), b.getHeight());
        if (m <= side) return b;
        float s = side / (float) m;
        return Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true);
    }

    // ---------------------------------------------------------------- importing the user's own media
    /** Looks inside the file: files kept in Documents often carry no type or a wrong one. */
    private static boolean isVideo(Context c, Uri u) {
        byte[] h = new byte[12]; int n = 0;
        try (InputStream in = c.getContentResolver().openInputStream(u)) { for (int r; n < 12 && (r = in.read(h, n, 12 - n)) > 0; ) n += r; } catch (IOException | RuntimeException ignored) { }
        if (n == 12) {
            String s = new String(h, java.nio.charset.StandardCharsets.ISO_8859_1), brand = s.substring(8);
            if (s.startsWith("ftyp", 4)) return !brand.matches("hei.|hev.|mif1|msf1|avif|avis");      // MP4 and MOV, but not HEIC or AVIF photos
            if (s.startsWith("\u001aE\u00df\u00a3") || s.startsWith("RIFF") && brand.equals("AVI ")) return true;
            if (s.startsWith("GIF8") || s.startsWith("\u0089PNG") || s.startsWith("\u00ff\u00d8") || s.startsWith("RIFF")) return false;
        }
        return String.valueOf(c.getContentResolver().getType(u)).startsWith("video/");
    }

    /** Returns the new folder name. Runs off the main thread. */
    static String importMedia(Context c, List<Uri> uris) throws Exception {
        List<Uri> list = new ArrayList<>(uris);
        final Map<Uri, String> names = new HashMap<>();
        for (Uri u : list) names.put(u, name(c, u));
        list.sort((a, b) -> natural(names.get(a), names.get(b)));
        File d = new File(customDir(c), "tmp" + System.currentTimeMillis());
        d.mkdirs();
        int interval = 83;
        try {
            Uri first = list.get(0);
            if (isVideo(c, first)) interval = video(c, first, d);
            else if (list.size() > 1) {
                int i = 0;
                for (Uri u : list) { if (i >= MAX_FRAMES) break; Bitmap b = still(c, u); if (b != null) write(b, d, i++); }
                if (i == 0) throw new IOException("unreadable");
            } else {
                byte[] raw = bytes(c, first);
                if (raw.length > 4 && raw[0] == 'G' && raw[1] == 'I' && raw[2] == 'F') interval = gif(raw, d);
                else { Bitmap b = still(c, first); if (b == null) throw new IOException("unreadable"); write(b, d, 0); }
            }
            try (FileWriter w = new FileWriter(new File(d, "interval"))) { w.write(String.valueOf(interval)); }
            String name = String.valueOf(System.currentTimeMillis());
            if (!d.renameTo(new File(customDir(c), name))) throw new IOException("save");
            return name;
        } catch (Exception | OutOfMemoryError e) { deleteDir(d); throw new Exception(e); }
    }

    private static int gif(byte[] raw, File d) throws IOException {
        Movie m = Movie.decodeByteArray(raw, 0, raw.length);
        if (m == null || m.width() <= 0) throw new IOException("gif");
        int dur = m.duration(), n = dur <= 0 ? 1 : Math.max(2, Math.min(MAX_FRAMES, Math.round(dur / 70f)));
        float s = Math.min(1f, IMPORT_SIDE / (float) Math.max(m.width(), m.height()));
        for (int i = 0; i < n; i++) {
            Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(m.width() * s)), Math.max(1, Math.round(m.height() * s)), Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(b); g.scale(s, s);
            m.setTime(n == 1 ? 0 : (int) ((long) dur * i / n)); m.draw(g, 0, 0);
            write(b, d, i); b.recycle();
        }
        return n == 1 ? 83 : dur / n;
    }

    private static int video(Context c, Uri u, File d) throws Exception {
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(c, u);
            String ds = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            long dur = Math.max(200, Math.min(3000, ds == null ? 1000 : Long.parseLong(ds)));     // first 3 seconds
            int n = (int) Math.max(2, Math.min(MAX_FRAMES, dur / 100)), w = 0;
            for (int i = 0; i < n; i++) {
                Bitmap b = r.getFrameAtTime(dur * 1000 * i / n, MediaMetadataRetriever.OPTION_CLOSEST);
                if (b == null) continue;
                write(fit(b, IMPORT_SIDE), d, w++);
            }
            if (w == 0) throw new IOException("video");
            return (int) (dur / n);
        } finally { try { r.release(); } catch (Exception ignored) { } }
    }

    private static Bitmap still(Context c, Uri u) {
        try {
            if (Build.VERSION.SDK_INT >= 28) {
                return ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.getContentResolver(), u), (dec, info, s) -> {
                    dec.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                    float k = Math.min(1f, IMPORT_SIDE / (float) Math.max(w, h));
                    dec.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
                }).copy(Bitmap.Config.ARGB_8888, false);
            }
            byte[] raw = bytes(c, u);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
            o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, Math.max(o.outWidth, o.outHeight) / IMPORT_SIDE)));
            o.inJustDecodeBounds = false;
            Bitmap b = BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
            return b == null ? null : fit(b, IMPORT_SIDE);
        } catch (Exception e) { return null; }
    }

    private static byte[] bytes(Context c, Uri u) throws IOException {
        try (InputStream in = c.getContentResolver().openInputStream(u); ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 40_000_000) throw new IOException("too big"); }
            return o.toByteArray();
        }
    }

    private static void write(Bitmap b, File d, int i) throws IOException {
        try (FileOutputStream o = new FileOutputStream(new File(d, String.format(Locale.US, "%03d.png", i)))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
    }

    private static String name(Context c, Uri u) {
        try (Cursor q = c.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst() && q.getString(0) != null) return q.getString(0);
        } catch (Exception ignored) { }
        return u.toString();
    }

    /** frame_2 before frame_10 */
    static int natural(String a, String b) {
        int i = 0, j = 0;
        while (i < a.length() && j < b.length()) {
            char x = a.charAt(i), y = b.charAt(j);
            if (Character.isDigit(x) && Character.isDigit(y)) {
                int p = i, q = j;
                while (p < a.length() && Character.isDigit(a.charAt(p))) p++;
                while (q < b.length() && Character.isDigit(b.charAt(q))) q++;
                int r = new java.math.BigInteger(a.substring(i, p)).compareTo(new java.math.BigInteger(b.substring(j, q)));
                if (r != 0) return r;
                i = p; j = q;
            } else {
                int r = Character.compare(Character.toLowerCase(x), Character.toLowerCase(y));
                if (r != 0) return r;
                i++; j++;
            }
        }
        return (a.length() - i) - (b.length() - j);
    }

    // ---------------------------------------------------------------- baking
    private static Bitmap cutOut(Bitmap src, AnimConfig a) {
        int w = src.getWidth(), h = src.getHeight(); int[] p = new int[w * h];
        src.getPixels(p, 0, w, 0, 0, w, h);
        float t = a.cut;
        for (int i = 0; i < p.length; i++) {
            int c = p[i], al = c >>> 24, r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
            double dist;
            if (a.key.equals("green")) dist = 255 - Math.max(0, g - Math.max(r, b)) * 2.0;
            else { int q = a.key.equals("black") ? 0 : 255; dist = Math.sqrt((r - q) * (r - q) + (g - q) * (g - q) + (b - q) * (b - q)); }
            if (a.key.equals("green")) { dist = Math.max(0, dist); if (g > Math.max(r, b)) g = Math.max(r, b); }
            if (dist < t) al = 0; else if (dist < t * 1.6) al = (int) (al * (dist - t) / (t * .6));
            p[i] = al << 24 | r << 16 | g << 8 | b;
        }
        return Bitmap.createBitmap(p, w, h, Bitmap.Config.ARGB_8888);
    }

    private static Bitmap shaped(Bitmap s, String shape) {
        int w = s.getWidth(), h = s.getHeight();
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        if (shape.equals("circle")) {
            int d = Math.min(w, h); Bitmap o = Bitmap.createBitmap(d, d, Bitmap.Config.ARGB_8888);
            BitmapShader sh = new BitmapShader(s, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            Matrix m = new Matrix(); m.setTranslate((d - w) / 2f, (d - h) / 2f); sh.setLocalMatrix(m); p.setShader(sh);
            new Canvas(o).drawCircle(d / 2f, d / 2f, d / 2f, p); return o;
        }
        Bitmap o = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); float r = Math.min(w, h) * .16f;
        p.setShader(new BitmapShader(s, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(o).drawRoundRect(0, 0, w, h, r, r, p); return o;
    }

    /** Width and height the chosen turn and motion need. */
    static float[] room(AnimConfig a, float w, float h) {
        double rad = Math.toRadians(a.rotate), cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
        float bw = (float) (w * cs + h * sn), bh = (float) (w * sn + h * cs), m = Math.max(w, h);
        if (a.motion.equals("spin")) bw = bh = (float) Math.hypot(w, h);
        if (a.motion.equals("swing")) { bw += h * .30f; bh += w * .10f; }
        if (a.motion.equals("float")) bh += m * .10f;
        if (a.motion.equals("bounce")) bh += m * .12f;
        if (a.motion.equals("breathe")) { bw *= 1.09f; bh *= 1.09f; }
        return new float[]{bw, bh};
    }

    /** boxPx: longest side the animation is shown at. budget: bytes all frames together may use. */
    static Clip bake(Context c, AnimConfig a, int boxPx, long budget) {
        Reel reel = Reel.open(c, a.src);
        if (reel != null) return reel.bake(a, boxPx, budget);
        Clip in = load(c, a.src, IMPORT_SIDE);
        if (in.frames.isEmpty()) { in = load(c, "m_pulse", IMPORT_SIDE); }
        Clip out = new Clip();
        int n = in.frames.size();
        if (n == 0) return out;
        boolean moves = !a.motion.equals("none");
        int total = n, base = in.interval;
        if (moves) { if (n == 1) { total = 20; base = 100; } else total = Math.min(MAX_FRAMES, n * Math.max(1, Math.round(24f / n))); if (total % n != 0 && n > 1) total = n; }
        out.interval = Math.max(33, Math.round(base * 100f / Math.max(25, a.speed)));

        List<Bitmap> src = new ArrayList<>();
        for (Bitmap b : in.frames) {
            if (a.custom() && !a.key.equals("none")) b = cutOut(b, a);
            if (a.custom() && !a.shape.equals("none")) b = shaped(b, a.shape);
            src.add(b);
        }
        float w = 0, h = 0;
        for (Bitmap b : src) { w = Math.max(w, b.getWidth()); h = Math.max(h, b.getHeight()); }
        float m = Math.max(w, h); float[] room = room(a, w, h); float bw = room[0], bh = room[1];
        boolean glow = !a.glow.equals("none");
        float gr = m * .05f;
        if (glow) { bw += gr * 4; bh += gr * 4; }

        float k = boxPx / Math.max(bw, bh);
        double cap = Math.sqrt(budget / (4.0 * total) / (bw * bh));
        k = (float) Math.min(Math.min(k, cap), 2.0);
        int ow = Math.max(1, Math.round(bw * k)), oh = Math.max(1, Math.round(bh * k));
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG); p.setAlpha(Math.round(a.opacity * 2.55f));
        Paint blur = new Paint(); if (glow) blur.setMaskFilter(new BlurMaskFilter(Math.max(1f, gr), BlurMaskFilter.Blur.NORMAL));
        Paint gp = new Paint(Paint.FILTER_BITMAP_FLAG);
        if (glow) { gp.setColor(Color.parseColor(a.glow)); gp.setAlpha(Math.round(a.opacity * 2.2f)); }
        Bitmap[] gb = new Bitmap[n]; int[][] go = new int[n][2];
        for (int i = 0; i < total; i++) {
            Bitmap s = src.get(i % n);
            double ph = 2 * Math.PI * i / total;
            Bitmap o = Bitmap.createBitmap(ow, oh, Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(o);
            g.scale(k, k); g.translate(bw / 2, bh / 2);
            float ang = a.rotate;
            switch (a.motion) {
                case "float": g.translate(0, (float) Math.sin(ph) * m * .05f); break;
                case "breathe": { float z = 1 + .04f * (float) Math.sin(ph); g.scale(z, z); break; }
                case "bounce": g.translate(0, m * .06f - (float) Math.abs(Math.sin(ph)) * m * .12f); break;
                case "swing": ang += 8 * Math.sin(ph); break;
                case "spin": ang += 360f * i / total; break;
                default:
            }
            g.rotate(ang); if (a.flip) g.scale(-1, 1);
            float x = -s.getWidth() / 2f, y = -s.getHeight() / 2f;
            if (glow) { int z = i % n; if (gb[z] == null) gb[z] = s.extractAlpha(blur, go[z]); g.drawBitmap(gb[z], x + go[z][0], y + go[z][1], gp); }
            g.drawBitmap(s, x, y, p);
            out.frames.add(o);
        }
        out.w = ow; out.h = oh;
        return out;
    }

    /** The pictures last made for each look. Making them is the heavy part, and most redraws need the very same ones again. */
    private static final Map<String, java.lang.ref.SoftReference<Clip>> MADE = new HashMap<>();
    private static Clip baked(Context c, AnimConfig a, int box, long budget) {
        if (PxArt.is(a.src)) return bake(c, a, box, budget);                             // these show live values
        String key = a.key() + "|" + box + "|" + budget;
        synchronized (MADE) {
            java.lang.ref.SoftReference<Clip> r = MADE.get(key); Clip k = r == null ? null : r.get();
            if (k == null) { k = bake(c, a, box, budget); if (MADE.size() > 8) MADE.clear(); MADE.put(key, new java.lang.ref.SoftReference<>(k)); }
            return k;
        }
    }

    // ---------------------------------------------------------------- widget
    static RemoteViews widget(Context c, AnimConfig a, int id, int wDp, int hDp) {
        DisplayMetrics dm = new DisplayMetrics();
        ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).getDefaultDisplay().getRealMetrics(dm);
        long screen = (long) dm.widthPixels * dm.heightPixels, budget = a.src.startsWith("c:") || PxArt.is(a.src) ? Math.min(14_000_000L, 4 * screen) : Math.min(15_000_000L, 23 * screen / 4);      // Android allows about 6 bytes per screen pixel
        int W = Math.round(wDp * dm.density), H = Math.round(hDp * dm.density);
        int box = Math.max(24, Math.round(Math.max(W, H) * a.size / 100f));
        Clip clip = baked(c, a, box, budget);
        boolean rest = ((android.os.PowerManager) c.getSystemService(Context.POWER_SERVICE)).isPowerSaveMode();      // Battery saver: one still picture

        String pkg = c.getPackageName();
        RemoteViews v = new RemoteViews(pkg, res(c, "layout", "anim_widget"));
        // A fresh flip-book every time. Android's own one stops when the screen goes off and may never hear that it is on again.
        int flip = res(c, "id", "anim_flipper"), reel = res(c, "id", "anim_reel");
        RemoteViews book = new RemoteViews(pkg, res(c, "layout", "anim_flip"));
        if (clip.w > 0) {
            float s = Math.min(W * a.size / 100f / clip.w, H * a.size / 100f / clip.h);
            int w = Math.round(clip.w * s), h = Math.round(clip.h * s);
            int fx = Math.max(0, W - w), fy = Math.max(0, H - h), l = fx * (a.pos % 3) / 2, t = fy * (a.pos / 3) / 2;
            v.setViewPadding(res(c, "id", "anim_holder"), l, t, fx - l, fy - t);
            overlay(c, v, a.src, l, t, w, h);
            if (clip.cells != null) layers(c, book, flip, clip, s, w, h, rest);
        }
        for (Bitmap b : rest && clip.frames.size() > 1 ? clip.frames.subList(0, 1) : clip.frames) {
            RemoteViews f = new RemoteViews(pkg, res(c, "layout", "anim_frame"));
            f.setImageViewBitmap(res(c, "id", "anim_image"), b);
            book.addView(flip, f);
        }
        book.setInt(flip, "setFlipInterval", rest ? 3_600_000 : clip.interval);
        v.removeAllViews(reel); v.addView(reel, book);
        boolean small = wDp < 215;
        String text = a.stats ? stats(c, small) : "";
        int back = res(c, "id", "anim_stats_back"), front = res(c, "id", "anim_stats_front");
        v.setTextViewText(back, text); v.setTextViewText(front, text);
        float sp = wDp < 150 ? 8 : small ? 10 : 11;
        v.setTextViewTextSize(back, android.util.TypedValue.COMPLEX_UNIT_SP, sp); v.setTextViewTextSize(front, android.util.TypedValue.COMPLEX_UNIT_SP, sp);
        v.setViewVisibility(back, a.stats && a.front ? View.VISIBLE : View.GONE);        // animation in front of the card
        v.setViewVisibility(front, a.stats && !a.front ? View.VISIBLE : View.GONE);
        boolean tap = PxArt.tappable(a.src);
        v.setViewVisibility(res(c, "id", "anim_more"), tap ? View.VISIBLE : View.GONE);
        if (id != 0) {
            Intent i = new Intent(c, WidgetStudio.class).putExtra("appWidgetId", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent open = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(res(c, "id", "anim_more"), open);
            v.setOnClickPendingIntent(res(c, "id", "anim_root"), !tap ? open : PendingIntent.getBroadcast(c, 1000 + id,
                new Intent(c, AnimWidget.class).setAction(PxArt.TAP).putExtra("src", a.src), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return v;
    }

    /** Pictures are placed with padding, the one position every launcher can set. */
    private static void layers(Context c, RemoteViews book, int flip, Clip clip, float s, int w, int h, boolean rest) {
        int layout = res(c, "layout", "anim_layers"), two = res(c, "layout", "anim_layers2"); int[] ids = new int[Reel.LAYERS];
        for (int i = 0; i < ids.length; i++) ids[i] = res(c, "id", "anim_l" + i);
        for (Reel.Cell[] step : clip.cells) {
            RemoteViews f = new RemoteViews(c.getPackageName(), step.length > 2 ? layout : two);
            for (int i = 0; i < step.length; i++) {
                Reel.Cell x = step[i]; int l = Math.max(0, Math.round(x.l * s)), t = Math.max(0, Math.round(x.t * s));
                f.setImageViewBitmap(ids[i], x.b);
                f.setViewPadding(ids[i], l, t, Math.max(0, w - Math.round(x.r * s)), Math.max(0, h - Math.round(x.d * s)));
            }
            book.addView(flip, f);
            if (rest) break;
        }
    }

    /** Clock and countdown are real system views, so they stay exact without redrawing the widget. */
    private static void overlay(Context c, RemoteViews v, String src, int l, int t, int w, int h) {
        int clock = res(c, "id", "anim_clock"), timer = res(c, "id", "anim_timer"), px = android.util.TypedValue.COMPLEX_UNIT_PX;
        boolean sand = src.equals("px_sand"), run = src.equals("px_run"), dig = src.equals("px_mine") && PxArt.focusEnd(c) > System.currentTimeMillis();
        v.setViewVisibility(clock, sand || run ? View.VISIBLE : View.GONE);
        v.setViewVisibility(timer, dig ? View.VISIBLE : View.GONE);
        if (sand || run) {
            float s = h * (sand ? .40f : .30f);
            v.setTextViewTextSize(clock, px, s); v.setTextColor(clock, sand ? 0xFFFFB347 : 0xFFFFFFFF);
            v.setViewPadding(clock, Math.round(l + w * (sand ? .5f : .72f) - s * 1.0f), Math.round(t + h * (sand ? .16f : 0)), 0, 0);
        }
        if (dig) {
            float s = h * .24f;
            v.setChronometerCountDown(timer, true);
            v.setChronometer(timer, android.os.SystemClock.elapsedRealtime() + PxArt.focusEnd(c) - System.currentTimeMillis(), null, true);
            v.setTextViewTextSize(timer, px, s); v.setViewPadding(timer, Math.round(l + w * .5f - s * 1.12f), t, 0, 0);
        }
    }

    static int res(Context c, String type, String name) { return c.getResources().getIdentifier(name, type, c.getPackageName()); }

    static String stats(Context c, boolean small) {
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mi);
        int ram = (int) Math.round(100.0 * (mi.totalMem - mi.availMem) / Math.max(1, mi.totalMem));
        int bat = ((BatteryManager) c.getSystemService(Context.BATTERY_SERVICE)).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        StatFs f = new StatFs(Environment.getDataDirectory().getPath());
        int disk = (int) Math.round(100.0 * (f.getTotalBytes() - f.getAvailableBytes()) / Math.max(1, f.getTotalBytes()));
        if (small) return "RAM " + ram + " · BAT " + bat + " · DISK " + disk;
        return "RAM " + ram + "%   BAT " + bat + "%   DISK " + disk + "%";
    }
}
