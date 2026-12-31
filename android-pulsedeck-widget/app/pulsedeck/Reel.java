package app.pulsedeck;

import android.content.Context;
import android.graphics.*;
import java.io.*;
import java.util.*;

/**
 * An animation made of layers (fighter, robot, impact star) instead of whole pictures. Each drawing is kept once and placed
 * where it is needed, so a routine with many moves fits in the memory Android gives a widget. Files: tools/apk-build/kick_reel.py.
 */
final class Reel {
    static final int LAYERS = 5;
    /** Every new picture makes the home screen lay itself out again, so none is shown for less than this many milliseconds. The moves keep their speed. */
    static final int CALM = 125;
    /** One picture in one step, placed in output pixels. */
    static final class Cell { Bitmap b; float l, t, r, d; }
    private static final class Spot { Bitmap b; float x, y, w, h; }

    final List<Spot> spots = new ArrayList<>();
    final List<float[]> shake = new ArrayList<>();
    final List<int[]> steps = new ArrayList<>();
    int w, h, interval = 50;

    private Reel() { }

    /** Null when this animation is made of ordinary frames. */
    static Reel open(Context c, String src) {
        if (src.startsWith("c:")) return null;
        Reel k = new Reel(); Map<String, Bitmap> art = new HashMap<>(); String dir = "anim/" + src + "/";
        try (BufferedReader in = new BufferedReader(new InputStreamReader(c.getAssets().open(dir + "reel")))) {
            for (String s; (s = in.readLine()) != null; ) {
                String[] p = s.trim().split(" ");
                switch (p[0]) {
                    case "ms": k.interval = Integer.parseInt(p[1]); break;
                    case "size": k.w = Integer.parseInt(p[1]); k.h = Integer.parseInt(p[2]); break;
                    case "s": {
                        Spot o = new Spot(); o.b = art.get(p[1]); o.x = Float.parseFloat(p[2]); o.y = Float.parseFloat(p[3]);
                        if (o.b == null) try (InputStream f = c.getAssets().open(dir + p[1])) { o.b = BitmapFactory.decodeStream(f); art.put(p[1], o.b); }
                        o.w = p.length > 5 ? Float.parseFloat(p[4]) : o.b.getWidth(); o.h = p.length > 5 ? Float.parseFloat(p[5]) : o.b.getHeight();   // a thread is one short picture, stretched
                        k.spots.add(o); break;
                    }
                    case "f": {
                        int[] z = new int[Math.min(LAYERS, p.length - 3)];
                        for (int i = 0; i < z.length; i++) z[i] = Integer.parseInt(p[i + 3]);
                        k.shake.add(new float[]{Float.parseFloat(p[1]), Float.parseFloat(p[2])}); k.steps.add(z); break;
                    }
                    default:
                }
            }
        } catch (IOException | RuntimeException e) { return null; }
        return k.steps.isEmpty() ? null : k;
    }

    /** Whole pictures for the little button in the list. Every second step is plenty at that size. */
    AnimEngine.Clip flat(int side) {
        int hop = Math.max(2, (steps.size() + 23) / 24);                               // a quick look, light on memory
        AnimEngine.Clip k = new AnimEngine.Clip(); k.interval = Math.min(140, interval * hop);
        float s = Math.min(1f, side / (float) Math.max(w, h)); Paint p = new Paint(Paint.FILTER_BITMAP_FLAG);
        Map<String, Bitmap> seen = new HashMap<>();
        for (int i = 0; i < steps.size(); i += hop) {
            String id = Arrays.toString(steps.get(i)); Bitmap o = seen.get(id);
            if (o == null) {
                o = Bitmap.createBitmap(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)), Bitmap.Config.ARGB_8888); seen.put(id, o);
                Canvas g = new Canvas(o); g.scale(s, s);
                for (int z : steps.get(i)) { Spot q = spots.get(z); g.drawBitmap(q.b, null, new RectF(q.x, q.y, q.x + q.w, q.y + q.h), p); }
            }
            k.frames.add(o);
        }
        return k;
    }

    /** Draws every layer in the chosen style, as large as the budget allows. */
    AnimEngine.Clip bake(AnimConfig a, int boxPx, long budget) {
        AnimEngine.Clip out = new AnimEngine.Clip();
        boolean turns = a.motion.equals("swing") || a.motion.equals("spin");           // each angle needs its own pictures, so use half the steps
        float each = interval * 100f / Math.max(25, a.speed), per = Math.max(CALM, turns ? each * 2 : each);
        int total = Math.max(1, Math.round(steps.size() * each / per)); int[] pick = new int[total];
        for (int i = 0; i < total; i++) pick[i] = Math.min(steps.size() - 1, (int) ((long) i * steps.size() / total));      // spread over the whole routine, at its own speed
        out.interval = Math.round(per);
        int loops = Math.max(1, Math.round(steps.size() * interval / 2400f));
        boolean glow = !a.glow.equals("none"); float m = Math.max(w, h), gr = m * .035f;
        float[] room = AnimEngine.room(a, w, h); float bw = room[0], bh = room[1];
        if (glow) { bw += gr * 4; bh += gr * 4; }

        // Where everything goes, at full size.
        Matrix[] at = new Matrix[total]; double area = 0; Map<String, RectF> boxes = new HashMap<>();
        for (int i = 0; i < total; i++) {
            double ph = 2 * Math.PI * loops * i / total; Matrix x = at[i] = new Matrix(); float ang = a.rotate;
            if (a.motion.equals("swing")) ang += 8 * Math.sin(ph);
            if (a.motion.equals("spin")) ang += 360f * loops * i / total;
            x.setTranslate(-w / 2f, -h / 2f); if (a.flip) x.postScale(-1, 1); x.postRotate(ang); x.postTranslate(bw / 2, bh / 2);
            for (int z : steps.get(pick[i])) {
                String id = id(z, turns ? i : 0); if (boxes.containsKey(id)) continue;
                Spot s = spots.get(z); float pad = glow ? gr * 2 : 1;
                RectF r = new RectF(s.x - pad, s.y - pad, s.x + s.w + pad, s.y + s.h + pad); x.mapRect(r); boxes.put(id, r);
            }
        }
        // The same drawing in another place costs nothing extra unless it is turned.
        Set<String> paid = new HashSet<>(); List<float[]> sizes = new ArrayList<>();
        for (int i = 0; i < total; i++) for (int z : steps.get(pick[i])) if (paid.add(art(z, turns ? i : 0))) { RectF r = boxes.get(id(z, turns ? i : 0)); area += (r.width() + 2) * (r.height() + 2); sizes.add(new float[]{r.width(), r.height()}); }
        float most = (float) (Math.sqrt(budget / 4.0 / area) * .985), k = Math.min(Math.min(boxPx / Math.max(bw, bh), most), 1.6f);
        // Pictures under 16 KB travel inside the message to the home screen, and that message may not pass 1 MB in total.
        while (tiny(sizes, k) > 380_000 && k * 1.1f <= most) k *= 1.1f;
        out.w = Math.max(1, Math.round(bw * k)); out.h = Math.max(1, Math.round(bh * k));

        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG); p.setAlpha(Math.round(a.opacity * 2.55f));
        Paint blur = new Paint(), gp = new Paint(Paint.FILTER_BITMAP_FLAG);
        if (glow) { blur.setMaskFilter(new BlurMaskFilter(Math.max(1f, gr), BlurMaskFilter.Blur.NORMAL)); gp.setColor(Color.parseColor(a.glow)); gp.setAlpha(Math.round(a.opacity * 2.2f)); }
        Map<String, Bitmap> done = new HashMap<>(); out.cells = new ArrayList<>();
        for (int i = 0; i < total; i++) {
            int[] row = steps.get(pick[i]); float[] d = shake.get(pick[i]).clone(); at[i].mapVectors(d);
            double ph = 2 * Math.PI * loops * i / total; float zoom = 1;
            if (a.motion.equals("float")) d[1] += (float) Math.sin(ph) * m * .05f;
            if (a.motion.equals("bounce")) d[1] += m * .06f - (float) Math.abs(Math.sin(ph)) * m * .12f;
            if (a.motion.equals("breathe")) zoom = 1 + .04f * (float) Math.sin(ph);
            Cell[] cs = new Cell[row.length];
            for (int j = 0; j < row.length; j++) {
                Spot s = spots.get(row[j]); RectF r = boxes.get(id(row[j], turns ? i : 0)); String key = art(row[j], turns ? i : 0); Bitmap b = done.get(key);
                int pw = Math.max(1, Math.round(r.width() * k)), hh = Math.max(1, Math.round(r.height() * k));
                if (b == null) {
                    b = Bitmap.createBitmap(pw, hh, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b);
                    g.scale(pw / r.width(), hh / r.height()); g.translate(-r.left, -r.top); g.concat(at[i]);
                    if (glow && j > 0) { int[] o = new int[2]; Bitmap e = s.b.extractAlpha(blur, o); g.drawBitmap(e, s.x + o[0], s.y + o[1], gp); e.recycle(); }   // not the floor shadow
                    g.drawBitmap(s.b, null, new RectF(s.x, s.y, s.x + s.w, s.y + s.h), p); done.put(key, b);
                }
                Cell c = cs[j] = new Cell(); c.b = b; float cx = bw / 2, cy = bh / 2;
                c.l = (cx + (r.left - cx) * zoom + d[0]) * k; c.r = (cx + (r.right - cx) * zoom + d[0]) * k;
                c.t = (cy + (r.top - cy) * zoom + d[1]) * k; c.d = (cy + (r.bottom - cy) * zoom + d[1]) * k;
            }
            out.cells.add(cs);
        }
        return out;
    }

    private static long tiny(List<float[]> sizes, float k) {
        long n = 0; for (float[] a : sizes) { long b = 4L * Math.max(1, Math.round(a[0] * k)) * Math.max(1, Math.round(a[1] * k)); n += b <= 16_384 ? b + 200 : 300; } return n;
    }

    private static String id(int spot, int turn) { return spot + "@" + turn; }
    private String art(int spot, int turn) { return System.identityHashCode(spots.get(spot).b) + "@" + turn; }
}
