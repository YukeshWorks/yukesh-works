package jspk;
/** One connection to one device, over Wi-Fi or Bluetooth. */
public interface Link {
  void text(String s); void sound(byte[] frame); void close(); String name();
  interface Events { void onText(Link l, String s); void onSound(Link l, byte[] frame); void onClose(Link l, String why); }
}
