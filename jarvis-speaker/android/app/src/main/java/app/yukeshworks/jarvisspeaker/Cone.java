package app.yukeshworks.jarvisspeaker;
import android.content.Context; import android.graphics.*; import android.view.View; import jspk.Speaker;
/** The speaker cone: the one big button. Rings jump with the music. */
final class Cone extends View {
  String text = "Searching…"; final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); float k; final float d; boolean calm;
  Cone(Context c) { super(c); d = getResources().getDisplayMetrics().density; setClickable(true); setFocusable(true); calm = android.provider.Settings.Global.getFloat(c.getContentResolver(), "animator_duration_scale", 1) == 0; }
  void say(String s) { text = s; setContentDescription(s); invalidate(); }
  @Override protected void onMeasure(int w, int h) { int s = Math.min(MeasureSpec.getSize(w), (int) (300 * d)); setMeasuredDimension(s, s); }
  @Override protected void onDraw(Canvas c) { float r = getWidth() / 2f - 8 * d, x = getWidth() / 2f - 2 * d, y = x; Play q = Play.me; Speaker s = q == null ? null : q.sp; float t = s == null || calm ? 0 : Math.min(1, s.level * 1.6f); k = Math.max(t, k * .72f); float g = 1 + k * .07f;
    p.setColor(0xff4de8ff); c.drawCircle(x + 5 * d, y + 5 * d, r, p); p.setColor(0xff17133a); c.drawCircle(x, y, r, p); p.setColor(0xffa3155a); c.drawCircle(x, y, r * .87f * g, p); p.setColor(0xffff2e88); c.drawCircle(x, y, r * .72f * g, p); p.setColor(0xffffb3d4); c.drawCircle(x, y, r * .57f * g, p); p.setColor(0xff0c0a1f); c.drawCircle(x, y, r * .5f, p);
    p.setColor(isPressed() ? 0xffffb3d4 : 0xfff7f3ff); p.setTextAlign(Paint.Align.CENTER); p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD)); p.setTextSize(21 * d); String[] l = text.split("\n"); float w = 0; for (String a : l) w = Math.max(w, p.measureText(a)); if (w > r * .9f) p.setTextSize(21 * d * r * .9f / w); float h = p.getTextSize() * 1.18f; for (int i = 0; i < l.length; i++) c.drawText(l[i], x, y + p.getTextSize() * .35f + (i - (l.length - 1) / 2f) * h, p);
    if (s != null) postInvalidateDelayed(42); }
  @Override protected void drawableStateChanged() { super.drawableStateChanged(); invalidate(); }
}
