package jspk;
import java.io.*; import java.util.*;
/** Shared sending and receiving. Old sound is dropped when a link falls behind, so a weak phone never delays anyone. */
public abstract class StreamLink implements Link {
  protected final DataInputStream in; protected final OutputStream out; final Closeable c; final Events ev; final String name; final int maxLate;
  private final ArrayDeque<Object> q = new ArrayDeque<Object>(); private int sounds; volatile boolean dead;
  StreamLink(InputStream i, OutputStream o, Closeable c, String name, Events ev, int maxLate) { in = new DataInputStream(new BufferedInputStream(i, 32768)); out = o; this.c = c; this.name = name; this.ev = ev; this.maxLate = maxLate; }
  public void begin() { run("send", new Runnable() { public void run() { sendLoop(); } }); run("read", new Runnable() { public void run() { String why = "ended"; try { while (!dead) read(); } catch (Exception e) { why = String.valueOf(e.getMessage()); } end(why); } }); }
  static void run(String n, Runnable r) { Thread t = new Thread(r, "jspk-" + n); t.setDaemon(true); t.start(); }
  abstract void read() throws IOException; abstract void writeText(String s) throws IOException; abstract void writeSound(byte[] f) throws IOException;
  void sendLoop() { try { while (!dead) { Object o; synchronized (q) { while (q.isEmpty() && !dead) q.wait(); if (dead) return; o = q.poll(); if (o instanceof byte[]) sounds--; } if (o instanceof byte[]) writeSound((byte[]) o); else writeText((String) o); out.flush(); } } catch (Exception e) { end(String.valueOf(e.getMessage())); } }
  public void text(String s) { synchronized (q) { q.addFirst(s); q.notify(); } }   // clock messages go ahead of sound
  public void sound(byte[] f) { synchronized (q) { if (sounds >= maxLate) { Iterator<Object> i = q.iterator(); while (i.hasNext()) if (i.next() instanceof byte[]) { i.remove(); sounds--; break; } } q.addLast(f); sounds++; q.notify(); } }
  public void close() { end("closed here"); } public String name() { return name; }
  void end(String why) { synchronized (q) { if (dead) return; dead = true; q.notifyAll(); } try { c.close(); } catch (Exception e) { } ev.onClose(this, why); }
}
