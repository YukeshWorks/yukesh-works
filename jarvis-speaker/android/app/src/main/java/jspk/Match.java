package jspk;
import java.util.*;
/** The matching beep and the search for it in a microphone recording. Same method as the Windows app. */
public final class Match {
  static final double LEN = .08, F0 = 1500, F1 = 6000;
  static float[] tone(int rate, boolean cos) { int n = (int) Math.round(LEN * rate); float[] x = new float[n]; for (int i = 0; i < n; i++) { double s = (double) i / rate, a = 2 * Math.PI * (F0 * s + (F1 - F0) * s * s / (2 * LEN)), h = Math.sin(Math.PI * i / n); x[i] = (float) ((cos ? Math.cos(a) : Math.sin(a)) * h * h); } return x; }
  /** When the beep starts between from and to (ms), or null if it is not clearly there. */
  static Double find(List<Frame> got, double from, double to) { int R = 16000; float[] a = tone(R, false), b = tone(R, true); int n = (int) Math.round((to - from) / 1000 * R) + a.length, m = n - a.length; float[] s = new float[n];
    for (Frame g : got) { double st = (double) g.rate / R, bs = (g.at - from) / 1000 * R; int h = Math.max(1, (int) Math.round(st)); for (int j = (int) Math.ceil(bs); j < bs + g.x.length / st; j++) { if (j < 0 || j >= n) continue; int c = (int) ((j - bs) * st), k = 0; float v = 0; for (int q = 0; q < h; q++) if (c + q < g.x.length) { v += g.x[c + q]; k++; } if (k > 0) s[j] = v / k / 32768f; } }
    double[] e = new double[m]; double top = 0, sum = 0; for (int i = 0; i < m; i++) { double p = 0, q = 0; for (int k = 0; k < a.length; k++) { p += s[i + k] * a[k]; q += s[i + k] * b[k]; } e[i] = Math.sqrt(p * p + q * q); top = Math.max(top, e[i]); sum += e[i]; } if (top == 0 || top < 7 * sum / m) return null; int i = 0; while (e[i] <= top * .5) i++; while (i + 1 < m && e[i + 1] > e[i]) i++; return from + (double) i / R * 1000; }
}
