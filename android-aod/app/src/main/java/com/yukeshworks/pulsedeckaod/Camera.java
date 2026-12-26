package com.yukeshworks.pulsedeckaod;

import android.app.Activity;
import android.graphics.*;
import android.os.Build;
import android.view.*;
import java.util.List;

/** Asks the phone where its front camera hole is. */
final class Camera {
  private Camera() { }

  /** "x,y,radius" in web pixels, or "" when the phone doesn't say. */
  static String find(Activity a) {
    try {
      if (Build.VERSION.SDK_INT < 28) return "";
      DisplayCutout c = null;
      WindowInsets in = a.getWindow().getDecorView().getRootWindowInsets(); if (in != null) c = in.getDisplayCutout();
      if (c == null && Build.VERSION.SDK_INT >= 29) c = a.getWindowManager().getDefaultDisplay().getCutout();
      if (c == null) return "";
      RectF b = null;
      if (Build.VERSION.SDK_INT >= 31 && c.getCutoutPath() != null) { RectF p = new RectF(); c.getCutoutPath().computeBounds(p, true); if (p.width() > 0 && p.top >= 0 && p.width() < 400) b = p; }
      if (b == null) { List<Rect> l = c.getBoundingRects(); for (Rect q : l) if (b == null || q.top < b.top) b = new RectF(q); }
      if (b == null || b.width() <= 0) return "";
      float d = a.getResources().getDisplayMetrics().density, r = b.width() / 2, y = b.height() > b.width() * 1.12f ? b.bottom - r : b.centerY();   // the area often reaches up to the edge
      if (r > 40 * d) return "";                        // a wide notch, not a hole
      return b.centerX() / d + "," + Math.max(y, 0) / d + "," + Math.max(5, Math.min(r / d, 30));
    } catch (RuntimeException e) { return ""; }
  }
}
