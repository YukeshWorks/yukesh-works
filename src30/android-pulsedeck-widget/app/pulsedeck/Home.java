package app.pulsedeck;

import android.app.*;
import android.app.usage.*;
import android.appwidget.AppWidgetManager;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.text.*;
import android.text.format.DateUtils;
import android.util.LruCache;
import android.view.*;
import android.widget.*;
import java.text.Collator;
import java.util.*;
import java.util.concurrent.*;

/** The first page: your animation, one button, three numbers and a short list. The list of apps is its second page. */
public final class Home extends Activity {
    private final ExecutorService work = Executors.newSingleThreadExecutor(), icons = Executors.newFixedThreadPool(2);
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Look k;
    private boolean apps, recent, asked;
    private String find = "", shown = "";
    private FrameLayout stage; private TextView name, line;
    private final TextView[] num = new TextView[3]; private final Look.Bar[] bar = new Look.Bar[3];
    private final Runnable tick = new Runnable() { public void run() { numbers(); ui.postDelayed(this, 3000); } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); k = new Look(this);
        if (b == null) route(getIntent()); else { apps = b.getBoolean("apps"); recent = b.getBoolean("recent"); find = b.getString("find", ""); show(); }
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putBoolean("apps", apps); b.putBoolean("recent", recent); b.putString("find", find); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); route(i); }
    @Override protected void onResume() { super.onResume(); ui.removeCallbacks(tick); if (apps) { if (asked && allowed()) recent = true; asked = false; readApps(); } else { hero(); ui.post(tick); } }
    @Override protected void onPause() { super.onPause(); ui.removeCallbacks(tick); }
    @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); work.shutdownNow(); icons.shutdownNow(); super.onDestroy(); }
    @Override public void onBackPressed() { if (apps && !"apps".equals(getIntent().getStringExtra("screen"))) { apps = false; show(); } else super.onBackPressed(); }

    /** The older widget opens the app at a chosen place. */
    private void route(Intent i) {
        String s = i == null ? null : i.getStringExtra("screen"); apps = "apps".equals(s); show();
        if ("internet".equals(s)) { if (!go(new Intent("android.settings.panel.action.INTERNET_CONNECTIVITY"), true)) go(new Intent(Settings.ACTION_WIFI_SETTINGS), false); }
        else if ("saver".equals(s)) go(new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS), false);
        else if ("storage".equals(s)) go(new Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS), false);
    }

    private void show() { ui.removeCallbacks(tick); shown = ""; if (apps) appsPage(); else { mainPage(); hero(); ui.post(tick); } }

    // ---------------------------------------------------------------- first page
    private void mainPage() {
        ScrollView s = new ScrollView(this); s.setFillViewport(true); s.setVerticalScrollBarEnabled(false);
        LinearLayout b = k.col(); b.setPadding(k.dp(24), k.dp(14), k.dp(24), k.dp(24)); s.addView(b);
        b.addView(k.text("PulseDeck", 26, Look.INK, true));

        stage = new FrameLayout(this); stage.setBackground(k.touch(Look.SOFT, 28)); stage.setClipToOutline(true); k.tap(stage, "Change animation", this::studio);
        b.addView(stage, k.lp(-1, k.dp(228), 18));
        LinearLayout r = k.row(); name = k.text("", 17, Look.INK, true); name.setSingleLine(); r.addView(name, new LinearLayout.LayoutParams(0, -2, 1));
        TextView c = k.text("Change", 15, Look.ACC, true); c.setGravity(Gravity.CENTER); c.setMinHeight(k.dp(48)); c.setPadding(k.dp(14), 0, k.dp(2), 0); k.tap(c, "Change animation", this::studio); r.addView(c);
        b.addView(r, k.lp(-1, -2, 4));
        b.addView(k.main("Add to home screen", () -> { if (!pin(new ComponentName(this, AnimWidget.class))) how("Animation"); }), k.lp(-1, -2, 4));

        LinearLayout n = k.row(); String[] l = {"Memory", "Battery", "Storage"};
        Runnable[] to = {() -> tool("ram"), () -> go(new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS), false), () -> go(new Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS), false)};
        for (int i = 0; i < 3; i++) {
            LinearLayout x = k.col(); x.setPadding(0, k.dp(8), 0, k.dp(8)); num[i] = k.text("–", 24, Look.INK, true); x.addView(num[i]); x.addView(k.text(l[i], 13, Look.DIM, false));
            bar[i] = new Look.Bar(this); x.addView(bar[i], k.lp(-1, k.dp(3), 8)); k.tap(x, null, to[i]);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1); if (i > 0) p.leftMargin = k.dp(20); n.addView(x, p);
        }
        b.addView(n, k.lp(-1, -2, 22)); line = k.text("", 13, Look.DIM, false); b.addView(line, k.lp(-1, -2, 4));

        LinearLayout m = k.col(); b.addView(m, k.lp(-1, -2, 14));
        item(m, "apps", "Apps", () -> { apps = true; find = ""; show(); readApps(); });
        item(m, "ram", "Free up memory", () -> tool("ram"));
        item(m, "copies", "Duplicate files", () -> tool("duplicates"));
        item(m, "speed", "Internet speed", () -> tool("network"));
        item(m, "side", "Bluetooth and side panel", () -> go(new Intent(this, SideHub.class), false));
        item(m, "widget", "Phone status widget", this::status);
        k.page(s);
    }

    private void item(LinearLayout to, String icon, String s, Runnable r) {
        LinearLayout x = k.row(); x.setMinimumHeight(k.dp(54)); x.setPadding(k.dp(12), 0, k.dp(12), 0); x.addView(k.icon(icon, Look.DIM, 22));
        TextView t = k.text(s, 16, Look.INK, false); t.setPadding(k.dp(16), 0, 0, 0); x.addView(t, new LinearLayout.LayoutParams(0, -2, 1)); x.setBackground(k.touch(0, 16)); k.tap(x, null, r);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.leftMargin = p.rightMargin = -k.dp(12); to.addView(x, p);
    }

    /** The real widget, exactly as the home screen will get it. */
    private void hero() {
        final AnimConfig a = AnimConfig.load(this, 0); a.stats = false; a.pos = 4; if (a.size < 70) a.size = 90; name.setText(AnimEngine.name(this, a.src));
        if (shown.equals(a.key()) && !PxArt.is(a.src)) return; shown = a.key(); final String my = shown;
        work.execute(() -> {
            final RemoteViews v; try { v = AnimEngine.widget(this, a, 0, 204, 204); } catch (RuntimeException | OutOfMemoryError e) { return; }
            ui.post(() -> { if (apps || isFinishing() || !my.equals(shown)) return; stage.removeAllViews(); View x = v.apply(getApplicationContext(), stage); quiet(x); stage.addView(x, new FrameLayout.LayoutParams(k.dp(204), k.dp(204), Gravity.CENTER)); });
        });
    }
    static void quiet(View v) { v.setOnClickListener(null); v.setClickable(false); v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS); if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) quiet(((ViewGroup) v).getChildAt(i)); }

    private void numbers() {
        Stats s = new Stats(this); int[] v = {s.ram, s.battery, s.storage};
        for (int i = 0; i < 3; i++) { num[i].setText(v[i] < 0 ? "–" : v[i] + "%"); bar[i].set(v[i], i == 1 ? v[i] <= 20 && !s.plugged ? 0xFFFF7A6B : Look.ACC : v[i] >= 90 ? 0xFFFF7A6B : Look.ACC); }
        line.setText(s.network + "  ·  " + s.temperature + (s.saver ? "  ·  Battery saver on" : ""));
    }

    private void status() {
        boolean on = MotionScene.requested(this);
        new AlertDialog.Builder(this).setTitle("Phone status widget").setItems(new String[]{"Add to home screen", "Refresh it now", on ? "Pause its motion" : "Turn its motion on"}, (d, w) -> {
            if (w == 0) { if (!pin(Widget.component(this))) how("PulseDeck"); }
            else if (w == 1) toast(Widget.refresh(this) == 0 ? "Add the widget to your home screen first." : "Widget refreshed");
            else { MotionScene.toggle(this); Widget.refresh(this); toast(on ? "Motion paused" : "Motion on"); }
        }).show();
    }

    private void studio() { startActivity(new Intent(this, WidgetStudio.class)); }
    private void tool(String t) { go(new Intent(this, DeviceTools.class).putExtra("tool", t), false); }
    private boolean pin(ComponentName c) { AppWidgetManager m = AppWidgetManager.getInstance(this); try { return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(c, null, null); } catch (RuntimeException e) { return false; } }
    private void how(String n) { new AlertDialog.Builder(this).setTitle("Add it from your home screen").setMessage("Press and hold an empty spot, open Widgets, find PulseDeck and drag " + n + " into place.").setPositiveButton("OK", null).show(); }
    private boolean go(Intent i, boolean silent) { try { startActivity(i); return true; } catch (RuntimeException e) { if (!silent) toast("This setting isn't available on your phone."); return false; } }
    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    // ---------------------------------------------------------------- apps
    private static final class App { String pkg, name; long last; }
    private List<App> all = new ArrayList<>(); private final List<App> list = new ArrayList<>();
    private BaseAdapter feed; private TextView sort, none;
    private final LruCache<String, Drawable> seen = new LruCache<>(150);

    private void appsPage() {
        LinearLayout root = k.col(), h = k.head("Apps", this::onBackPressed); root.addView(h);
        sort = k.text("", 15, Look.ACC, true); sort.setGravity(Gravity.CENTER); sort.setMinHeight(k.dp(48)); k.tap(sort, null, this::order); h.addView(sort);
        LinearLayout f = k.row(); f.setBackground(k.fill(Look.SOFT, 24)); f.setPadding(k.dp(16), 0, k.dp(12), 0); f.addView(k.icon("search", Look.DIM, 20));
        EditText e = new EditText(this); e.setSingleLine(); e.setHint("Search apps"); e.setText(find); e.setTextSize(16); e.setTextColor(Look.INK); e.setHintTextColor(Look.DIM); e.setBackground(null); e.setPadding(k.dp(12), 0, 0, 0);
        e.addTextChangedListener(new TextWatcher() { public void beforeTextChanged(CharSequence s, int a, int b, int c) { } public void onTextChanged(CharSequence s, int a, int b, int c) { } public void afterTextChanged(Editable s) { find = s.toString(); filter(); } });
        f.addView(e, new LinearLayout.LayoutParams(0, k.dp(48), 1)); LinearLayout.LayoutParams p = k.lp(-1, -2, 4); p.leftMargin = p.rightMargin = k.dp(20); root.addView(f, p);
        none = k.text("No app with that name", 15, Look.DIM, false); none.setGravity(Gravity.CENTER); none.setPadding(0, k.dp(40), 0, 0); none.setVisibility(View.GONE); root.addView(none);
        ListView v = new ListView(this); v.setDivider(null); v.setSelector(android.R.color.transparent); v.setVerticalScrollBarEnabled(false); v.setClipToPadding(false); v.setPadding(k.dp(12), k.dp(10), k.dp(12), k.dp(16));
        feed = new BaseAdapter() {
            public int getCount() { return list.size(); } public Object getItem(int i) { return list.get(i); } public long getItemId(int i) { return i; }
            public View getView(int i, View o, ViewGroup g) {
                LinearLayout r = (LinearLayout) o;
                if (r == null) { r = k.row(); r.setPadding(k.dp(12), 0, k.dp(12), 0); r.setMinimumHeight(k.dp(62)); r.setBackground(k.touch(0, 16)); r.addView(new ImageView(Home.this), new LinearLayout.LayoutParams(k.dp(38), k.dp(38)));
                    LinearLayout t = k.col(); t.setPadding(k.dp(16), 0, 0, 0); TextView n = k.text("", 16, Look.INK, false); n.setSingleLine(); t.addView(n); t.addView(k.text("", 13, Look.DIM, false)); r.addView(t, new LinearLayout.LayoutParams(0, -2, 1)); }
                App a = list.get(i); ImageView m = (ImageView) r.getChildAt(0); LinearLayout t = (LinearLayout) r.getChildAt(1); ((TextView) t.getChildAt(0)).setText(a.name);
                TextView w = (TextView) t.getChildAt(1); w.setVisibility(a.last > 0 ? View.VISIBLE : View.GONE); if (a.last > 0) w.setText(DateUtils.getRelativeTimeSpanString(a.last, System.currentTimeMillis(), 60_000));
                m.setTag(a.pkg); Drawable d = seen.get(a.pkg); m.setImageDrawable(d);
                if (d == null) icons.execute(() -> { try { Drawable q = getPackageManager().getApplicationIcon(a.pkg); ui.post(() -> { seen.put(a.pkg, q); if (a.pkg.equals(m.getTag())) m.setImageDrawable(q); }); } catch (Exception ignored) { } });
                return r;
            }
        };
        v.setAdapter(feed); v.setOnItemClickListener((g, x, i, id) -> open(list.get(i))); root.addView(v, new LinearLayout.LayoutParams(-1, 0, 1)); k.page(root); filter();
    }

    /** One word that says what a tap will do. */
    private void order() {
        if (!recent && !allowed()) { new AlertDialog.Builder(this).setTitle("Show last used first?").setMessage("Android needs your permission for this. Turn on PulseDeck in the next list, then come back.").setPositiveButton("Open", (d, w) -> { asked = true; go(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), false); }).setNegativeButton("Cancel", null).show(); return; }
        recent = !recent; readApps();
    }
    private boolean allowed() { return ((AppOpsManager) getSystemService(APP_OPS_SERVICE)).checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), getPackageName()) == AppOpsManager.MODE_ALLOWED; }

    private void readApps() {
        final boolean r = recent;
        work.execute(() -> {
            Map<String, UsageStats> use = new HashMap<>(); long now = System.currentTimeMillis();
            if (allowed()) try { use = ((UsageStatsManager) getSystemService(USAGE_STATS_SERVICE)).queryAndAggregateUsageStats(now - 86_400_000L, now); } catch (RuntimeException ignored) { }
            PackageManager pm = getPackageManager(); Map<String, App> out = new HashMap<>();
            for (ResolveInfo i : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) { App a = new App(); a.pkg = i.activityInfo.packageName; if (out.containsKey(a.pkg)) continue; a.name = i.loadLabel(pm).toString(); UsageStats u = use.get(a.pkg); a.last = u == null ? 0 : u.getLastTimeUsed(); out.put(a.pkg, a); }
            List<App> l = new ArrayList<>(out.values()); Collator c = Collator.getInstance(); Comparator<App> q = (x, y) -> c.compare(x.name, y.name); if (r) q = Comparator.<App>comparingLong(x -> -x.last).thenComparing(q); l.sort(q);
            ui.post(() -> { all = l; if (apps && !isFinishing()) filter(); });
        });
    }
    private void filter() {
        sort.setText(recent ? "A–Z" : "Last used"); sort.setContentDescription(recent ? "Sort by name" : "Sort by last used"); list.clear(); String q = find.trim().toLowerCase();
        for (App a : all) if (a.name.toLowerCase().contains(q)) list.add(a); none.setVisibility(list.isEmpty() && !all.isEmpty() ? View.VISIBLE : View.GONE); feed.notifyDataSetChanged();
    }
    private void open(App a) {
        new AlertDialog.Builder(this).setTitle(a.name).setItems(new String[]{"Open", "App info (stop, storage, permissions)"}, (d, w) -> {
            Intent i = w == 0 ? getPackageManager().getLaunchIntentForPackage(a.pkg) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", a.pkg, null)); if (i == null) toast("This app can't be opened from here."); else go(i, false); }).show();
    }
}
