package jspk;
import java.nio.*;
/** IMA ADPCM: a quarter of the data, for Bluetooth. Every piece stands alone, so a lost one harms nothing else. */
public final class Adpcm {
  static final int[] IX = {-1,-1,-1,-1,2,4,6,8}; static final int[] ST = new int[89];
  static { double v = 7; int[] s = {7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767}; System.arraycopy(s, 0, ST, 0, 89); }
  int p, i; Adpcm(int p, int i) { this.p = p; this.i = i; }
  void step(int c) { int s = ST[i], d = s >> 3; if ((c & 4) != 0) d += s; if ((c & 2) != 0) d += s >> 1; if ((c & 1) != 0) d += s >> 2; p = Math.max(-32768, Math.min(32767, (c & 8) != 0 ? p - d : p + d)); i = Math.max(0, Math.min(88, i + IX[c & 7])); }
  int enc(int v) { int s = ST[i], d = v - p, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } if (d >= s >> 1) { c |= 2; d -= s >> 1; } if (d >= s >> 2) c |= 1; step(c); return c; }
  public static byte[] pack(byte[] frame) { // first guess of the step size is stored, so loud starts are clean
    Frame f = Frame.unpack(frame); int n = f.x.length, a = 0; for (int k = 1; k < Math.min(n, 64); k++) a = Math.max(a, Math.abs(f.x[k] - f.x[k - 1])); int ix = 0; while (ix < 88 && ST[ix] < a) ix++;
    ByteBuffer b = ByteBuffer.allocate(21 + (n + 1) / 2).order(ByteOrder.LITTLE_ENDIAN); b.put(frame, 0, 16).putShort((short) n).putShort(n > 0 ? f.x[0] : 0).put((byte) ix);
    Adpcm s = new Adpcm(n > 0 ? f.x[0] : 0, ix); for (int k = 0; k < n; k += 2) { int c = s.enc(f.x[k]); if (k + 1 < n) c |= s.enc(f.x[k + 1]) << 4; b.put((byte) c); } return b.array(); }
  public static byte[] unpack(byte[] d) { ByteBuffer b = ByteBuffer.wrap(d).order(ByteOrder.LITTLE_ENDIAN); b.position(16); int n = b.getShort() & 0xffff; Adpcm s = new Adpcm(b.getShort(), b.get());
    ByteBuffer o = ByteBuffer.allocate(16 + n * 2).order(ByteOrder.LITTLE_ENDIAN); o.put(d, 0, 16); for (int k = 0; k < n; k++) { int c = d[21 + k / 2] & 0xff; s.step((k & 1) == 0 ? c & 15 : c >> 4); o.putShort((short) s.p); } return o.array(); }
}
