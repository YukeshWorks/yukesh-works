package jspk;
import java.io.*; import java.net.*; import java.security.*; import java.util.*;
/** WebSocket over Wi-Fi, so the phone app, the Windows app and plain web pages all work together. */
public final class WsLink extends StreamLink {
  final boolean mask; final Random r = new Random();
  WsLink(InputStream i, OutputStream o, Closeable c, String name, Events ev, boolean client) { super(i, new BufferedOutputStream(o, 16384), c, name, ev, 20); mask = client; }
  static final char[] B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();
  static String b64(byte[] d) { StringBuilder s = new StringBuilder(); for (int i = 0; i < d.length; i += 3) { int v = (d[i] & 255) << 16 | (i + 1 < d.length ? (d[i + 1] & 255) << 8 : 0) | (i + 2 < d.length ? d[i + 2] & 255 : 0); s.append(B[v >> 18]).append(B[v >> 12 & 63]).append(i + 1 < d.length ? B[v >> 6 & 63] : '=').append(i + 2 < d.length ? B[v & 63] : '='); } return s.toString(); }
  static String accept(String k) { try { return b64(MessageDigest.getInstance("SHA-1").digest((k + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes("US-ASCII"))); } catch (Exception e) { throw new RuntimeException(e); } }
  static String line(InputStream i) throws IOException { StringBuilder s = new StringBuilder(); int c; while ((c = i.read()) != '\n') { if (c < 0) throw new EOFException("ended"); if (s.length() > 4096) throw new IOException("too long"); if (c != '\r') s.append((char) c); } return s.toString(); }
  public static WsLink connect(String host, int port, String key, Events ev) throws IOException {
    Socket s = new Socket(); s.setTcpNoDelay(true); s.connect(new InetSocketAddress(host, port), 4000); s.setSoTimeout(20000);
    byte[] k = new byte[16]; new Random().nextBytes(k); String kk = b64(k); OutputStream o = s.getOutputStream();
    o.write(("GET /ws?k=" + URLEncoder.encode(key, "UTF-8") + "&v=app HTTP/1.1\r\nHost: " + host + ":" + port + "\r\nOrigin: http://" + host + ":" + port + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + kk + "\r\n\r\n").getBytes("US-ASCII")); o.flush();
    InputStream i = s.getInputStream(); String first = line(i), l; boolean ok = false; while (!(l = line(i)).isEmpty()) if (l.toLowerCase(Locale.ROOT).startsWith("sec-websocket-accept:") && l.substring(21).trim().equals(accept(kk))) ok = true;
    if (!first.contains(" 101") || !ok) { s.close(); throw new IOException("This device did not accept the connection"); }
    return new WsLink(i, o, s, host, ev, true);
  }
  void put(int op, byte[] b) throws IOException { synchronized (out) { int n = b.length, m = mask ? 128 : 0; out.write(128 | op); if (n < 126) out.write(m | n); else if (n < 65536) { out.write(m | 126); out.write(n >> 8); out.write(n); } else throw new IOException("too big"); if (mask) { byte[] k = new byte[4]; r.nextBytes(k); out.write(k); b = b.clone(); for (int i = 0; i < n; i++) b[i] ^= k[i & 3]; } out.write(b); } }
  void writeText(String s) throws IOException { put(1, s.getBytes("UTF-8")); } void writeSound(byte[] f) throws IOException { put(2, f); }
  void read() throws IOException { int a = in.readUnsignedByte(), l = in.readUnsignedByte(); long n = l & 127; if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong(); if (n < 0 || n > 200000) throw new IOException("too big"); byte[] k = null; if ((l & 128) != 0) { k = new byte[4]; in.readFully(k); } byte[] b = new byte[(int) n]; in.readFully(b); if (k != null) for (int i = 0; i < b.length; i++) b[i] ^= k[i & 3];
    switch (a & 15) { case 1: ev.onText(this, new String(b, "UTF-8")); break; case 2: if (b.length >= 16) ev.onSound(this, b); break; case 8: throw new IOException("closed by the other side"); case 9: put(10, b); synchronized (out) { out.flush(); } break; default: } }
}
