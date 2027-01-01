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
    private static final int INK = Look.INK, DIM = Look.DIM, ACC = Look.ACC;
    private Look k;
    private boolean adjust, more;
    private TextView title; private final TextView[] tab = new TextView[2];
    private final ExecutorService work = Executors.newSingleThreadExecutor(), thumbs = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private AnimConfig cfg;
    private int widgetId, gen;
    private String group;
    private FrameLayout preview;
    private LinearLayout body, options;
    private ScrollView scroll;
    private final Runnable renderNow = this::render;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0);
        cfg = AnimConfig.load(this, widgetId);
        if (widgetId != 0) setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        k = new Look(this); if (b != null) { adjust = b.getBoolean("adjust"); more = b.getBoolean("more"); }
        build();
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("adjust", adjust); b.putBoolean("more", more); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); recreate(); }
    @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); work.shutdown(); thumbs.shutdownNow(); super.onDestroy(); }
    @Override protected void onPause() {
        super.onPause(); cfg.save(this, widgetId);
        if (PxArt.is(cfg.src)) sendBroadcast(new Intent(this, AnimWidget.class).setAction(PxArt.TICK));      // other live widgets show the new value too
    }

    // ---------------------------------------------------------------- layout
    private void build() {
        LinearLayout root = col(), head = k.head("", this::finish); title = (TextView) head.getChildAt(1); root.addView(head);
        FrameLayout wall = new FrameLayout(this); wall.setBackground(k.fill(Look.SOFT, 28)); wall.setClipToOutline(true);
        preview = new FrameLayout(this); wall.addView(preview, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        LinearLayout.LayoutParams wp = new LinearLayout.LayoutParams(-1, dp(216)); wp.setMargins(dp(20), dp(4), dp(20), dp(10)); root.addView(wall, wp);

        LinearLayout t = row(); t.setBackground(k.fill(Look.SOFT, 22)); String[] n = {"Choose", "Adjust"};
        for (int i = 0; i < 2; i++) { final boolean q = i == 1; tab[i] = text(n[i], 15, INK, true); tab[i].setGravity(Gravity.CENTER); tab[i].setOnClickListener(v -> { if (adjust != q) { adjust = q; fill(); scroll.scrollTo(0, 0); } }); t.addView(tab[i], new LinearLayout.LayoutParams(0, dp(44), 1)); }
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(-1, -2); tp.setMargins(dp(20), 0, dp(20), dp(6)); root.addView(t, tp);

        scroll = new ScrollView(this); scroll.setFillViewport(true); scroll.setVerticalScrollBarEnabled(false); body = col(); body.setPadding(0, dp(4), 0, dp(20)); scroll.addView(body); root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        LinearLayout.LayoutParams fp = new LinearLayout.LayoutParams(-1, -2); fp.setMargins(dp(20), dp(8), dp(20), dp(14)); root.addView(k.main(widgetId == 0 ? "Add to home screen" : "Save", this::finishUp), fp);
        group = groupOf(cfg.src); k.page(root); fill(); render();
    }

    private void fill() {
        title.setText(AnimEngine.name(this, cfg.src));
        for (int i = 0; i < 2; i++) { boolean on = adjust == (i == 1); tab[i].setTextColor(on ? INK : DIM); tab[i].setBackground(on ? k.fill(Look.PRESS, 22) : null); tab[i].setSelected(on); }
        if (adjust) fillOptions(); else fillTiles();
    }

    private void fillTiles() {
        if (adjust) return; body.removeAllViews();
        HorizontalScrollView gs = new HorizontalScrollView(this); gs.setHorizontalScrollBarEnabled(false); LinearLayout groups = row(); groups.setPadding(dp(8), 0, dp(8), 0); gs.addView(groups); body.addView(gs);
        for (String g : new String[]{"Bugs", "Spiders", "Creatures", "People", "Pixel", "More", "Mine"}) {
            boolean on = g.equals(group); TextView t = text(g, 15, on ? INK : DIM, true); t.setGravity(Gravity.CENTER); t.setMinHeight(dp(46)); t.setPadding(dp(12), 0, dp(12), 0); t.setSelected(on);
            t.setOnClickListener(v -> { group = g; fillTiles(); scroll.scrollTo(0, 0); }); groups.addView(t); if (on) gs.post(() -> gs.scrollTo(Math.max(0, t.getLeft() - dp(60)), 0));
        }
        List<String[]> all = new ArrayList<>(); int n = 1; boolean mine = group.equals("Mine");
        if (mine) { all.add(new String[]{"+", "Add"}); for (String s : AnimEngine.customs(this)) all.add(new String[]{"c:" + s, "Mine " + n++}); } else Collections.addAll(all, AnimEngine.set(group));
        LinearLayout line = null; int at = 0;
        for (String[] a : all) {
            if (at % 4 == 0) { line = row(); line.setGravity(Gravity.TOP); line.setPadding(dp(14), 0, dp(14), 0); body.addView(gap(line, 4)); }
            at++; boolean on = a[0].equals(cfg.src); LinearLayout t = col(); t.setGravity(Gravity.CENTER_HORIZONTAL); t.setPadding(dp(2), dp(8), dp(2), dp(8)); t.setBackground(k.touch(on ? Look.PRESS : 0, 18)); t.setSelected(on); t.setContentDescription(a[0].equals("+") ? "Add your own picture, GIF or video" : a[1]);
            TextView l = text(a[1], 12, on ? INK : DIM, false); l.setGravity(Gravity.CENTER); l.setSingleLine(); l.setEllipsize(android.text.TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); line.addView(t, p);
            if (a[0].equals("+")) { FrameLayout f = new FrameLayout(this); f.setBackground(k.fill(Look.SOFT, 18)); f.addView(k.icon("plus", ACC, 26), new FrameLayout.LayoutParams(dp(26), dp(26), Gravity.CENTER)); t.addView(f, new LinearLayout.LayoutParams(dp(62), dp(62))); t.addView(l, k.lp(-1, -2, 4)); t.setOnClickListener(v -> pick()); continue; }
            ImageView im = new ImageView(this); im.setScaleType(ImageView.ScaleType.FIT_CENTER); t.addView(im, new LinearLayout.LayoutParams(dp(62), dp(62))); t.addView(l, k.lp(-1, -2, 4));
            t.setOnClickListener(v -> { if (PxArt.is(a[0]) && !PxArt.is(cfg.src)) cfg.stats = false; cfg.src = a[0]; int y = scroll.getScrollY(); fill(); scroll.post(() -> scroll.scrollTo(0, y)); changed(); });
            Drawable old = thumb.get(a[0]); if (old != null) { im.setImageDrawable(old); ((AnimationDrawable) old).start(); continue; }
            thumbs.execute(() -> {
                AnimEngine.Clip c = AnimEngine.load(this, PxArt.is(a[0]) ? a[0] + "#" : a[0], dp(60));
                AnimationDrawable d = new AnimationDrawable();
                for (Bitmap b : c.frames) d.addFrame(new BitmapDrawable(getResources(), b), c.interval);
                ui.post(() -> { thumb.put(a[0], d); if (im.isAttachedToWindow()) { im.setImageDrawable(d); d.start(); } });
            });
        }
        while (at++ % 4 != 0) line.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
        if (mine) { TextView h = text("A picture, GIF or short video. Pick several PNGs to play them frame by frame.", 13, DIM, false); h.setPadding(dp(20), dp(12), dp(20), 0); body.addView(h);
            if (cfg.custom()) { LinearLayout r = row(); r.setPadding(dp(20), dp(14), dp(20), 0); r.addView(k.quiet("Remove this one", this::removeCustom)); body.addView(r); } }
    }
    private final Map<String, Drawable> thumb = new HashMap<>();

    private static String groupOf(String src) {
        if (src.startsWith("c:")) return "Mine";
        for (int i = 0; i < AnimEngine.GROUPS.length; i++) for (String[] a : AnimEngine.SETS[i]) if (a[0].equals(src)) return AnimEngine.GROUPS[i];
        return "Bugs";
    }

    /** The one setting each live character needs. */
    private void live() {
        final android.content.Context c = getApplicationContext();
        switch (cfg.src) {
            case "px_tank": {
                LinearLayout k = card("Glasses today: " + PxArt.glass(this) + " of 8"), r = row();
                r.addView(button("− 1", false, () -> { PxArt.glass(c, PxArt.glass(c) - 1); fillOptions(); changed(); })); View s = new View(this); r.addView(s, new LinearLayout.LayoutParams(dp(8), 1));
                r.addView(button("+ 1 glass", true, () -> { PxArt.glass(c, PxArt.glass(c) + 1); fillOptions(); changed(); })); k.addView(r); k.addView(gap(text("On the home screen, tap the tank to add a glass. It empties each morning.", 12, DIM, false), 8)); break; }
            case "px_tree": {
                int n = PxArt.streak(this); LinearLayout k = card("Streak: " + n + (n == 1 ? " day" : " days"));
                k.addView(button(PxArt.doneToday(this) ? "Done today ✓" : "Mark today done", !PxArt.doneToday(this), () -> { PxArt.markDone(c); fillOptions(); changed(); })); k.addView(gap(text("On the home screen, tap the tree once a day. Miss a day and it starts again from a seed.", 12, DIM, false), 8)); break; }
            case "px_mine": chips("Focus minutes", new String[]{"15", "25", "45", "60", "90"}, new String[]{"15", "25", "45", "60", "90"}, "" + PxArt.minutes(this), v -> PxArt.p(c).edit().putInt("mins", Integer.parseInt(v)).apply());
                options.addView(gap(text("On the home screen, tap him to start. Tap again to stop.", 12, DIM, false), 8)); break;
            case "px_rocket": {
                LinearLayout k = card("Exam date");
                k.addView(button(PxArt.exam(this).isEmpty() ? "Choose the date" : PxArt.exam(this) + "   (" + PxArt.daysLeft(this) + " days left)", PxArt.exam(this).isEmpty(), () -> {
                    java.time.LocalDate d = java.time.LocalDate.now().plusDays(30); try { if (!PxArt.exam(c).isEmpty()) d = java.time.LocalDate.parse(PxArt.exam(c)); } catch (RuntimeException ignored) { }
                    new android.app.DatePickerDialog(this, android.R.style.Theme_DeviceDefault_Dialog_Alert, (v, y, m, q) -> { PxArt.exam(c, String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, q)); fillOptions(); changed(); }, d.getYear(), d.getMonthValue() - 1, d.getDayOfMonth()).show(); })); break; }
            case "px_home": {
                LinearLayout k = card("Your city"), r = row(); EditText e = new EditText(this); e.setText(PxArt.p(this).getString("city", "")); e.setHint("Coimbatore"); e.setTextColor(INK); e.setHintTextColor(DIM); e.setTextSize(16); e.setSingleLine(); e.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE);
                r.addView(e, new LinearLayout.LayoutParams(0, -2, 1));
                r.addView(button("Set", true, () -> { String q = e.getText().toString().trim(); if (q.isEmpty()) return; Toast.makeText(this, "Getting the weather…", Toast.LENGTH_SHORT).show();
                    work.execute(() -> { String m; try { String f = PxArt.setCity(c, q); m = f == null ? "City not found. Check the spelling." : "Weather for " + f; } catch (Exception x) { m = "Couldn't get the weather. Check your internet."; } final String z = m; ui.post(() -> { Toast.makeText(this, z, Toast.LENGTH_LONG).show(); if (!isFinishing()) { fillOptions(); changed(); } }); }); }));
                k.addView(r); k.addView(gap(text("Only the city is sent, to Open-Meteo, to read the weather.", 12, DIM, false), 6)); break; }
            default: break;
        }
    }

    private void fillOptions() {
        if (!adjust) { fill(); return; }
        body.removeAllViews(); options = col(); options.setPadding(dp(24), 0, dp(24), 0); body.addView(options);
        live();
        slider("Size", 20, 100, cfg.size, "%", v -> cfg.size = v);
        chips("Speed", new String[]{"Slow", "Normal", "Fast"}, new String[]{"50", "100", "170"}, "" + cfg.speed, v -> cfg.speed = Integer.parseInt(v));
        flip("Show memory, battery and storage", cfg.stats, v -> cfg.stats = v);
        if (cfg.custom()) {
            chips("Remove background", new String[]{"Off", "Black", "White", "Green"}, new String[]{"none", "black", "white", "green"}, cfg.key, v -> cfg.key = v);
            if (!cfg.key.equals("none")) slider("Cut strength", 5, 160, cfg.cut, "", v -> cfg.cut = v);
            chips("Shape", new String[]{"As is", "Rounded", "Circle"}, new String[]{"none", "round", "circle"}, cfg.shape, v -> cfg.shape = v);
        }
        if (!more) { TextView t = text("More options", 15, ACC, true); t.setGravity(Gravity.CENTER_VERTICAL); t.setMinHeight(dp(48)); t.setOnClickListener(v -> { more = true; again(); }); options.addView(gap(t, 12)); return; }
        LinearLayout place = card("Position"); GridLayout g = new GridLayout(this); g.setColumnCount(3);
        String[] names = {"Top left", "Top", "Top right", "Left", "Centre", "Right", "Bottom left", "Bottom", "Bottom right"};
        for (int i = 0; i < 9; i++) {
            final int q = i; View v = new View(this); v.setBackground(k.fill(q == cfg.pos ? ACC : Look.SOFT, 9)); v.setContentDescription(names[i]); v.setSelected(q == cfg.pos);
            v.setOnClickListener(x -> { cfg.pos = q; again(); changed(); });
            GridLayout.LayoutParams p = new GridLayout.LayoutParams(); p.width = dp(56); p.height = dp(36); p.setMargins(0, 0, dp(6), dp(6)); g.addView(v, p);
        }
        place.addView(g);
        chips("Motion", new String[]{"None", "Float", "Breathe", "Bounce", "Swing", "Spin"}, new String[]{"none", "float", "breathe", "bounce", "swing", "spin"}, cfg.motion, v -> cfg.motion = v);
        chips("Glow", new String[]{"Off", "Mint", "Cyan", "Purple", "Fire"}, new String[]{"none", "#7CF2C6", "#5FF0FF", "#A66BFF", "#FF7A3C"}, cfg.glow, v -> cfg.glow = v);
        slider("Opacity", 20, 100, cfg.opacity, "%", v -> cfg.opacity = v);
        slider("Rotate", -180, 180, cfg.rotate, "°", v -> cfg.rotate = v);
        flip("Mirror", cfg.flip, v -> cfg.flip = v);
        if (cfg.stats) flip("Animation in front of the numbers", cfg.front, v -> cfg.front = v);
        LinearLayout r = row(); r.addView(k.quiet("Reset", () -> { String s = cfg.src; cfg = new AnimConfig(); cfg.src = s; again(); changed(); })); options.addView(gap(r, 20));
    }
    private void again() { int y = scroll.getScrollY(); fillOptions(); scroll.post(() -> scroll.scrollTo(0, y)); }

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
                Home.quiet(x); preview.addView(x, new FrameLayout.LayoutParams(dp(w), dp(h)));
                float room = Math.min((getResources().getDisplayMetrics().widthPixels - dp(60)) / (float) dp(w), dp(204) / (float) dp(h));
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

    /** Two doors: the gallery, and the phone's own file browser with nothing hidden or greyed out. */
    private void pick() {
        new AlertDialog.Builder(this).setTitle("Where is your picture?")
            .setItems(new String[]{"Gallery (photos and videos)", "Files (Documents, Downloads, any folder)"}, (d, w) -> { if (w == 0) gallery(); else files(); }).show();
    }

    private void gallery() {
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"}).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, 1); } catch (RuntimeException e) { files(); }
    }

    private void files() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        if (android.os.Build.VERSION.SDK_INT >= 26) i.putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI,
            android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Documents"));
        try { startActivityForResult(i, 1); } catch (RuntimeException e) {
            try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true), 1); }
            catch (RuntimeException x) { Toast.makeText(this, "No file picker found on this phone", Toast.LENGTH_LONG).show(); }
        }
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
                ui.post(() -> { cfg.src = "c:" + n; group = "Mine"; fill(); changed(); });
            } catch (Exception e) { ui.post(() -> Toast.makeText(this, "That file isn't a picture or video. Pick a PNG, JPG, WebP, GIF or MP4.", Toast.LENGTH_LONG).show()); }
        });
    }

    private void removeCustom() {
        if (!cfg.custom()) return;
        AnimEngine.deleteDir(new File(AnimEngine.customDir(this), cfg.src.substring(2)));
        cfg.src = "m_pulse"; fill(); changed();
    }

    // ---------------------------------------------------------------- small view helpers
    private int dp(float v) { return k.dp(v); }
    private LinearLayout col() { return k.col(); }
    private LinearLayout row() { return k.row(); }
    private TextView text(String s, int sp, int c, boolean bold) { return k.text(s, sp, c, bold); }
    private View gap(View v, int top) { v.setLayoutParams(k.lp(-1, -2, top)); return v; }
    private TextView button(String s, boolean main, Runnable r) { TextView t = k.quiet(s, r); if (main) t.setTextColor(ACC); return t; }

    /** A small title with its control below. */
    private LinearLayout card(String name) { LinearLayout c = col(); TextView t = text(name, 15, INK, true); t.setPadding(0, 0, 0, dp(8)); c.addView(t); options.addView(gap(c, 18)); return c; }

    private void slider(String name, int min, int max, int val, String unit, IntConsumer set) {
        LinearLayout c = card(name), h = row(); c.removeAllViews(); h.addView(text(name, 15, INK, true), new LinearLayout.LayoutParams(0, -2, 1)); TextView t = text(val + unit, 15, DIM, false); h.addView(t); c.addView(h);
        SeekBar s = new SeekBar(this); s.setMax(max - min); s.setProgress(val - min); s.setContentDescription(name); s.setPadding(dp(8), 0, dp(8), 0); s.setSplitTrack(false);
        s.setProgressTintList(android.content.res.ColorStateList.valueOf(ACC)); s.setThumbTintList(android.content.res.ColorStateList.valueOf(ACC)); s.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF6A6A70));
        s.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar b, int p, boolean u) { if (u) { set.accept(p + min); t.setText((p + min) + unit); changed(); } }
            public void onStartTrackingTouch(SeekBar b) { scroll.requestDisallowInterceptTouchEvent(true); }
            public void onStopTrackingTouch(SeekBar b) { }
        });
        c.addView(s, new LinearLayout.LayoutParams(-1, dp(40)));
    }

    private void chips(String name, String[] label, String[] val, String cur, Consumer<String> set) {
        LinearLayout c = card(name); HorizontalScrollView hs = new HorizontalScrollView(this); hs.setHorizontalScrollBarEnabled(false); hs.setFillViewport(true); LinearLayout r = row(); r.setBackground(k.fill(Look.SOFT, 20));
        for (int i = 0; i < label.length; i++) {
            final String v = val[i]; boolean on = v.equals(cur);
            TextView t = text(label[i], 14, on ? INK : DIM, true); t.setGravity(Gravity.CENTER); t.setPadding(dp(13), 0, dp(13), 0); if (on) t.setBackground(k.fill(Look.PRESS, 20)); t.setSelected(on);
            t.setOnClickListener(x -> { set.accept(v); again(); changed(); }); r.addView(t, new LinearLayout.LayoutParams(-2, dp(40), 1));
        }
        hs.addView(r); c.addView(hs);
    }

    private void flip(String name, boolean on, Consumer<Boolean> set) {
        Switch s = new Switch(this); s.setText(name); s.setTextSize(15); s.setTextColor(INK); s.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); s.setMinHeight(dp(48)); s.setChecked(on);
        int[][] st = {{android.R.attr.state_checked}, {}}; s.setThumbTintList(new android.content.res.ColorStateList(st, new int[]{ACC, 0xFFB8B8BE})); s.setTrackTintList(new android.content.res.ColorStateList(st, new int[]{0xFF7CF2C6, 0xFF6A6A70}));
        s.setOnCheckedChangeListener((b, v) -> { set.accept(v); ui.postDelayed(this::again, 200); changed(); }); options.addView(gap(s, 12));
    }
}
