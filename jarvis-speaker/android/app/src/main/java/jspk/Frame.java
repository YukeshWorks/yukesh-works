package jspk;
import java.nio.*;
/** A piece of sound: when it happened (ms), sample rate, how long speakers wait, mono samples. Same layout as the Windows app. */
public final class Frame {
  public double at; public int rate, delay; public short[] x;
  public Frame(double at, int rate, int delay, short[] x) { this.at = at; this.rate = rate; this.delay = delay; this.x = x; }
  public byte[] pack() { ByteBuffer b = ByteBuffer.allocate(16 + x.length * 2).order(ByteOrder.LITTLE_ENDIAN); b.putDouble(at).putInt(rate).putInt(delay); for (short v : x) b.putShort(v); return b.array(); }
  public static Frame unpack(byte[] d) { ByteBuffer b = ByteBuffer.wrap(d).order(ByteOrder.LITTLE_ENDIAN); double t = b.getDouble(); int r = b.getInt(), w = b.getInt(); short[] x = new short[(d.length - 16) / 2]; for (int i = 0; i < x.length; i++) x[i] = b.getShort(); return new Frame(t, r, w, x); }
}
