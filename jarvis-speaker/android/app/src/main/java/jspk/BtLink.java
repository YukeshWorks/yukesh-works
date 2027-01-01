package jspk;
import java.io.*;
/** Bluetooth serial link: small header, compressed sound. */
public final class BtLink extends StreamLink {
  public BtLink(InputStream i, OutputStream o, Closeable c, String name, Events ev) { super(i, new BufferedOutputStream(o, 8192), c, name, ev, 12); }
  void put(int t, byte[] b) throws IOException { out.write(new byte[]{ 'J', (byte) t, (byte) (b.length >> 8), (byte) b.length }); out.write(b); }
  void writeText(String s) throws IOException { put(1, s.getBytes("UTF-8")); } void writeSound(byte[] f) throws IOException { put(2, Adpcm.pack(f)); }
  void read() throws IOException { if (in.readUnsignedByte() != 'J') throw new IOException("bad data"); int t = in.readUnsignedByte(); byte[] b = new byte[in.readUnsignedShort()]; in.readFully(b); if (t == 1) ev.onText(this, new String(b, "UTF-8")); else if (t == 2 && b.length >= 21) ev.onSound(this, Adpcm.unpack(b)); }
}
