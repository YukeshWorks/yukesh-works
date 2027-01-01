package app.pulsedeck;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.view.*;
import android.widget.*;

/** One quiet look for every page: plain text, soft fills, no outlines, one accent colour. */
final class Look {
    static final int BG = 0xFF101011, SOFT = 0xFF1B1B1D, PRESS = 0xFF2A2A2D, INK = 0xFFF4F4F5, DIM = 0xFF9A9AA2, ACC = 0xFF7CF2C6, ON = 0xFF04120D;
    final Activity a; final float d;
    Look(Activity a) { this.a = a; d = a.getResources().getDisplayMetrics().density; }

    int dp(float v) { return Math.round(v * d); }
    LinearLayout col() { LinearLayout l = new LinearLayout(a); l.setOrientation(LinearLayout.VERTICAL); return l; }
    LinearLayout row() { LinearLayout l = new LinearLayout(a); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    TextView text(String s, float sp, int c, boolean strong) { TextView t = new TextView(a); t.setText(s); t.setTextSize(sp); t.setTextColor(c); if (strong) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); return t; }
    GradientDrawable fill(int c, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(c); g.setCornerRadius(dp(r)); return g; }
    Drawable touch(int c, float r) { return new RippleDrawable(ColorStateList.valueOf(0x22FFFFFF), c == 0 ? null : fill(c, r), fill(-1, r)); }
    LinearLayout.LayoutParams lp(int w, int h, int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h); p.topMargin = dp(top); return p; }
    void tap(View v, String name, Runnable r) { v.setFocusable(true); if (name != null) v.setContentDescription(name); v.setOnClickListener(x -> r.run()); }

    /** The single big button of a page. */
    TextView main(String s, Runnable r) { TextView t = text(s, 16, ON, true); t.setGravity(Gravity.CENTER); t.setMinHeight(dp(54)); t.setBackground(touch(ACC, 27)); tap(t, null, r); return t; }
    TextView quiet(String s, Runnable r) { TextView t = text(s, 14, INK, true); t.setGravity(Gravity.CENTER); t.setMinHeight(dp(44)); t.setPadding(dp(18), 0, dp(18), 0); t.setBackground(touch(SOFT, 22)); tap(t, null, r); return t; }

    View icon(String k, int c, int size) { View v = new View(a); v.setBackground(new Sign(k, c)); v.setLayoutParams(new LinearLayout.LayoutParams(dp(size), dp(size))); return v; }

    /** A page with the phone's own bars kept free. */
    void page(View v) {
        v.setBackgroundColor(BG); a.getWindow().setStatusBarColor(BG); a.getWindow().setNavigationBarColor(BG);
        v.setOnApplyWindowInsetsListener((x, in) -> { x.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom()); return in; });
        a.setContentView(v); v.requestApplyInsets();
    }

    LinearLayout head(String s, Runnable back) {
        LinearLayout h = row(); h.setPadding(dp(8), dp(6), dp(20), dp(6));
        FrameLayout b = new FrameLayout(a); b.addView(icon("back", INK, 24), new FrameLayout.LayoutParams(dp(24), dp(24), Gravity.CENTER)); b.setBackground(touch(0, 24)); tap(b, "Back", back);
        h.addView(b, new LinearLayout.LayoutParams(dp(48), dp(48)));
        TextView t = text(s, 20, INK, true); t.setSingleLine(); t.setPadding(dp(4), 0, 0, 0); h.addView(t, new LinearLayout.LayoutParams(0, -2, 1)); return h;
    }

    /** Small line icons, drawn on a 24 x 24 grid. */
    static final class Sign extends Drawable {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final String k;
        Sign(String k, int c) { this.k = k; p.setColor(c); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.7f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); }
        private void line(Canvas c, float... q) { Path h = new Path(); h.moveTo(q[0], q[1]); for (int i = 2; i < q.length; i += 2) h.lineTo(q[i], q[i + 1]); c.drawPath(h, p); }
        private void box(Canvas c, float l, float t, float r, float b, float q) { c.drawRoundRect(l, t, r, b, q, q, p); }
        @Override public void draw(Canvas c) {
            Rect b = getBounds(); c.save(); c.translate(b.left, b.top); c.scale(b.width() / 24f, b.height() / 24f);
            switch (k) {
                case "back": line(c, 11, 5, 4, 12, 11, 19); line(c, 4, 12, 20, 12); break;
                case "apps": for (int i = 0; i < 4; i++) { float x = i % 2 == 0 ? 4 : 14, y = i < 2 ? 4 : 14; box(c, x, y, x + 6, y + 6, 2); } break;
                case "ram": box(c, 6, 6, 18, 18, 3); for (float i : new float[]{9.5f, 14.5f}) { line(c, i, 3, i, 6); line(c, i, 18, i, 21); line(c, 3, i, 6, i); line(c, 18, i, 21, i); } break;
                case "copies": box(c, 8, 8, 20, 20, 3); line(c, 5, 16, 4, 16, 4, 4, 16, 4, 16, 5); break;
                case "speed": c.drawArc(4, 6, 20, 22, 180, 180, false, p); line(c, 12, 14, 16, 9.5f); break;
                case "side": box(c, 4, 4, 20, 20, 4); line(c, 15, 4, 15, 20); break;
                case "widget": box(c, 4, 5, 20, 19, 4); line(c, 8, 15, 8, 12); line(c, 12, 15, 12, 9); line(c, 16, 15, 16, 11); break;
                case "plus": line(c, 12, 5, 12, 19); line(c, 5, 12, 19, 12); break;
                case "search": c.drawCircle(10.5f, 10.5f, 6, p); line(c, 15, 15, 20, 20); break;
                default: break;
            }
            c.restore();
        }
        @Override public void setAlpha(int v) { p.setAlpha(v); }
        @Override public void setColorFilter(ColorFilter f) { p.setColorFilter(f); }
        @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    }

    /** A thin line that fills from the left. */
    static final class Bar extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private int v, c = INK;
        Bar(Activity a) { super(a); }
        void set(int value, int colour) { if (v != value || c != colour) { v = value; c = colour; invalidate(); } }
        @Override protected void onDraw(Canvas g) { float h = getHeight(), w = getWidth(); p.setColor(PRESS); g.drawRoundRect(0, 0, w, h, h, h, p); p.setColor(c); g.drawRoundRect(0, 0, Math.max(h, w * Math.min(100, Math.max(0, v)) / 100f), h, h, h, p); }
    }
}
