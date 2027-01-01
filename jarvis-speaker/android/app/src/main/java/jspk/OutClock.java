package jspk;
/** Turns the sound hardware's readings into one steady clock, and notices within a moment when a notification, a call or a hiccup has shifted it. */
public final class OutClock {
  public static final double EVERY = 60; double m = Double.NaN, hint = Double.NaN; public int shifts;
  public boolean ready() { return !Double.isNaN(m); }
  public void reset() { m = hint = Double.NaN; }
  /** x: when sample 0 would have been heard (ms), by the newest reading. */
  public void read(double x) {
    if (Double.isNaN(m)) { m = x; return; } double d = x - m;
    if (Math.abs(d) <= 10) { m += d * .08; hint = Double.NaN; }
    else if (!Double.isNaN(hint) && Math.abs(x - hint) < 6) { m = x; hint = Double.NaN; shifts++; }   // two readings agree: it really moved
    else hint = x;                                                                                    // one odd reading alone changes nothing
  }
  public double heard(long sample, int rate) { return m + sample * 1000.0 / rate; }
}
