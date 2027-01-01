package jspk;
import java.util.*;
/** Plays the shared sound at exactly the right moment. The sound hardware calls render() and says when those samples will be heard. */
public final class Speaker implements Link.Events {
  public interface Watch { void status(String json); void trim(double ms); void closed(String why); void listen(int ms); }
  static final int N = 1 << 18; final short[] ring = new short[N]; Link link; final Watch w;
  long end = 0, start = 0; double base; int rate = 48000, delay = 1000; double pos = -1; int fade; volatile double off = Double.NaN; public volatile double trim; public volatile float level; public volatile double lastSound;
  public volatile int missed, jumps; public volatile double err, rtt; final ArrayList<double[]> clk = new ArrayList<double[]>(); private int pings;
  public Speaker(Watch w) { this.w = w; }
  public void attach(final Link l) { link = l; synchronized (this) { off = Double.NaN; clk.clear(); pings = 0; } StreamLink.run("clock", new Runnable() { public void run() { try { while (link == l) { l.text("{\"p\":" + J.now() + "}"); Thread.sleep(pings++ < 15 ? 80 : 1000); } } catch (InterruptedException e) { } } }); }
  public void detach() { Link l = link; link = null; if (l != null) l.close(); }
  public Double serverTime(double local) { return Double.isNaN(off) ? null : local + off; }
  public void onText(Link l, String s) { Double p = J.num(s, "p"), sv = J.num(s, "s"); if (p != null && sv != null && !s.contains("\"st\"")) { clock(p, sv); return; } if (s.contains("\"st\"")) { w.status(s); return; } Double t = J.num(s, "trim"); if (t != null) { trim = t; w.trim(t); } Double li = J.num(s, "listen"); if (li != null) w.listen(li.intValue()); }
  synchronized void clock(double p, double s) { double n = J.now(); clk.add(new double[]{ n - p, s - (n + p) / 2 }); if (clk.size() > 40) clk.remove(0); if (clk.size() < 6) return; ArrayList<double[]> c = new ArrayList<double[]>(clk); Collections.sort(c, new Comparator<double[]>() { public int compare(double[] a, double[] b) { return Double.compare(a[0], b[0]); } }); int k = Math.min(3, c.size()); double v = 0; for (int i = 0; i < k; i++) v += c.get(i)[1]; rtt = c.get(0)[0]; off = v / k; }
  public synchronized void onSound(Link l, byte[] d) { Frame f = Frame.unpack(d); double e = end == 0 ? 1e9 : f.at - (base + end * 1000.0 / rate);
    if (f.rate != rate || Math.abs(e) > 20) { if (f.rate != rate || e < -20 || e > 1500) { rate = f.rate; base = f.at; end = start = 0; pos = -1; } else { long gap = Math.round(e * rate / 1000); for (long i = 0; i < gap; i++) ring[(int) (end++ & N - 1)] = 0; } } else base += e * .03;
    delay = f.delay; for (short v : f.x) ring[(int) (end++ & N - 1)] = v; if (end - start > N - 4096) start = end - N + 4096; lastSound = J.now(); }
  /** heard: this phone's clock (ms) at which out[0] will really come out of the speaker. */
  public synchronized void render(short[] out, int n, int outRate, double heard) {
    double o = off; if (Double.isNaN(o) || end == 0) { Arrays.fill(out, 0, n, (short) 0); level = 0; return; }
    double want = (heard + o - delay - trim - base) * rate / 1000, step = (double) rate / outRate, e = want - pos; if (pos < 0 || Math.abs(e) > rate * .03) { if (pos >= 0) jumps++; pos = want; fade = 0; e = 0; } err = e * 1000 / rate; step *= 1 + Math.max(-.003, Math.min(.003, e / rate * .5)); int pk = 0; boolean gap = false;
    for (int i = 0; i < n; i++) { long a = (long) Math.floor(pos); int v = 0; if (a >= start && a + 1 < end) { double f = pos - a; v = (int) (ring[(int) (a & N - 1)] * (1 - f) + ring[(int) (a + 1 & N - 1)] * f); if (fade < 256) v = v * fade++ / 256; } else { gap = true; fade = 0; } out[i] = (short) v; if (v > pk) pk = v; pos += step; } if (gap) missed++; level = pk / 32768f; }
  public void onClose(Link l, String why) { if (l == link) { link = null; w.closed(why); } }
}
