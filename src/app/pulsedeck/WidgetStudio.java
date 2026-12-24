package app.pulsedeck;

import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.File;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

/** Pick an animation (or your own media), style it, and put it on the home screen. */
public final class WidgetStudio extends Activity {
    private static final int BG = 0xFF0B0B0D, CARD = 0xFF17171A, LINE = 0xFF2B2B30, INK = 0xFFF2F2F2, DIM = 0xFF9A9AA2, ACC = 0xFF7CF2C6;
    private final ExecutorService work = Executors.newSingleThreadExecutor(), thumbs = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private AnimConfig cfg;
    private int widgetId, gen;
    private FrameLayout preview;
    private LinearLayout body, options, tiles;
    private TextView remove;
    private ScrollView scroll;
    private final Runnable renderNow = this::render;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0);
        cfg = AnimConfig.load(this, widgetId);
        if (widgetId != 0) setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        getWindow().setStatusBarColor(BG); getWindow().setNavigationBarColor(BG);
        build();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); recreate(); }
    @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); work.shutdown(); thumbs.shutdownNow(); super.onDestroy(); }
    @Override protected void onPause() { super.onPause(); cfg.save(this, widgetId); }

    // ---------------------------------------------------------------- layout
    private void build() {
        LinearLayout root = col(); root.setBackgroundColor(BG);
        root.setOnApplyWindowInsetsListener((v, in) -> {
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in;
        });
        LinearLayout head = row(); head.setPadding(dp(18), dp(12), dp(18), dp(8));
        TextView title = text("Widget animation", 20, INK, true);
        head.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        head.addView(button(widgetId == 0 ? "Add to home" : "Done", true, this::finishUp));
        root.addView(head);

        FrameLayout wall = new FrameLayout(this);
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0xFF24304A, 0xFF14161F, 0xFF2B1B3D});
        g.setCornerRadius(dp(22)); wall.setBackground(g); wall.setClipToOutline(true);
        preview = new FrameLayout(this);
        wall.addView(preview, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        LinearLayout.LayoutParams wp = new LinearLayout.LayoutParams(-1, dp(236)); wp.setMargins(dp(18), 0, dp(18), dp(6));
        root.addView(wall, wp);

        scroll = new ScrollView(this); scroll.setFillViewport(true);
        body = col(); body.setPadding(dp(18), dp(8), dp(18), dp(28));
        scroll.addView(body); root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout own = row();
        own.addView(button("+ Add your own", true, this::pick), new LinearLayout.LayoutParams(0, dp(46), 1));
        remove = button("Remove", false, this::removeCustom);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(-2, dp(46)); rp.leftMargin = dp(8);
        own.addView(remove, rp); body.addView(own);
        body.addView(gap(text("Image, GIF or short video. Pick several PNGs for a frame-by-frame animation.", 12, DIM, false), 6));

        HorizontalScrollView hs = new HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false);
        tiles = row(); hs.addView(tiles); body.addView(gap(hs, 12));
        options = col(); body.addView(options);
        setContentView(root);
        fillTiles(); fillOptions(); render();
    }

    private void fillTiles() {
        tiles.removeAllViews();
        List<String[]> all = new ArrayList<>();
        int n = 1;
        for (String s : AnimEngine.customs(this)) all.add(new String[]{"c:" + s, "Mine " + n++});
        Collections.addAll(all, AnimEngine.BUILT_IN);
        for (String[] a : all) {
            LinearLayout t = col(); t.setGravity(Gravity.CENTER); t.setPadding(dp(6), dp(8), dp(6), dp(8));
            ImageView im = new ImageView(this); im.setScaleType(ImageView.ScaleType.FIT_CENTER);
            t.addView(im, new LinearLayout.LayoutParams(dp(76), dp(76)));
            TextView l = text(a[1], 11, INK, false); l.setGravity(Gravity.CENTER); l.setSingleLine(); t.addView(l);
            t.setTag(a[0]); t.setContentDescription(a[1]);
            t.setOnClickListener(v -> { cfg.src = a[0]; mark(); fillOptions(); changed(); });
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(92), -2); p.rightMargin = dp(8);
            tiles.addView(t, p);
            thumbs.execute(() -> {
                AnimEngine.Clip c = AnimEngine.load(this, a[0], dp(60));
                AnimationDrawable d = new AnimationDrawable();
                for (Bitmap b : c.frames) d.addFrame(new BitmapDrawable(getResources(), b), c.interval);
                ui.post(() -> { im.setImageDrawable(d); d.start(); });
            });
        }
        mark();
    }

    private void mark() {
        for (int i = 0; i < tiles.getChildCount(); i++) { View v = tiles.getChildAt(i); boolean on = cfg.src.equals(v.getTag()); v.setBackground(box(CARD, on ? ACC : LINE, on ? 2 : 1, 16)); v.setSelected(on); }
        remove.setVisibility(cfg.custom() ? View.VISIBLE : View.GONE);
    }

    private void fillOptions() {
        options.removeAllViews();
        LinearLayout place = card("Position");
        GridLayout g = new GridLayout(this); g.setColumnCount(3);
        String[] names = {"Top left", "Top", "Top right", "Left", "Centre", "Right", "Bottom left", "Bottom", "Bottom right"};
        for (int i = 0; i < 9; i++) {
            final int k = i; View v = new View(this); v.setBackground(box(k == cfg.pos ? ACC : 0xFF0F0F12, LINE, 1, 8)); v.setContentDescription(names[i]); v.setSelected(k == cfg.pos);
            v.setOnClickListener(x -> { cfg.pos = k; fillOptions(); changed(); });
            GridLayout.LayoutParams p = new GridLayout.LayoutParams(); p.width = dp(52); p.height = dp(32); p.setMargins(dp(3), dp(3), dp(3), dp(3)); g.addView(v, p);
        }
        place.addView(g);
        slider("Size", 20, 100, cfg.size, "%", v -> cfg.size = v);
        chips("Speed", new String[]{"Slow", "Normal", "Fast"}, new String[]{"50", "100", "170"}, "" + cfg.speed, v -> cfg.speed = Integer.parseInt(v));
        chips("Motion", new String[]{"None", "Float", "Breathe", "Bounce", "Swing", "Spin"}, new String[]{"none", "float", "breathe", "bounce", "swing", "spin"}, cfg.motion, v -> cfg.motion = v);
        chips("Glow", new String[]{"Off", "Mint", "Cyan", "Purple", "Fire"}, new String[]{"none", "#7CF2C6", "#5FF0FF", "#A66BFF", "#FF7A3C"}, cfg.glow, v -> cfg.glow = v);
        chips("RAM, battery and disk", new String[]{"Shown", "Hidden"}, new String[]{"true", "false"}, "" + cfg.stats, v -> cfg.stats = Boolean.parseBoolean(v));
        if (cfg.stats) chips("Layer", new String[]{"In front", "Behind stats"}, new String[]{"true", "false"}, "" + cfg.front, v -> cfg.front = Boolean.parseBoolean(v));
        if (cfg.custom()) {
            chips("Remove background", new String[]{"Off", "Black", "White", "Green"}, new String[]{"none", "black", "white", "green"}, cfg.key, v -> cfg.key = v);
            if (!cfg.key.equals("none")) slider("Cut strength", 5, 160, cfg.cut, "", v -> cfg.cut = v);
            chips("Shape", new String[]{"As is", "Rounded", "Circle"}, new String[]{"none", "round", "circle"}, cfg.shape, v -> cfg.shape = v);
        }
        slider("Opacity", 20, 100, cfg.opacity, "%", v -> cfg.opacity = v);
        slider("Rotate", -180, 180, cfg.rotate, "°", v -> cfg.rotate = v);
        chips("Mirror", new String[]{"Off", "On"}, new String[]{"false", "true"}, "" + cfg.flip, v -> cfg.flip = Boolean.parseBoolean(v));
        options.addView(gap(button("Reset style", false, () -> { String s = cfg.src; cfg = new AnimConfig(); cfg.src = s; fillOptions(); changed(); }), 12));
    }

    // ---------------------------------------------------------------- behaviour
    private void changed() { ui.removeCallbacks(renderNow); ui.postDelayed(renderNow, 120); }

    /** Shows the real widget (the same RemoteViews the home screen gets). */
    private void render() {
        final int my = ++gen; final AnimConfig a = cfg.copy(); a.save(this, widgetId);
        int[] s = widgetId == 0 ? new int[]{200, 200} : AnimWidget.size(AppWidgetManager.getInstance(this), widgetId);
        final int w = s[0], h = s[1];
        work.execute(() -> {
            if (my != gen) return;
            RemoteViews v;
            try { v = AnimEngine.widget(this, a, 0, w, h); } catch (RuntimeException | OutOfMemoryError e) { return; }
            ui.post(() -> {
                if (my != gen || isFinishing()) return;
                preview.removeAllViews();
                View x = v.apply(getApplicationContext(), preview);
                preview.addView(x, new FrameLayout.LayoutParams(dp(w), dp(h)));
                float room = Math.min((getResources().getDisplayMetrics().widthPixels - dp(60)) / (float) dp(w), dp(216) / (float) dp(h));
                preview.setLayoutParams(new FrameLayout.LayoutParams(dp(w), dp(h), Gravity.CENTER));
                preview.setScaleX(Math.min(1.1f, room)); preview.setScaleY(Math.min(1.1f, room));
            });
        });
    }

    private void finishUp() {
        cfg.save(this, widgetId);
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (widgetId != 0) {
            final android.content.Context app = getApplicationContext(); final int id = widgetId;
            work.execute(() -> { AnimWidget.update(app, m, id); ui.post(this::finish); });
            return;
        }
        boolean ok = false;
        try { ok = m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(this, AnimWidget.class), null, null); } catch (RuntimeException ignored) { }
        if (!ok) new AlertDialog.Builder(this).setTitle("Add it from your home screen").setMessage("Long-press an empty spot, open Widgets, find PulseDeck and drag Animation into place. It will use the look you set here.").setPositiveButton("OK", null).show();
    }

    private void pick() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"}).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, 1); } catch (RuntimeException e) { Toast.makeText(this, "No file picker found on this phone", Toast.LENGTH_LONG).show(); }
    }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q != 1 || r != RESULT_OK || d == null) return;
        final List<Uri> u = new ArrayList<>(); ClipData c = d.getClipData();
        if (c != null) for (int i = 0; i < c.getItemCount(); i++) u.add(c.getItemAt(i).getUri()); else if (d.getData() != null) u.add(d.getData());
        if (u.isEmpty()) return;
        Toast.makeText(this, "Preparing your animation…", Toast.LENGTH_SHORT).show();
        work.execute(() -> {
            try {
                String n = AnimEngine.importMedia(getApplicationContext(), u);
                ui.post(() -> { cfg.src = "c:" + n; fillTiles(); fillOptions(); changed(); });
            } catch (Exception e) { ui.post(() -> Toast.makeText(this, "Couldn't read that file. Try a PNG, JPG, GIF or MP4.", Toast.LENGTH_LONG).show()); }
        });
    }

    private void removeCustom() {
        if (!cfg.custom()) return;
        AnimEngine.deleteDir(new File(AnimEngine.customDir(this), cfg.src.substring(2)));
        cfg.src = "pulse"; fillTiles(); fillOptions(); changed();
    }

    // ---------------------------------------------------------------- small view helpers
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private LinearLayout col() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    private TextView text(String s, int sp, int c, boolean bold) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(c); if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); return t; }
    private GradientDrawable box(int fill, int line, int w, int r) { GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setStroke(dp(w), line); g.setCornerRadius(dp(r)); return g; }
    private View gap(View v, int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(top); v.setLayoutParams(p); return v; }

    private TextView button(String s, boolean main, Runnable r) {
        TextView t = text(s, 14, main ? 0xFF04120D : INK, true); t.setGravity(Gravity.CENTER); t.setPadding(dp(16), dp(12), dp(16), dp(12));
        t.setBackground(box(main ? ACC : CARD, main ? ACC : LINE, 1, 13)); t.setOnClickListener(v -> r.run()); return t;
    }

    private LinearLayout card(String title) {
        LinearLayout c = col(); c.setBackground(box(CARD, LINE, 1, 16)); c.setPadding(dp(14), dp(12), dp(14), dp(12));
        TextView t = text(title, 14, INK, true); t.setPadding(0, 0, 0, dp(8)); c.addView(t);
        options.addView(gap(c, 10)); return c;
    }

    private void slider(String name, int min, int max, int val, String unit, IntConsumer set) {
        LinearLayout c = card(name); TextView t = (TextView) c.getChildAt(0); t.setText(name + "   " + val + unit);
        SeekBar s = new SeekBar(this); s.setMax(max - min); s.setProgress(val - min); s.setContentDescription(name);
        s.setProgressTintList(android.content.res.ColorStateList.valueOf(ACC)); s.setThumbTintList(android.content.res.ColorStateList.valueOf(ACC));
        s.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar b, int p, boolean u) { if (u) { set.accept(p + min); t.setText(name + "   " + (p + min) + unit); changed(); } }
            public void onStartTrackingTouch(SeekBar b) { scroll.requestDisallowInterceptTouchEvent(true); }
            public void onStopTrackingTouch(SeekBar b) { }
        });
        c.addView(s, new LinearLayout.LayoutParams(-1, dp(34)));
    }

    private void chips(String name, String[] label, String[] val, String cur, Consumer<String> set) {
        LinearLayout c = card(name); HorizontalScrollView hs = new HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false); LinearLayout r = row();
        for (int i = 0; i < label.length; i++) {
            final String v = val[i]; boolean on = v.equals(cur);
            TextView t = text(label[i], 13, on ? 0xFF04120D : INK, on); t.setPadding(dp(14), dp(10), dp(14), dp(10)); t.setBackground(box(on ? ACC : 0xFF0F0F12, on ? ACC : LINE, 1, 11)); t.setSelected(on);
            t.setOnClickListener(x -> { set.accept(v); int y = scroll.getScrollY(); fillOptions(); scroll.post(() -> scroll.scrollTo(0, y)); changed(); });
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.rightMargin = dp(6); r.addView(t, p);
        }
        hs.addView(r); c.addView(hs);
    }
}
